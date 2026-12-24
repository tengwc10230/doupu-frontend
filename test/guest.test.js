import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { alone } from '@/lib/alone'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { useToastStore } from '@/stores/toast'
import { cartOf, deferred, fail, fakeServer, json, member } from './helpers'
import { button, fill, press, settle, submit, text, visit } from './page'

/* 訪客購物車：沒登入也能加入、查看、修改，登入後合併到會員購物車。 */

const KEY = 'doupu.guest'
const info = (id) => ({
  id,
  country: '肯亞',
  name: `涅里 ${id}`,
  roast: 'light',
  flavor: 'floral_fruity',
  process: 'washed',
  notes: ['莓果'],
})
const product = (id, { stock = 8, price = 450 } = {}) => ({
  ...info(id),
  description: '',
  minPrice: price,
  variants: [
    { id: id * 10, weight: 'half_pound', price, stock },
    { id: id * 10 + 1, weight: 'one_pound', price: price * 2, stock },
  ],
})
const saved = (id, quantity) => ({
  variantId: id * 10,
  productId: id,
  quantity,
  weight: 'half_pound',
  product: info(id),
})
const put = (...lines) => localStorage.setItem(KEY, JSON.stringify(lines.map((l) => saved(...l))))
const bag = () => JSON.parse(localStorage.getItem(KEY) ?? '[]').map((l) => [l.variantId, l.quantity])
const drop = () => Promise.reject(new TypeError('Failed to fetch'))
const flush = () => new Promise((r) => setTimeout(r))

/** 會員購物車放在這裡，POST 真的會累加，才看得出有沒有重複加 */
let server, mine
const memberCart = () =>
  json(200, cartOf(...[...mine].map(([v, n]) => [v, n, { variantId: v, product: info(Math.floor(v / 10)) }])))
const accept = ({ body }) => {
  mine.set(body.variantId, (mine.get(body.variantId) ?? 0) + body.quantity)
  return memberCart()
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  mine = new Map()
  server = fakeServer({
    'POST /auth/login': () => json(200, { token: 'T1', user: member }),
    'POST /auth/register': () => json(201, { token: 'T1', user: member }),
    'GET /auth/me': () => json(200, member),
    'GET /cart': memberCart,
    'POST /cart/items': accept,
    'GET /products/1': () => json(200, product(1)),
    'GET /products/2': () => json(200, product(2)),
    'GET /products?pageSize=48&page=1': () =>
      json(200, { items: [product(1), product(2)], pageInfo: { totalPages: 1 } }),
    'GET /orders?page=1&pageSize=1': () => json(200, { items: [] }),
    'GET /orders?page=1&pageSize=5': () => json(200, { items: [] }),
  })
})
afterEach(() => vi.restoreAllMocks())

/** 夠像真的：同一個名字一次只給一個人，signal 只取消等待 */
function fakeLocks() {
  let last = Promise.resolve()
  return {
    request(_, { signal }, job) {
      const mine = last.then(() => {
        if (signal.aborted) throw new DOMException('', 'AbortError')
        return job()
      })
      last = mine.catch(() => {})
      return mine
    },
  }
}
/** 用指定的 navigator.locks 跑一段 */
async function withLocks(value, run) {
  Object.defineProperty(navigator, 'locks', { value, configurable: true })
  try {
    await run()
  } finally {
    delete navigator.locks
  }
}

