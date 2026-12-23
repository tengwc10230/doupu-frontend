import { onBeforeUnmount, ref, shallowRef } from 'vue'
import { api } from '@/lib/api'

/** 後端 10 秒內不會重查，多留一秒。太快再查只會拿到舊的狀態，所以等滿才送出。 */
const GAP = 11_000

/** 還可能有一筆付款沒確認：去過綠界，或已過期等著取消 */
const unsettled = (o) =>
  o.paymentStatus === 'pending' || (o.status === 'pending_payment' && new Date(o.expiresAt) <= new Date())

/**
 * 讀一張訂單，去過綠界的就自動查一次付款結果。訂單頁和付款結果頁共用，說法才會一致。
 * check：''（沒在查）｜asking（正在查）｜unknown（查不到，分不清有沒有付）
 * again：第一次查完還沒收到時，再安靜地自動查幾次；left 是還剩幾次
 */
export function usePaymentCheck(id, { again = 0 } = {}) {
  const order = shallowRef(null)
  const error = ref(null)
  const loading = ref(false)
  const check = ref('')
  const left = ref(again)
  const leaving = new AbortController()
  const { signal } = leaving
  let askedAt = 0
  let timer

  async function load() {
    loading.value = true
    try {
      order.value = await api.get(`/orders/${id}`, { signal })
      error.value = null
      if (unsettled(order.value)) ask()
    } catch (e) {
      if (!signal.aborted) error.value = e
    } finally {
      loading.value = false
    }
  }

  async function ask({ quiet = false } = {}) {
    clearTimeout(timer)
    if (!quiet) check.value = 'asking'
    const wait = askedAt + GAP - Date.now()
    if (wait > 0) {
      timer = setTimeout(ask, wait, { quiet })
      return
    }
    askedAt = Date.now()
    try {
      order.value = await api.post(`/orders/${id}/payments/refresh`, undefined, { signal })
      check.value = ''
    } catch {
      check.value = 'unknown'
    }
    clearTimeout(timer)
    const { status, paymentStatus } = order.value
    if (signal.aborted || !left.value || status !== 'pending_payment' || paymentStatus !== 'pending') return
    timer = setTimeout(() => {
      left.value--
      ask({ quiet: true })
    }, GAP)
  }

  onBeforeUnmount(() => {
    leaving.abort()
    clearTimeout(timer)
  })

  return { order, error, loading, load, check, ask, left }
}
