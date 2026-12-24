import { computed, reactive, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { ApiError, api } from '@/lib/api'
import { cartSeen, checkoutDraft } from '@/lib/draft'
import { local } from '@/lib/storage'
import { useAuthStore } from './auth'

/** 改過購物車就寫一次，別的分頁會收到 storage 事件（見 useFreshCart） */
export const CART_CHANGED = 'doupu.cart'
const EMPTY = { items: [], total: 0, count: 0 }

/**
 * 購物車。後端是唯一的真相：每個操作都拿後端回傳的整個購物車換掉手上的。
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
  const server = ref(EMPTY)
  const status = ref('idle') // idle | loading | ready | error
  const error = ref(null)
  const wanted = reactive(new Map()) // 品項 id → 想要的數量
  const removing = reactive(new Set())
  const scheduled = new Map() // 品項 id → 排隊中、還沒送出的改數量
  const outdated = new Set() // 還沒送出、但數量已在別處改過的品項
  let queue = Promise.resolve()
  let refreshing = null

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

  /** 排隊執行；輪到時若已換人就不送，回來時若已換人就不收 */
  function enqueue(send) {
    const owner = auth.token
    const run = queue.then(async () => {
      if (!owner || auth.token !== owner) return
      const cart = await send()
      if (auth.token !== owner) return
      server.value = cart
      status.value = 'ready'
      error.value = null
    })
    queue = run.catch(() => {})
    return run
  }

  async function load() {
    if (!auth.token) return
    if (status.value !== 'ready') status.value = 'loading'
    const owner = auth.token
    try {
      await enqueue(() => api.get('/cart'))
    } catch (e) {
      if (auth.token !== owner) return
      error.value = e
      status.value = 'error'
    }
  }

  /** 切回分頁時用：畫面不閃，讀不到就先用手上的。連續呼叫只讀一次。 */
  function refresh() {
    if (status.value !== 'ready') return load()
    refreshing ??= enqueue(async () => {
      const cart = await api.get('/cart')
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
   * 沒收到回應或回應壞掉時，後端可能其實做完了：重讀後用 done 核對，做完了就當作成功；
   * 沒辦法核對就標上 e.unsure，畫面不能說成「沒有做」。done 回傳 null 代表看不出來。
   */
  async function mutate(send, done) {
    try {
      await enqueue(send)
    } catch (e) {
      const owner = auth.token
      if (!owner) throw e
      const reread = await enqueue(() => api.get('/cart')).then(
        () => auth.token === owner,
        () => false,
      )
      const lost = e.isNetwork || e.status >= 500 || e.status < 300
      const finished = lost && reread ? done() : null
      e.unsure = lost && finished === null
      if (!finished) throw e
    }
    local.write(CART_CHANGED, Date.now())
  }

  /** 加入一包。失敗會丟 ApiError，message 可以直接顯示。 */
  function add(variantId, quantity) {
    const now = () => quantityOf((i) => i.variantId === variantId)
    let before = null
    return mutate(
      () => {
        if (status.value === 'ready') before = now()
        return api.post('/cart/items', { variantId, quantity })
      },
      () => (before === null ? null : now() >= before + quantity),
    )
  }

  function setQuantity(id, quantity) {
    wanted.set(id, quantity)
    if (scheduled.has(id)) return scheduled.get(id)
    let sent
    const job = mutate(
      () => {
        scheduled.delete(id)
        sent = wanted.get(id)
        if (outdated.delete(id))
          throw new ApiError(409, { code: 'CHANGED_ELSEWHERE', message: '數量剛才在別的地方改過' })
        return api.patch(`/cart/items/${id}`, { quantity: sent })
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
        () => api.delete(`/cart/items/${id}`),
        () => !quantityOf((i) => i.id === id),
      )
    } finally {
      removing.delete(id)
    }
  }

  // 登入就讀、登出就清、換人就先清再讀
  watch(
    () => auth.user?.id,
    (id) => {
      // 登出；過期的話要留著
      if (!auth.token && !auth.expired) [checkoutDraft, cartSeen].forEach((d) => d.clear())
      reset()
      if (id) load()
    },
    { immediate: true, flush: 'sync' },
  )

  return { items, count, total, status, error, syncing, canCheckout, load, refresh, add, setQuantity, remove }
})
