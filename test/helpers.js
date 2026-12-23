import { vi } from 'vitest'

export const json = (status, body) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

export const fail = (status, code, extra = {}) =>
  json(status, { error: { code, message: `訊息:${code}`, ...extra } })

/** 假的後端。routes: { 'GET /cart': (request) => Response }；記下每個請求 */
export function fakeServer(routes) {
  const calls = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, init) => {
      const path = url.replace('http://localhost:3000/api', '')
      const call = {
        key: `${init.method} ${path}`,
        token: init.headers.Authorization?.replace('Bearer ', ''),
        body: init.body && JSON.parse(init.body),
      }
      calls.push(call)
      const handler = routes[call.key]
      if (!handler) throw new Error(`沒有準備 ${call.key}`)
      return handler(call)
    }),
  )
  return { calls, routes, count: (key) => calls.filter((c) => c.key === key).length }
}

export function deferred() {
  let resolve, reject
  const promise = new Promise((a, b) => ([resolve, reject] = [a, b]))
  return { promise, resolve, reject }
}

export const member = { id: 1, email: 'a@example.com', name: '阿明', role: 'member' }

export const cartOf = (...items) => {
  const full = items.map(([id, quantity, more = {}]) => ({
    id,
    variantId: id * 10,
    quantity,
    weight: 'half_pound',
    price: 100,
    stock: 9,
    subtotal: quantity * 100,
    available: true,
    product: {},
    ...more,
  }))
  return {
    items: full,
    count: full.reduce((s, i) => s + i.quantity, 0),
    total: full.reduce((s, i) => s + (i.available ? i.subtotal : 0), 0),
  }
}
