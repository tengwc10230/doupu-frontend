import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '@/lib/api'
import { pageOf } from './useBeanFilters'

const PAGE_SIZE = 12

/**
 * 分頁列表：條件都在網址裡（keys 是用得到的），網址變了就重讀，舊的請求會取消。
 * allowed 是某個條件可以有的值，網址帶了別的就當作沒有這個條件。
 */
export function usePagedList(path, keys = [], allowed = {}) {
  const route = useRoute()
  const router = useRouter()
  const here = route.name
  const data = shallowRef(null)
  const error = ref(null)
  const loading = ref(false)
  let current

  const one = (v) => [v].flat()[0] || undefined
  const valid = (k, v) => (allowed[k]?.includes(v) === false ? undefined : v)
  const filters = computed(() => Object.fromEntries(keys.map((k) => [k, valid(k, one(route.query[k]))])))
  const page = computed(() => pageOf(one(route.query.page)))

  async function load() {
    current?.abort()
    const mine = (current = new AbortController())
    loading.value = true
    try {
      const result = await api.get(path, {
        query: { ...filters.value, page: page.value, pageSize: PAGE_SIZE },
        signal: mine.signal,
      })
      if (mine.signal.aborted) return
      const last = result.pageInfo.totalPages
      if (last && page.value > last) return setQuery({ page: last > 1 ? last : undefined })
      data.value = result
      error.value = null
    } catch (e) {
      if (!mine.signal.aborted) error.value = e
    } finally {
      if (mine === current) loading.value = false
    }
  }

  /** 換條件；沒指定頁碼就回第一頁 */
  const setQuery = (patch) => router.replace({ query: { ...route.query, page: undefined, ...patch } })

  /** 操作成功後，用後端回傳的那一筆換掉列表裡的 */
  function patchItem(item) {
    data.value = { ...data.value, items: data.value.items.map((i) => (i.id === item.id ? item : i)) }
  }

  watch(
    () => route.name === here && JSON.stringify([filters.value, page.value]),
    (key) => key && load(),
    { immediate: true },
  )
  onBeforeUnmount(() => current?.abort())

  return { data, error, loading, filters, load, setQuery, patchItem }
}