describe('訪客購物車', () => {
  let auth, cart
  function open() {
    setActivePinia(createPinia())
    auth = useAuthStore()
    cart = useCartStore()
  }

  it('加入後記在這台裝置，重新整理還在；不碰會員的 API', async () => {
    open()
    await cart.add(10, 2, 1)
    expect(cart).toMatchObject({ status: 'ready', count: 2, total: 900 })
    expect(cart.items[0]).toMatchObject({
      variantId: 10,
      quantity: 2,
      weight: 'half_pound',
      price: 450,
      stock: 8,
      available: true,
    })
    open()
    expect(cart.count).toBe(2) // 不用等讀取
    await cart.load()
    expect(cart.total).toBe(900)
    expect(server.calls.every((c) => c.key.startsWith('GET /products/'))).toBe(true)
  })

  it('只存編號、數量和顯示用的名稱，不存價格和庫存', async () => {
    open()
    await cart.add(10, 2, 1)
    const text = localStorage.getItem(KEY)
    expect(JSON.parse(text)).toEqual([saved(1, 2)])
    expect(text).not.toMatch(/price|stock/)
  })

  it('同一規格累加，最多 20 包，也不能超過庫存；失敗時原本的不變', async () => {
    server.routes['GET /products/1'] = () => json(200, product(1, { stock: 50 }))
    open()
    await cart.add(10, 15, 1)
    await cart.add(10, 5, 1)
    await expect(cart.add(10, 1, 1)).rejects.toMatchObject({ status: 409, code: 'QUANTITY_LIMIT' })
    await expect(cart.add(20, 9, 2)).rejects.toMatchObject({ code: 'INSUFFICIENT_STOCK', available: 8 })
    expect(bag()).toEqual([[10, 20]])
  })

  it('改數量、移除都存起來', async () => {
    put([1, 2], [2, 1])
    open()
    await cart.load()
    await cart.setQuantity(10, 5)
    await cart.remove(20)
    expect(bag()).toEqual([[10, 5]])
    expect(cart).toMatchObject({ count: 5, total: 2250, canCheckout: true, syncing: false })
    await expect(cart.setQuantity(10, 9)).rejects.toMatchObject({ code: 'INSUFFICIENT_STOCK' })
    expect(cart.items[0]).toMatchObject({ quantity: 5, busy: false })
  })

  it('下架、庫存不夠：標示買不到、不算進總計、不能結帳', async () => {
    put([1, 5], [2, 1])
    server.routes['GET /products/1'] = () => json(200, product(1, { stock: 3 }))
    server.routes['GET /products/2'] = () => fail(404, 'NOT_FOUND')
    open()
    await cart.load()
    expect(cart.items.map((i) => i.available)).toEqual([false, false])
    expect(cart).toMatchObject({ count: 6, total: 0, canCheckout: false })
  })

  it.each([
    '{壞掉',
    'null',
    '{"a":1}',
    '[null,1,"x",{}]',
    JSON.stringify([{ variantId: 10, productId: 1, quantity: 2 }]),
    JSON.stringify([saved(1, 0), saved(1, 1.5), saved(1, 99), { ...saved(1, 1), weight: 'toString' }]),
    JSON.stringify([{ ...saved(1, 1), product: { ...info(1), roast: '燒焦' } }]),
  ])('存的東西壞掉就當作空的：%s', async (broken) => {
    localStorage.setItem(KEY, broken)
    open()
    await cart.load()
    expect(cart).toMatchObject({ status: 'ready', count: 0, items: [] })
    await cart.add(10, 1, 1)
    expect(bag()).toEqual([[10, 1]])
  })

  it.each(['getItem', 'setItem'])('localStorage 的 %s 不能用：這次照樣能用', async (name) => {
    vi.spyOn(Storage.prototype, name).mockImplementation(() => {
      throw new DOMException('no', 'SecurityError')
    })
    open()
    await cart.add(10, 2, 1)
    await cart.add(20, 1, 2)
    await cart.setQuantity(10, 3)
    expect(cart.count).toBe(4)
    await cart.remove(20)
    await auth.login({})
    await cart.whenMerged()
    expect([...mine]).toEqual([[10, 3]])
    auth.logout()
    expect(cart.count).toBe(0)
  })

  it('別的分頁加了新的一支、這裡還沒讀到價格：先去讀，不會說它下架', async () => {
    put([1, 2])
    open()
    await cart.load()
    put([1, 2], [2, 1])
    await cart.setQuantity(10, 3)
    expect(cart.status).not.toBe('ready')
    await vi.waitFor(() => expect(cart.status).toBe('ready'))
    expect(cart).toMatchObject({ count: 4, total: 1800, canCheckout: true })
  })

  it('讀不到商品：可以重試，包數還在', async () => {
    put([1, 2])
    server.routes['GET /products/1'] = drop
    open()
    await cart.load()
    expect(cart).toMatchObject({ status: 'error', count: 2 })
    server.routes['GET /products/1'] = () => json(200, product(1))
    await cart.load()
    expect(cart).toMatchObject({ status: 'ready', total: 900 })
  })

  it('還沒看過購物車頁時，切回分頁只更新包數，不讀商品', async () => {
    open()
    put([1, 4])
    await cart.refresh()
    expect(cart.count).toBe(4)
    expect(server.calls).toEqual([])
  })
})

