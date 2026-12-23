import { computed, reactive, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { api } from '@/lib/api'
import { useAuthStore } from './auth'

const EMPTY = { items: [], total: 0, count: 0 }

/**
 * 購物車。後端是唯一的真相：每個操作都拿後端回傳的整個購物車換掉手上的。
 *
 * - 請求排隊一個一個送，回應不會互相蓋掉。
 * - 改數量先顯示在畫面上（wanted），後端確認後才算數；失敗就拿掉 wanted，畫面自然還原。
 * - 連按加減只送最後一次的數量。
 * - 任何操作失敗都會重讀一次，因為庫存可能變了，斷線時也不知道後端有沒有收到。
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
  let queue = Promise.resolve()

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

  /** 送出操作；失敗就重讀，再把原本的錯誤交給畫面 */
  async function mutate(send) {
    try {
      await enqueue(send)
    } catch (e) {
      if (auth.token) await enqueue(() => api.get('/cart')).catch(() => {})
      throw e
    }
  }

  /** 加入一包。失敗會丟 ApiError，message 可以直接顯示。 */
  const add = (variantId, quantity) => mutate(() => api.post('/cart/items', { variantId, quantity }))

  function setQuantity(id, quantity) {
    wanted.set(id, quantity)
    if (scheduled.has(id)) return scheduled.get(id)
    let sent
    const job = mutate(() => {
      scheduled.delete(id)
      sent = wanted.get(id)
      return api.patch(`/cart/items/${id}`, { quantity: sent })
    }).finally(() => {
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
      await mutate(() => api.delete(`/cart/items/${id}`))
    } finally {
      removing.delete(id)
    }
  }

  // 登入就讀、登出就清、換人就先清再讀
  watch(
    () => auth.user?.id,
    (id) => {
      reset()
      if (id) load()
    },
    { immediate: true, flush: 'sync' },
  )

  return { items, count, total, status, error, syncing, canCheckout, load, add, setQuantity, remove }
})
