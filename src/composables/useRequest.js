import { onScopeDispose, ref, shallowRef, watch } from 'vue'
import { api, toQuery } from '@/lib/api'

const cache = new Map()
const CACHE_SIZE = 40

/**
 * 讀公開資料（GET），條件變了就重讀，舊的請求會取消。
 * 看過的條件先顯示手上那份、同時在背後更新，所以按上一頁馬上有畫面，捲動位置也回得去。
 *
 * source() 回傳 { path, query }；回傳 null 就不讀。
 */
export function useRequest(source) {
  const data = shallowRef(null)
  const error = shallowRef(null)
  const loading = ref(false)
  let stop

  async function load() {
    stop?.abort()
    const req = source()
    if (!req) return
    const mine = (stop = new AbortController())
    const key = req.path + toQuery(req.query)
    if (cache.has(key)) data.value = cache.get(key)
    loading.value = true
    error.value = null
    try {
      const fresh = await api.get(req.path, { query: req.query, signal: mine.signal })
      if (mine !== stop) return
      cache.delete(key)
      cache.set(key, fresh)
      if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value)
      data.value = fresh
    } catch (e) {
      if (mine !== stop || mine.signal.aborted) return
      // 已經不存在的東西不能再顯示舊的
      if (e.status === 404) cache.delete(key)
      data.value = cache.get(key) ?? null
      if (!data.value) error.value = e
    }
    loading.value = false
  }

  watch(() => JSON.stringify(source()), load, { immediate: true })
  onScopeDispose(() => stop?.abort())
  return { data, error, loading, reload: load }
}
