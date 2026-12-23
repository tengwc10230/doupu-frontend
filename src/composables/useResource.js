import { onBeforeUnmount, ref, shallowRef } from 'vue'
import { api } from '@/lib/api'

/** 讀單一筆資料，例如一張訂單。重讀失敗時保留手上的舊資料，error 說明原因。 */
export function useResource(path) {
  const data = shallowRef(null)
  const error = ref(null)
  const loading = ref(false)
  const leaving = new AbortController()

  async function load() {
    loading.value = true
    try {
      data.value = await api.get(path, { signal: leaving.signal })
      error.value = null
    } catch (e) {
      if (!leaving.signal.aborted) error.value = e
    } finally {
      loading.value = false
    }
  }
  onBeforeUnmount(() => leaving.abort())

  return { data, error, loading, load }
}
