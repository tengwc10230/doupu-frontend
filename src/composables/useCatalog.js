import { computed, ref, shallowRef } from 'vue'
import { api } from '@/lib/api'

/* 全部上架的豆子，新的在前。首頁檢索表要算每格幾支，商品頁和查無結果要找相近的，都用同一份。 */
const beans = shallowRef([])
const status = ref('idle') // idle | loading | ready | error
const error = shallowRef(null)
let running = null

async function fetchAll() {
  if (status.value !== 'ready') status.value = 'loading'
  try {
    const page = (n) => api.get('/products', { query: { pageSize: 48, page: n } })
    const first = await page(1)
    const more = Array.from({ length: first.pageInfo.totalPages - 1 }, (_, i) => page(i + 2))
    const all = [first, ...(await Promise.all(more))].flatMap((p) => p.items)
    // 讀取途中有人上架，頁與頁之間可能重複
    beans.value = [...new Map(all.map((b) => [b.id, b])).values()]
    status.value = 'ready'
    error.value = null
  } catch (e) {
    if (status.value === 'ready') return // 手上有舊的就先用
    error.value = e
    status.value = 'error'
  }
}

export function useCatalog() {
  const load = () => (running ??= fetchAll().finally(() => (running = null)))
  load()
  return { beans, status, error, load, newest: computed(() => beans.value.slice(0, 6)) }
}