describe('登入後合併', () => {
  let auth, cart, toast
  function open() {
    setActivePinia(createPinia())
    auth = useAuthStore()
    cart = useCartStore()
    toast = useToastStore()
  }
  const signIn = async () => {
    await auth.login({})
    await cart.whenMerged()
  }

  it('逐一加入，訪客的清空；讀到的是合併後的購物車', async () => {
    mine.set(10, 1)
    put([1, 2], [2, 1])
    open()
    await signIn()
    expect([...mine]).toEqual([
      [10, 3],
      [20, 1],
    ])
    expect(bag()).toEqual([])
    expect(cart).toMatchObject({ status: 'ready', count: 4 })
    expect(toast.list.at(-1).message).toContain('原本就有 1 包')
  })

  it('會員購物車本來是空的：不用多說', async () => {
    put([1, 2])
    open()
    await signIn()
    expect(toast.list).toEqual([])
  })

  it('送出前就先從訪客購物車拿掉', async () => {
    put([1, 2], [2, 1])
    const seen = []
    server.routes['POST /cart/items'] = (call) => {
      seen.push(bag())
      return accept(call)
    }
    open()
    await signIn()
    expect(seen).toEqual([[[20, 1]], []])
  })

  it('庫存不足或下架：不放回，說是哪一支，其他照樣加入', async () => {
    put([1, 2], [2, 1])
    server.routes['POST /cart/items'] = (call) =>
      call.body.variantId === 10 ? fail(409, 'INSUFFICIENT_STOCK', { available: 1 }) : accept(call)
    open()
    await signIn()
    expect(bag()).toEqual([])
    expect([...mine]).toEqual([[20, 1]])
    const said = toast.list.at(-1)
    expect(said.tone).toBe('error')
    expect(said.message + said.detail).toContain('肯亞 涅里 1｜淺焙，半磅')
    expect(said.message + said.detail).toContain('訊息:INSUFFICIENT_STOCK')
    expect(said.message + said.detail).not.toContain('涅里 2')
  })

  it('斷線、核對後確定沒進去：放回，連線恢復再試只加一次', async () => {
    put([1, 2], [2, 1])
    server.routes['POST /cart/items'] = drop
    open()
    await signIn()
    expect(server.count('POST /cart/items')).toBe(1) // 斷線就不用一支一支等
    expect(bag()).toEqual([
      [10, 2],
      [20, 1],
    ])
    server.routes['POST /cart/items'] = accept
    toast.list.at(-1).action.run()
    await vi.waitFor(() => expect(cart.count).toBe(3))
    expect([...mine]).toEqual([
      [10, 2],
      [20, 1],
    ])
    expect(bag()).toEqual([])
  })

  it('回應掉了但其實加進去了：不放回，也不再加', async () => {
    put([1, 2])
    server.routes['POST /cart/items'] = (call) => {
      accept(call)
      return drop()
    }
    open()
    await signIn()
    await cart.load()
    expect(mine.get(10)).toBe(2)
    expect(bag()).toEqual([])
    expect(cart.count).toBe(2)
  })

  it('回應掉了又無法核對：不放回，照實說不確定', async () => {
    put([1, 2])
    server.routes['POST /cart/items'] = () => {
      server.routes['GET /cart'] = drop
      return drop()
    }
    open()
    await signIn()
    expect(bag()).toEqual([])
    expect(toast.list.at(-1).message).toContain('不確定')
  })

  it('忙線（429）：放回', async () => {
    put([1, 2])
    server.routes['POST /cart/items'] = () => fail(429, 'TOO_MANY')
    open()
    await signIn()
    expect(bag()).toEqual([[10, 2]])
  })

  it('一開始就讀不到會員購物車：一包都不送，之後再合併', async () => {
    put([1, 2])
    server.routes['GET /cart'] = drop
    open()
    await signIn()
    expect(cart.status).toBe('error')
    expect(server.count('POST /cart/items')).toBe(0)
    expect(bag()).toEqual([[10, 2]])
    server.routes['GET /cart'] = memberCart
    await cart.load()
    expect(cart.count).toBe(2)
  })

  it('合併到一半登入過期：沒加到的留著', async () => {
    put([1, 2], [2, 1])
    server.routes['POST /cart/items'] = () => fail(401, 'UNAUTHORIZED')
    open()
    await signIn()
    expect(auth.expired).toBe(true)
    expect(bag()).toHaveLength(2)
    expect(cart.count).toBe(3)
  })

  it('重新整理：訪客購物車是空的就只讀一次會員購物車', async () => {
    localStorage.setItem('doupu.token', 'T1')
    open()
    await auth.restore()
    await flush()
    expect(server.calls.map((c) => c.key)).toEqual(['GET /auth/me', 'GET /cart'])
  })

  it('正在加入時登入了：那一包也會合併，不會留在外面', async () => {
    const answer = deferred()
    server.routes['GET /products/1'] = () => answer.promise
    open()
    const adding = cart.add(10, 2, 1)
    await flush()
    await auth.login({})
    answer.resolve(json(200, product(1)))
    await adding
    await vi.waitFor(() => expect(cart.count).toBe(2))
    expect([...mine]).toEqual([[10, 2]])
    expect(bag()).toEqual([])
  })

  it.each([
    ['有 navigator.locks', fakeLocks],
    ['沒有 navigator.locks', () => undefined],
  ])('兩個分頁同時登入，只加一次（%s）', async (_, locks) => {
    await withLocks(locks(), async () => {
      put([1, 2], [2, 1])
      open()
      const first = { auth, cart }
      open()
      await Promise.all([first.auth.login({}), auth.login({})])
      await Promise.all([first.cart.whenMerged(), cart.whenMerged()])
      expect([...mine]).toEqual([
        [10, 2],
        [20, 1],
      ])
      expect(bag()).toEqual([])
    })
  })

  it.each([
    ['有 navigator.locks', fakeLocks],
    ['沒有 navigator.locks', () => undefined],
  ])('同一時間只有一個分頁在做（%s）', async (_, locks) => {
    await withLocks(locks(), async () => {
      let doing = 0
      let most = 0
      const job = async () => {
        most = Math.max(most, ++doing)
        await new Promise((r) => setTimeout(r, 30))
        doing--
      }
      const done = await Promise.all([alone('t', job), alone('t', job), alone('t', job)])
      expect(done).toContain(true)
      expect(most).toBe(1)
      expect(localStorage.getItem('t.lock')).toBeNull()
    })
  })

  it('上一個分頁合併到一半就關掉：過一陣子還是能合併', async () => {
    localStorage.setItem('doupu.guest.lock', `${Date.now() - 10 * 60_000} x`)
    put([1, 2])
    open()
    await signIn()
    expect(mine.get(10)).toBe(2)
  })
})

