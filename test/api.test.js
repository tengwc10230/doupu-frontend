import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api, connectSession, toQuery } from '@/lib/api'
import { fail, fakeServer, json } from './helpers'

let token, onExpired
beforeEach(() => {
  token = 'T1'
  onExpired = vi.fn()
  connectSession({ getToken: () => token, onExpired })
})

describe('api', () => {
  it('陣列參數重複送出，空值不送', () => {
    expect(toQuery({ roast: ['light', 'dark'], q: '', page: 2, flavor: [] })).toBe(
      '?roast=light&roast=dark&page=2',
    )
  })

  it('錯誤變成 ApiError，保留合約裡的欄位', async () => {
    fakeServer({ 'POST /cart/items': () => fail(409, 'INSUFFICIENT_STOCK', { available: 3, variantId: 7 }) })
    const e = await api.post('/cart/items', {}).catch((e) => e)
    expect(e).toBeInstanceOf(ApiError)
    expect(e).toMatchObject({
      status: 409,
      code: 'INSUFFICIENT_STOCK',
      available: 3,
      variantId: 7,
      fields: {},
    })
  })

  it('204 沒有內容也算成功', async () => {
    fakeServer({ 'DELETE /admin/products/1': () => json(204) })
    await expect(api.delete('/admin/products/1')).resolves.toBeNull()
  })

  it('該有內容的成功回應是空的：不當成功', async () => {
    fakeServer({ 'GET /cart': () => new Response('', { status: 200 }) })
    await expect(api.get('/cart')).rejects.toMatchObject({ code: 'SERVER_ERROR' })
  })

  it('不是 JSON 的錯誤頁給一般說明', async () => {
    fakeServer({ 'GET /products': () => new Response('<h1>Bad Gateway</h1>', { status: 502 }) })
    await expect(api.get('/products')).rejects.toMatchObject({ status: 502, code: 'SERVER_ERROR' })
  })

  it('斷網', async () => {
    fakeServer({ 'GET /products': () => Promise.reject(new TypeError('Failed to fetch')) })
    const e = await api.get('/products').catch((e) => e)
    expect(e.isNetwork).toBe(true)
    expect(e.message).toContain('連不上')
  })

  it('呼叫端自己取消時丟 AbortError，不當成斷網', async () => {
    const stop = new AbortController()
    vi.stubGlobal(
      'fetch',
      (_, { signal }) => new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason))),
    )
    const p = api.get('/products', { signal: stop.signal })
    stop.abort()
    await expect(p).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('帶 token 收到 401 才算過期；登入失敗的 401 不算', async () => {
    fakeServer({
      'POST /auth/login': () => fail(401, 'INVALID_CREDENTIALS'),
      'GET /cart': () => fail(401, 'UNAUTHORIZED'),
    })
    await api.post('/auth/login', {}, { auth: false }).catch(() => {})
    expect(onExpired).not.toHaveBeenCalled()
    await api.get('/cart').catch(() => {})
    expect(onExpired).toHaveBeenCalledOnce()
  })

  it('等待期間已換人登入，舊請求的 401 不會把新的人登出', async () => {
    fakeServer({ 'GET /cart': () => ((token = 'T2'), fail(401, 'UNAUTHORIZED')) })
    await api.get('/cart').catch(() => {})
    expect(onExpired).not.toHaveBeenCalled()
  })
})
