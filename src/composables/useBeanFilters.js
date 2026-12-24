import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { FLAVORS, ROASTS } from '@/lib/labels'

export const SORTS = [
  { value: 'newest', label: '新上架在前' },
  { value: 'price_asc', label: '價格低到高' },
  { value: 'price_desc', label: '價格高到低' },
]

/** 網址上的頁碼。亂填的當第 1 頁；大到離譜的先壓低，讀到總頁數後會退回最後一頁 */
export const pageOf = (text) => Math.min(1e6, Math.max(1, Math.trunc(Number(text)) || 1))

/** 列表的篩選條件，網址是唯一的來源：可以分享、可以按上一頁。看不懂的值直接忽略。 */
export function useBeanFilters() {
  const route = useRoute()
  const router = useRouter()

  const pick = (key, allowed) =>
    [...new Set([route.query[key] ?? []].flat())].filter((v) => Object.hasOwn(allowed, v))
  const one = (key) => [route.query[key]].flat()[0] ?? ''

  const filters = computed(() => ({
    q: one('q').trim().slice(0, 50),
    roast: pick('roast', ROASTS),
    flavor: pick('flavor', FLAVORS),
    sort: SORTS.some((s) => s.value === one('sort')) ? one('sort') : 'newest',
    page: pageOf(one('page')),
    view: one('view') === 'table' ? 'table' : 'plate',
  }))
  const active = computed(
    () => !!(filters.value.q || filters.value.roast.length || filters.value.flavor.length),
  )

  /** 改條件就回到第 1 頁；預設值不寫進網址 */
  function update(patch, { replace = false } = {}) {
    const next = { ...filters.value, page: 1, ...patch }
    const query = {
      q: next.q || undefined,
      roast: next.roast.length ? next.roast : undefined,
      flavor: next.flavor.length ? next.flavor : undefined,
      sort: next.sort === 'newest' ? undefined : next.sort,
      page: next.page > 1 ? next.page : undefined,
      view: next.view === 'table' ? 'table' : undefined,
    }
    return router[replace ? 'replace' : 'push']({ query })
  }
  const clear = () => update({ q: '', roast: [], flavor: [] })

  return { filters, active, update, clear }
}