describe('訪客看購物車頁', () => {
  it('不用登入就能看、能改；結帳前才請人登入', async () => {
    put([1, 2])
    const router = await visit('/cart')
    expect(router.currentRoute.value.path).toBe('/cart')
    expect(text()).toContain('涅里 1')
    expect(text()).toContain('900 元')
    await press('增加一包')
    expect(text()).toContain('一共 3 包')
    await press('登入後結帳')
    expect(router.currentRoute.value).toMatchObject({ name: 'login', query: { redirect: '/checkout' } })
    expect(text()).toContain('購物車裡的 3 包')
    expect(server.calls.some((c) => c.key.includes('/cart') || c.key.includes('/orders'))).toBe(false)
  })

  it('登入後合併，直接到結帳頁', async () => {
    put([1, 2])
    const router = await visit('/login?redirect=/checkout')
    await fill({ 電子郵件: 'a@example.com', 密碼: 'password1' })
    await submit()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/checkout'))
    await vi.waitFor(() => expect(text()).toContain('一共 2 包'))
    expect(server.count('POST /cart/items')).toBe(1)
  })

  it('註冊完也一樣', async () => {
    put([1, 2])
    const router = await visit('/register?redirect=/checkout')
    await fill({ 名字: '阿明', 電子郵件: 'a@example.com', 密碼: 'password1' })
    await submit()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/checkout'))
    expect(mine.get(10)).toBe(2)
  })

  it('移除後可以放回去', async () => {
    put([1, 2])
    await visit('/cart')
    await press('移除 肯亞 涅里 1｜淺焙，半磅')
    expect(text()).toContain('購物車是空的')
    await press('放回去')
    expect(text()).toContain('一共 2 包')
  })

  it('下架的：說明買不到，不亂寫價格，移除後才能結帳', async () => {
    put([1, 2], [2, 1])
    server.routes['GET /products/2'] = () => fail(404, 'NOT_FOUND')
    await visit('/cart')
    expect(text()).toContain('這支豆子暫停販售，請先移除。')
    expect(text()).not.toMatch(/null|NaN|[^\d,]0 元/)
    expect(button('登入後結帳').disabled).toBe(true)
    await press('移除 肯亞 涅里 2｜淺焙，半磅')
    expect(button('登入後結帳').getAttribute('href')).toContain('/login')
  })

  it('空的時候不說「換一台裝置登入也看得到」，也不去問訂單', async () => {
    await visit('/cart')
    expect(text()).toContain('購物車是空的')
    expect(text()).not.toContain('換一台裝置')
    expect(server.calls.some((c) => c.key.includes('/orders'))).toBe(false)
  })

  it('別的分頁改了訪客購物車：跟著變', async () => {
    put([1, 2])
    await visit('/cart')
    put([1, 5])
    window.dispatchEvent(new StorageEvent('storage', { key: 'doupu.cart' }))
    await settle()
    expect(text()).toContain('一共 5 包')
  })

  it('會員在購物車頁登入過期：帶去登入，不說購物車是空的', async () => {
    mine.set(10, 2)
    const router = await visit('/cart', { token: 'T1' })
    server.routes['GET /cart'] = () => fail(401, 'UNAUTHORIZED')
    window.dispatchEvent(new Event('focus'))
    await settle()
    expect(router.currentRoute.value).toMatchObject({ name: 'login', query: { redirect: '/cart' } })
  })

  it('合併後登出、再以訪客加入：不會說上一批豆子不見了', async () => {
    put([1, 2])
    const router = await visit('/cart')
    await press('登入後結帳')
    await fill({ 電子郵件: 'a@example.com', 密碼: 'password1' })
    await submit()
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/checkout'))
    await settle()
    await press('登出')
    await useCartStore().add(20, 1, 2)
    await router.push('/cart')
    await settle()
    expect(text()).toContain('一共 1 包')
    expect(document.body.textContent).not.toContain('已經不在購物車裡')
  })

  it('登出後購物車是空的，看不到會員的東西', async () => {
    mine.set(30, 2)
    const router = await visit('/cart', { token: 'T1' })
    expect(text()).toContain('涅里 3')
    await press('登出')
    await router.push('/cart')
    await settle()
    expect(text()).toContain('購物車是空的')
    expect(text()).not.toContain('涅里 3')
    expect(bag()).toEqual([])
  })
})
