/* API 用戶端：所有請求都經過這裡，錯誤一律變成 ApiError，畫面可以直接顯示 message。 */

const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/+$/, '')
const TIMEOUT = 20_000

export class ApiError extends Error {
  constructor(status, { code, message, ...detail }) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = detail.fields ?? {}
    this.available = detail.available
    this.currentTotal = detail.currentTotal
    this.variantId = detail.variantId
  }
  /** 連不上或逾時：不知道後端有沒有收到 */
  get isNetwork() {
    return this.status === 0
  }
}

// 由登入狀態的 store 接上，避免這裡反過來依賴 store
let session = { getToken: () => null, onExpired: () => {} }
export const connectSession = (s) => (session = s)

export function toQuery(params = {}) {
  const q = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    for (const v of [value].flat()) if (v !== undefined && v !== null && v !== '') q.append(key, v)
  }
  const s = q.toString()
  return s ? `?${s}` : ''
}

const offline = (message) => new ApiError(0, { code: 'NETWORK', message })

async function request(method, path, { query, body, headers, signal, auth = true } = {}) {
  const token = auth ? session.getToken() : null
  // 自己合併「逾時」和「呼叫端取消」：瀏覽器內建的合併要 iOS 17.4 才有
  const stop = new AbortController()
  const cancel = () => stop.abort()
  let late = false
  const timer = setTimeout(() => {
    late = true
    cancel()
  }, TIMEOUT)
  if (signal?.aborted) cancel()
  signal?.addEventListener('abort', cancel, { once: true })
  let res
  let data
  try {
    res = await fetch(BASE + path + toQuery(query), {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: stop.signal,
    })
    const text = await res.text()
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = undefined // 不是 JSON，多半是平台的錯誤頁
    }
  } catch (error) {
    if (signal?.aborted) throw error // 呼叫端自己取消的，不算錯誤
    throw offline(late ? '伺服器太久沒有回應，請再試一次。' : '連不上伺服器，請檢查網路後再試一次。')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
  // 只有 204 可以沒有內容；其他成功回應是空的，代表中途出了問題，不能當成功
  if (res.ok && (data || res.status === 204)) return data

  // 帶著 token 卻被拒絕：這個 token 失效了。送出後已經換人登入的話就不管。
  if (res.status === 401 && token && token === session.getToken()) session.onExpired()
  const error = data?.error ?? {
    code: 'SERVER_ERROR',
    message: res.status === 429 ? '操作太頻繁了，請稍後再試。' : '伺服器出了問題，請稍後再試。',
  }
  // 伺服器出錯時，畫面常在後面再接一句，所以一定要有句號
  if (res.status >= 500) error.message = error.message.replace(/。?$/, '。')
  throw new ApiError(res.status, error)
}

export const api = {
  get: (path, options) => request('GET', path, options),
  post: (path, body, options) => request('POST', path, { ...options, body }),
  put: (path, body, options) => request('PUT', path, { ...options, body }),
  patch: (path, body, options) => request('PATCH', path, { ...options, body }),
  delete: (path, options) => request('DELETE', path, options),
}
