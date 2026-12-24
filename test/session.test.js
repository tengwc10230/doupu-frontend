import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import { createAppRouter } from '@/router'
import { useSession } from '@/composables/useSession'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { useToastStore } from '@/stores/toast'
import { safePath } from '@/lib/safePath'
import { cartOf, deferred, fail, fakeServer, json, member } from './helpers'
import { settle, text, visit } from './page'

let router, session, server
const product = {
  id: 3,
  country: '衣索比亞',
  name: '耶加雪菲',
  roast: 'light',
  flavor: 'floral_fruity',
  process: 'washed',
  variants: [{ id: 11, weight: 'half_pound', price: 450, stock: 9 }],
}
const bean = { variantId: 11, productId: 3, quantity: 2, label: '衣索比亞 耶加雪菲｜淺焙，半磅' }

async function start(path) {
  const pinia = createPinia()
  setActivePinia(pinia)
  router = createAppRouter(createMemoryHistory())
  const app = createApp({ render: () => null, setup: () => void (session = useSession()) })
  app.use(pinia).use(router)
  await router.push(path)
  app.mount(document.createElement('div'))
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', () => {})
  localStorage.clear()
  sessionStorage.clear()
  vi.useRealTimers()
  server = fakeServer({
    'POST /auth/login': () => json(200, { token: 'T1', user: member }),
    'GET /auth/me': () => json(200, member),
    'GET /cart': () => json(200, cartOf()),
    'GET /products/3': () => json(200, product),
    'POST /cart/items': ({ body }) => json(200, cartOf([1, body.quantity])),
  })
})

describe('加入購物車，不用先登入', () => {
  const guestBag = () => JSON.parse(localStorage.getItem('doupu.guest') ?? '[]')

  it('留在原頁，提示和會員一樣', async () => {
    await start('/beans/3?w=half')
    expect(await session.addToCart(bean)).toBe(true)
    expect(router.currentRoute.value.fullPath).toBe('/beans/3?w=half')
    expect(useCartStore().count).toBe(2)
    expect(useToastStore().list.at(-1)).toMatchObject({
      message: '已加入購物車',
      detail: bean.label,
      action: { label: '看購物車', to: '/cart' },
    })
    expect(server.count('POST /cart/items')).toBe(0)
  })

  it('登入後合併，回到原頁', async () => {
    await start('/beans/3')
    await session.addToCart(bean)
    await router.push('/login?redirect=/beans/3')
    await session.login({})
    expect(server.calls.find((c) => c.key === 'POST /cart/items').body).toEqual({
      variantId: 11,
      quantity: 2,
    })
    expect(useCartStore().count).toBe(2)
    expect(router.currentRoute.value.path).toBe('/beans/3')
    expect(guestBag()).toEqual([])
  })

  it('合併失敗仍回到原頁並說明，之後不會再偷偷加', async () => {
    server.routes['POST /cart/items'] = () => fail(409, 'INSUFFICIENT_STOCK', { available: 0 })
    await start('/beans/3')
    await session.addToCart(bean)
    await router.push('/login?redirect=/beans/3')
    await session.login({})
    expect(router.currentRoute.value.path).toBe('/beans/3')
    expect(useToastStore().list.at(-1)).toMatchObject({ tone: 'error' })
    expect(guestBag()).toEqual([])
  })

  it('庫存不夠：說原因和已經有幾包', async () => {
    await start('/beans/3')
    await session.addToCart(bean)
    expect(await session.addToCart({ ...bean, quantity: 9 })).toBe(false)
    expect(useToastStore().list.at(-1).message).toContain('購物車裡已經有 2 包')
  })

  it('斷線：沒有加入，可以再試一次', async () => {
    server.routes['GET /products/3'] = () => Promise.reject(new TypeError())
    await start('/beans/3')
    expect(await session.addToCart(bean)).toBe(false)
    expect(useToastStore().list.at(-1)).toMatchObject({ tone: 'error', action: { label: '再試一次' } })
    expect(guestBag()).toEqual([])
  })

  it('送出時才發現登入過期：記住那一包並帶去登入，登入後加入', async () => {
    localStorage.setItem('doupu.token', 'T1')
    await start('/beans/3')
    await useAuthStore().restore()
    server.routes['POST /cart/items'] = () => fail(401, 'UNAUTHORIZED')
    expect(await session.addToCart(bean)).toBe(false)
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('login'))
    expect(router.currentRoute.value.query.redirect).toBe('/beans/3')
    expect(guestBag()).toMatchObject([{ variantId: 11, quantity: 2 }])
    expect(useToastStore().list.some((t) => t.message === '已加入購物車')).toBe(false)
    server.routes['POST /cart/items'] = ({ body }) => json(200, cartOf([1, body.quantity]))
    await session.login({})
    expect(useCartStore().count).toBe(2)
    expect(router.currentRoute.value.path).toBe('/beans/3')
  })

  it('登出會清空，沒合併完的也不留給下一位', async () => {
    server.routes['POST /cart/items'] = () => fail(429, 'TOO_MANY')
    await start('/login')
    await session.addToCart(bean)
    await session.login({})
    expect(guestBag()).toHaveLength(1)
    await session.logout()
    expect(useCartStore().count).toBe(0)
    expect(guestBag()).toEqual([])
  })

  it('合併到一半登出：沒加成功的也不放回去', async () => {
    const answer = deferred()
    server.routes['POST /cart/items'] = () => answer.promise
    await start('/login')
    await session.addToCart(bean)
    const entering = session.login({})
    await vi.waitFor(() => expect(server.count('POST /cart/items')).toBe(1))
    await session.logout()
    answer.resolve(fail(429, 'TOO_MANY'))
    await entering
    expect(guestBag()).toEqual([])
    expect(useCartStore().count).toBe(0)
  })
})

