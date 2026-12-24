import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { cartOf, deferred, fail, fakeServer, json, member } from './helpers'

let auth, cart, server
const flush = () => new Promise((r) => setTimeout(r))

beforeEach(async () => {
  localStorage.clear()
  setActivePinia(createPinia())
  server = fakeServer({
    'POST /auth/login': ({ body }) => json(200, { token: `T${body.id}`, user: { ...member, id: body.id } }),
    'GET /cart': () => json(200, cartOf([1, 2], [2, 1])),
  })
  auth = useAuthStore()
  cart = useCartStore()
  await auth.login({ id: 1 })
  await flush()
})

describe('購物車', () => {
  it('登入後自動讀取', () => {
    expect(cart).toMatchObject({ status: 'ready', count: 3, total: 300, canCheckout: true })
  })

  it('加入後以後端回傳的為準', async () => {
    server.routes['POST /cart/items'] = () => json(200, cartOf([1, 5]))
    await cart.add(10, 3)
    expect(server.calls.at(-1).body).toEqual({ variantId: 10, quantity: 3 })
    expect(cart.count).toBe(5)
  })

  it('改數量先顯示，未確認前不能結帳', async () => {
    const answer = deferred()
    server.routes['PATCH /cart/items/1'] = () => answer.promise
    const done = cart.setQuantity(1, 4)
    expect(cart.items[0]).toMatchObject({ quantity: 4, subtotal: 400, busy: true })
    expect(cart).toMatchObject({ count: 5, total: 500, syncing: true, canCheckout: false })
    answer.resolve(json(200, cartOf([1, 4], [2, 1])))
    await done
    expect(cart).toMatchObject({ count: 5, total: 500, syncing: false, canCheckout: true })
  })

  it('連按只送第一次和最後一次', async () => {
    const first = deferred()
    server.routes['PATCH /cart/items/1'] = ({ body }) =>
      body.quantity === 3 ? first.promise : json(200, cartOf([1, body.quantity], [2, 1]))
    const jobs = [cart.setQuantity(1, 3)]
    await flush()
    jobs.push(cart.setQuantity(1, 4), cart.setQuantity(1, 5), cart.setQuantity(1, 6))
    first.resolve(json(200, cartOf([1, 3], [2, 1])))
    await jobs[0]
    expect(cart.items[0].quantity).toBe(6) // 第一次的回應不會把畫面跳回 3
    await Promise.all(jobs)
    expect(server.calls.filter((c) => c.key.startsWith('PATCH')).map((c) => c.body.quantity)).toEqual([3, 6])
    expect(cart.items[0]).toMatchObject({ quantity: 6, busy: false })
  })

  it('庫存不足：畫面還原成重讀後的購物車，錯誤交給頁面', async () => {
    server.routes['PATCH /cart/items/1'] = () => fail(409, 'INSUFFICIENT_STOCK', { available: 2 })
    server.routes['GET /cart'] = () => json(200, cartOf([1, 2, { stock: 2 }], [2, 1]))
    await expect(cart.setQuantity(1, 9)).rejects.toMatchObject({ available: 2 })
    expect(cart.items[0]).toMatchObject({ quantity: 2, stock: 2, busy: false })
  })

  it('斷線且重讀也失敗：還原成最後一次確認的樣子', async () => {
    const down = () => Promise.reject(new TypeError())
    server.routes['PATCH /cart/items/1'] = down
    server.routes['GET /cart'] = down
    await expect(cart.setQuantity(1, 9)).rejects.toMatchObject({ isNetwork: true })
    expect(cart).toMatchObject({ count: 3, syncing: false, status: 'ready' })
  })

  it('移除成功才消失，失敗就留著', async () => {
    server.routes['DELETE /cart/items/1'] = () => fail(500, 'INTERNAL')
    await expect(cart.remove(1)).rejects.toBeTruthy()
    expect(cart.items).toHaveLength(2)
    server.routes['DELETE /cart/items/1'] = () => json(200, cartOf([2, 1]))
    await cart.remove(1)
    expect(cart.items.map((i) => i.id)).toEqual([2])
  })

  describe('回應掉了', () => {
    const down = () => Promise.reject(new TypeError())
    const act = {
      移除: ['DELETE /cart/items/1', () => cart.remove(1), [[2, 1]]],
      改數量: [
        'PATCH /cart/items/1',
        () => cart.setQuantity(1, 9),
        [
          [1, 9],
          [2, 1],
        ],
      ],
      加入: [
        'POST /cart/items',
        () => cart.add(10, 3),
        [
          [1, 5],
          [2, 1],
        ],
      ],
    }
    it.each(Object.keys(act))('%s：重讀發現後端其實做完了，就當作成功', async (name) => {
      const [route, run, after] = act[name]
      server.routes[route] = down
      server.routes['GET /cart'] = () => json(200, cartOf(...after))
      await run()
      expect(cart.items.map((i) => [i.id, i.quantity])).toEqual(after)
    })
    it.each(Object.keys(act))('%s：重讀後確定沒做，照實失敗；讀不到才說不確定', async (name) => {
      const [route, run] = act[name]
      server.routes[route] = down
      await expect(run()).rejects.toMatchObject({ unsure: false })
      server.routes['GET /cart'] = down
      await expect(run()).rejects.toMatchObject({ unsure: true })
    })
  })

  it('有品項不能買時不能結帳，總額也不算它', async () => {
    server.routes['GET /cart'] = () => json(200, cartOf([1, 2, { available: false }], [2, 1]))
    await cart.load()
    expect(cart).toMatchObject({ total: 100, canCheckout: false })
  })

  it('換人登入：清空，前一人晚到的回應不會出現', async () => {
    const late = deferred()
    server.routes['POST /cart/items'] = () => late.promise
    const job = cart.add(10, 1)
    await flush()
    auth.logout()
    expect(cart).toMatchObject({ count: 0, status: 'idle' })
    server.routes['GET /cart'] = () => json(200, cartOf([9, 1]))
    await auth.login({ id: 2 })
    late.resolve(json(200, cartOf([1, 99])))
    await job
    await flush()
    expect(cart.items.map((i) => i.id)).toEqual([9])
  })

  it('別的分頁改過：安靜重讀，不會回到讀取中；讀不到就先用舊的', async () => {
    const answer = deferred()
    server.routes['GET /cart'] = () => answer.promise
    const job = cart.refresh()
    await flush()
    expect(cart).toMatchObject({ status: 'ready', count: 3 })
    answer.resolve(json(200, cartOf([1, 4], [2, 1])))
    await job
    expect(cart.count).toBe(5)
    server.routes['GET /cart'] = () => fail(500, 'INTERNAL')
    await cart.refresh()
    expect(cart).toMatchObject({ status: 'ready', count: 5 })
  })

  it('重讀還沒回來就按加號：數量已在別處改過，就不送出舊算的數量', async () => {
    const answer = deferred()
    server.routes['GET /cart'] = () => answer.promise
    cart.refresh()
    await flush()
    const job = cart.setQuantity(1, 3)
    answer.resolve(json(200, cartOf([1, 4], [2, 1])))
    await expect(job).rejects.toMatchObject({ code: 'CHANGED_ELSEWHERE' })
    expect(server.count('PATCH /cart/items/1')).toBe(0)
    expect(cart.items[0]).toMatchObject({ quantity: 4, busy: false })
  })

  it('重讀時別處沒改過：客人剛按的數量照送', async () => {
    server.routes['PATCH /cart/items/1'] = ({ body }) => json(200, cartOf([1, body.quantity], [2, 1]))
    cart.refresh()
    await cart.setQuantity(1, 3)
    expect(cart.items[0].quantity).toBe(3)
  })

  it('讀取失敗有錯誤狀態，可以重試', async () => {
    auth.logout()
    server.routes['GET /cart'] = () => fail(500, 'INTERNAL')
    await auth.login({ id: 3 })
    await flush()
    expect(cart.status).toBe('error')
    server.routes['GET /cart'] = () => json(200, cartOf([1, 1]))
    await cart.load()
    expect(cart).toMatchObject({ status: 'ready', count: 1, error: null })
  })
})
