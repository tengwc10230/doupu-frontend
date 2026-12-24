import { computed, reactive, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { itemLabel } from '@/components/account/cartChanges'
import { alone } from '@/lib/alone'
import { ApiError, api } from '@/lib/api'
import { cartSeen, checkoutDraft } from '@/lib/draft'
import { guestCart } from '@/lib/guestCart'
import { local } from '@/lib/storage'
import { useAuthStore } from './auth'
import { useToastStore } from './toast'

/** 改過購物車就寫一次，別的分頁會收到 storage 事件（見 useFreshCart） */
export const CART_CHANGED = 'doupu.cart'
const EMPTY = { items: [], total: 0, count: 0 }

const member = {
  read: () => api.get('/cart'),
  add: (variantId, quantity) => api.post('/cart/items', { variantId, quantity }),
  setQuantity: (id, quantity) => api.patch(`/cart/items/${id}`, { quantity }),
  remove: (id) => api.delete(`/cart/items/${id}`),
}
/** 沒收到回應或回應壞掉，後端可能其實做完了 */
const isLost = (e) => e.isNetwork || e.status >= 500 || e.status < 300

/**
 * 購物車。會員的以後端為準：每個操作都拿後端回傳的整個購物車換掉手上的。
 * 訪客的存在這台裝置（lib/guestCart），操作和回傳都一樣，畫面不用分；登入後併進會員的。
 *
 * - 請求排隊一個一個送，回應不會互相蓋掉。
 * - 改數量先顯示在畫面上（wanted），後端確認後才算數；失敗就拿掉 wanted，畫面自然還原。
 * - 連按加減只送最後一次的數量。
 * - 任何操作失敗都會重讀一次，因為庫存可能變了，斷線時也不知道後端有沒有收到。
 * - 切回分頁時安靜重讀（refresh）。重讀發現數量在別處改過，還沒送出的改數量就作廢，因為它是照舊數字算的。
 * - 登出或換人時清空；上一個人還沒回來的回應會被丟掉。
 */
export const useCartStore = defineStore('cart', () => {
  const auth = useAuthStore()
  const toast = useToastStore()
  const guest = guestCart()
  const server = ref(EMPTY)
  const status = ref('idle') // idle | loading | ready | error
  const error = ref(null)
  const wanted = reactive(new Map()) // 品項 id → 想要的數量
  const removing = reactive(new Set())
  const scheduled = new Map() // 品項 id → 排隊中、還沒送出的改數量
  const outdated = new Set() // 還沒送出、但數量已在別處改過的品項
  let queue = Promise.resolve()
  let refreshing = null
  let merging = null

  const items = computed(() =>
    server.value.items.map((item) => {
      const quantity = wanted.get(item.id) ?? item.quantity
      return {
        ...item,
        quantity,
        subtotal: item.price * quantity,
        busy: wanted.has(item.id) || removing.has(item.id),
      }
    }),
  )
  const changed = (value) =>
    items.value.reduce((sum, item, i) => sum + value(item, item.quantity - server.value.items[i].quantity), 0)
  const count = computed(() => server.value.count + changed((_, diff) => diff))
  const total = computed(
    () => server.value.total + changed((item, diff) => (item.available ? diff * item.price : 0)),
  )
  /** 還有操作沒得到後端確認；結帳按鈕應該等它變 false */
  const syncing = computed(() => wanted.size > 0 || removing.size > 0)
  const canCheckout = computed(
    () =>
      status.value === 'ready' &&
      items.value.length > 0 &&
      !syncing.value &&
      items.value.every((i) => i.available),
  )

  function reset() {
    server.value = EMPTY
    status.value = 'idle'
    error.value = null
    wanted.clear()
    removing.clear()
    scheduled.clear()
    outdated.clear()
  }

  /** 還沒讀價格時也先有包數 */
  const showGuest = () => (server.value = guest.view())

  /**
   * 排隊執行 send(來源)；輪到時若已換人就不送，回來時若已換人就不收。
   * 訪客的操作例外：等的時候登入了也照做，後面排的合併會把它帶走。
   */
  function enqueue(send) {
    const owner = auth.token
    const run = queue.then(async () => {
      if (owner && auth.token !== owner) return
      const cart = await send(owner ? member : guest)
      if (auth.token !== owner) {
        if (!auth.token) showGuest() // 合併到一半登入過期，沒加到的放回去了
        return
      }
      if (!owner && !guest.complete()) {
        // 有品項還沒讀過價格，可能是別的分頁剛加的；讀到之前不能說它買不到
        const showing = status.value === 'ready'
        if (showing) status.value = 'idle'
        server.value = cart
        if (showing) load()
        return
      }
      server.value = cart
      status.value = 'ready'
      error.value = null
    })
    queue = run.catch(() => {})
    return run
  }

  async function load() {
    if (status.value !== 'ready') status.value = 'loading'
    const owner = auth.token
    try {
      await enqueue((from) => (owner && guest.lines().length ? readAndMerge(owner) : from.read()))
    } catch (e) {
      if (auth.token !== owner) return
      error.value = e
      status.value = 'error'
    }
  }

  /** 別的分頁也在合併時等它做完；等不到就只讀，剩下的由它處理 */
  async function readAndMerge(owner) {
    let cart
    const done = await alone('doupu.merge', async () => (cart = await merge(owner)))
    return done ? cart : member.read()
  }

  /**
   * 訪客購物車逐一加進會員的，回傳合併後的購物車。加入是累加，絕對不能重複加：
   * - 每一項送出前就先從訪客購物車拿掉，確定沒加成功、之後還能再試的才放回去。
   * - 回應掉了就重讀核對；連核對都不行就不放回去，請客人自己看。寧可漏加，也不要重複加。
   */
  async function merge(owner) {
    let cart = await member.read()
    const had = cart.count
    const inCart = ({ variantId }) => cart.items.find((i) => i.variantId === variantId)?.quantity ?? 0
    const refused = []
    let merged = false
    let failed = null
    for (const { variantId } of guest.lines()) {
      if (auth.token !== owner) break
      const line = guest.take(variantId)
      if (!line) continue
      const before = inCart(line)
      const label = `${itemLabel(line)}\u00a0${line.quantity}\u00a0包`
      try {
        cart = await member.add(variantId, line.quantity)
        merged = true
      } catch (e) {
        const lost = isLost(e)
        if (lost) {
          const now = await member.read().catch(() => null)
          if (!now) {
            if (!auth.token && !auth.expired) break // 自己登出了，不用再說
            toast.error('不確定有沒有加入，請先看購物車。', {
              detail: label,
              action: { label: '看購物車', to: '/cart' },
            })
            break
          }
          cart = now
          if (inCart(line) >= before + line.quantity) {
            merged = true
            continue
          }
        }
        if (lost || e.status === 401 || e.status === 429) {
          // 自己登出的人不放回去，免得下一位看到
          if (auth.token === owner || auth.expired) guest.putBack(line)
          failed = e
          break // 其他的多半也一樣，留著下次再試
        }
        refused.push(`${label}：${e.message}${before ? `（購物車裡已經有 ${before} 包）` : ''}`)
      }
    }
    local.write(CART_CHANGED, Date.now())
    if (auth.token !== owner) return cart
    if (failed)
      toast.error('有豆子還沒加入購物車', {
        detail: failed.message,
        action: { label: '再試一次', run: load },
      })
    else if (merged && had) toast.show(`你的購物車原本就有 ${had} 包，已經合在一起。`)
    if (refused.length) toast.error('有豆子沒有加入購物車', { detail: refused.join('　'), duration: 12_000 })
    return cart
  }

  /** 切回分頁時用：畫面不閃，讀不到就先用手上的。連續呼叫只讀一次。 */
  function refresh() {
    if (!auth.token && status.value === 'idle') {
      showGuest() // 還沒看過購物車頁，頁首只要包數
      return Promise.resolve()
    }
    if (status.value !== 'ready') return load()
    refreshing ??= enqueue(async (from) => {
      const cart = await from.read()
      for (const id of scheduled.keys()) {
        const quantity = (items) => items.find((i) => i.id === id)?.quantity
        if (quantity(cart.items) !== quantity(server.value.items)) outdated.add(id)
      }
      return cart
    })
      .catch(() => {})
      .finally(() => (refreshing = null))
    return refreshing
  }

  const quantityOf = (match) => server.value.items.find(match)?.quantity ?? 0

  /**
   * 送出操作；失敗就重讀，再把原本的錯誤交給畫面。
   * 沒收到回應時，後端可能其實做完了：重讀後用 done 核對，做完了就當作成功；
   * 沒辦法核對就標上 e.unsure，畫面不能說成「沒有做」。done 回傳 null 代表看不出來。
   */
  async function mutate(send, done) {
    try {
      await enqueue(send)
    } catch (e) {
      const owner = auth.token
      if (!owner) {
        showGuest()
        throw e
      }
      const reread = await enqueue((from) => from.read()).then(
        () => auth.token === owner,
        () => false,
      )
      const lost = isLost(e)
      const finished = lost && reread ? done() : null
      e.unsure = lost && finished === null
      if (!finished) throw e
    }
    local.write(CART_CHANGED, Date.now())
  }

  /** 加入購物車。訪客要用 productId 查價格和庫存。失敗會丟 ApiError，message 可以直接顯示。 */
  function add(variantId, quantity, productId) {
    const now = () => quantityOf((i) => i.variantId === variantId)
    let before = null
    return mutate(
      (from) => {
        if (status.value === 'ready') before = now()
        return from.add(variantId, quantity, productId)
      },
      () => (before === null ? null : now() >= before + quantity),
    )
  }

  function setQuantity(id, quantity) {
    wanted.set(id, quantity)
    if (scheduled.has(id)) return scheduled.get(id)
    let sent
    const job = mutate(
      (from) => {
        scheduled.delete(id)
        sent = wanted.get(id)
        if (outdated.delete(id))
          throw new ApiError(409, { code: 'CHANGED_ELSEWHERE', message: '數量剛才在別的地方改過' })
        return from.setQuantity(id, sent)
      },
      () => quantityOf((i) => i.id === id) === sent,
    ).finally(() => {
      // 等待期間又改過的話，留給下一個請求
      if (wanted.get(id) === sent) wanted.delete(id)
    })
    scheduled.set(id, job)
    return job
  }

  async function remove(id) {
    if (removing.has(id)) return
    removing.add(id)
    try {
      await mutate(
        (from) => from.remove(id),
        () => !quantityOf((i) => i.id === id),
      )
    } finally {
      removing.delete(id)
    }
  }

  // 登入就讀並合併、登出就清、換人就先清再讀；訪客先顯示包數，價格等到購物車頁才讀
  watch(
    () => auth.user?.id ?? (auth.token ? 'asking' : 'guest'),
    (who) => {
      reset()
      if (who === 'asking') return
      if (who === 'guest') {
        // 登出就清掉有個資的；過期的話要留著
        if (!auth.expired) {
          checkoutDraft.clear()
          cartSeen.read(null) // 會員的會被丟掉，訪客自己的留著
        }
        return showGuest()
      }
      cartSeen.read(who) // 訪客時看過的豆子併過來了，下次當訪客不能說它們不見
      const waiting = guest.lines().length > 0
      const job = load()
      merging = waiting ? job : null
    },
    { immediate: true, flush: 'sync' },
  )

  return {
    items,
    count,
    total,
    status,
    error,
    syncing,
    canCheckout,
    load,
    refresh,
    add,
    setQuantity,
    remove,
    /** 登入後等訪客購物車合併完；沒東西要合併就不用等 */
    whenMerged: () => merging,
    forgetGuest: () => guest.clear(),
  }
})