describe('加入購物車的回應掉了', () => {
  const drop = () => Promise.reject(new TypeError('Failed to fetch'))
  const add = async () => {
    localStorage.setItem('doupu.token', 'T1')
    await start('/beans/3')
    await useAuthStore().restore()
    await vi.waitFor(() => expect(useCartStore().status).toBe('ready'))
  }
  const inCart = (n) => () => json(200, cartOf([1, n, { variantId: 11 }]))

  it('後端其實放進去了：照實說已放進，不請人重試', async () => {
    await add()
    server.routes['POST /cart/items'] = drop
    server.routes['GET /cart'] = inCart(2)
    expect(await session.addToCart(bean)).toBe(true)
    expect(useToastStore().list.at(-1)).toMatchObject({ tone: 'success' })
  })

  it('確定沒放進去：才給再試一次', async () => {
    await add()
    server.routes['POST /cart/items'] = drop
    expect(await session.addToCart(bean)).toBe(false)
    expect(useToastStore().list.at(-1).action.label).toBe('再試一次')
  })

  it('連購物車也讀不到：說不確定，帶去看購物車', async () => {
    await add()
    server.routes['POST /cart/items'] = drop
    server.routes['GET /cart'] = drop
    expect(await session.addToCart(bean)).toBe(false)
    const last = useToastStore().list.at(-1)
    expect(last.message).toContain('不確定')
    expect(last.action).toMatchObject({ to: '/cart' })
  })
})

describe('進入限制', () => {
  it('訪客進會員頁：帶去登入並記得原路徑', async () => {
    await start('/orders/5?a=1')
    expect(router.currentRoute.value).toMatchObject({ name: 'login', query: { redirect: '/orders/5?a=1' } })
  })

  it('重新整理會員頁：等恢復登入後才判斷', async () => {
    localStorage.setItem('doupu.token', 'T1')
    await start('/orders')
    expect(router.currentRoute.value.path).toBe('/orders')
  })

  it('已登入就不停在登入頁', async () => {
    const router = await visit('/login?redirect=/orders/9', { token: 'T1' })
    expect(router.currentRoute.value.path).toBe('/orders/9')
  })

  it('確認身分很慢時說明正在確認，不留空白；確認完是訪客就帶去登入', async () => {
    const answer = deferred()
    server.routes['GET /auth/me'] = () => answer.promise
    const router = await visit('/orders', { token: 'T1' })
    expect(text()).toContain('正在確認登入狀態')
    answer.resolve(fail(401, 'UNAUTHORIZED'))
    await settle()
    expect(router.currentRoute.value).toMatchObject({ name: 'login', query: { redirect: '/orders' } })
  })

  it('頁面程式還在下載時登入失效：換完頁帶去登入，不會一直轉', async () => {
    const page = deferred()
    const router = await visit('/nope', {
      token: 'T1',
      prepare: (r) => r.addRoute({ path: '/slow', component: () => page.promise, meta: { member: true } }),
    })
    const moving = router.push('/slow')
    await settle()
    server.routes['GET /cart'] = () => fail(401, 'UNAUTHORIZED')
    window.dispatchEvent(new Event('focus'))
    await settle()
    page.resolve({ render: () => null })
    await moving
    await settle()
    expect(router.currentRoute.value).toMatchObject({ name: 'login', query: { redirect: '/slow' } })
  })

  it('身分比登入頁先準備好：換完頁一樣帶走，不停在表單', async () => {
    const page = deferred()
    const router = await visit('/nope', {
      prepare: (r) => {
        useAuthStore().followOtherTabs()
        r.addRoute({ path: '/slow', component: () => page.promise, meta: { guest: true } })
      },
    })
    const moving = router.push('/slow?redirect=/orders/9')
    await settle()
    localStorage.setItem('doupu.token', 'T1')
    window.dispatchEvent(new StorageEvent('storage', { key: 'doupu.token' }))
    await settle()
    expect(useAuthStore().status).toBe('member')
    page.resolve({ render: () => null })
    await moving
    await settle()
    expect(router.currentRoute.value.path).toBe('/orders/9')
  })

  it('停在登入頁時別的分頁登入了：合併訪客購物車並離開', async () => {
    const { variants, ...info } = product
    localStorage.setItem(
      'doupu.guest',
      JSON.stringify([
        { variantId: 11, productId: 3, quantity: 2, weight: variants[0].weight, product: info },
      ]),
    )
    const router = await visit('/login?redirect=/nope', {
      prepare: () => useAuthStore().followOtherTabs(),
    })
    localStorage.setItem('doupu.token', 'T1')
    window.dispatchEvent(new StorageEvent('storage', { key: 'doupu.token' }))
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/nope'))
    expect(server.count('POST /cart/items')).toBe(1)
  })

  it('管理員登入後預設到後台', async () => {
    server.routes['POST /auth/login'] = () => json(200, { token: 'T1', user: { ...member, role: 'admin' } })
    await start('/login')
    await session.login({})
    expect(router.currentRoute.value.path).toBe('/admin/products')
  })

  it('只回站內路徑', () => {
    expect(
      ['/cart', '//evil.tw', '/\\evil.tw', 'https://evil.tw', '/login?x=1', undefined, ['/a']].map(safePath),
    ).toEqual(['/cart', null, null, null, null, null, null])
  })
})

it('手機上的提示放在頁首下面，頁面中間的標題區不算頁首', async () => {
  vi.stubGlobal('innerWidth', 390)
  HTMLElement.prototype.showPopover = () => {}
  HTMLElement.prototype.hidePopover = () => {}
  vi.spyOn(Element.prototype, 'matches').mockReturnValue(false)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
    const bottom = this.closest('main') ? 1700 : 56
    return { top: 0, left: 0, right: 390, height: 56, bottom }
  })
  try {
    await visit('/')
    useToastStore().show('已登出。')
    await settle()
    expect(document.querySelector('main header')).toBeTruthy()
    expect(document.querySelector('[aria-label="提示訊息"]').style.top).toBe('56px')
  } finally {
    vi.restoreAllMocks()
    delete HTMLElement.prototype.showPopover
    delete HTMLElement.prototype.hidePopover
  }
})
