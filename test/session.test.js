import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import { createAppRouter } from '@/router'
import { useSession } from '@/composables/useSession'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { usePendingStore } from '@/stores/pending'
import { useToastStore } from '@/stores/toast'
import { safePath } from '@/lib/safePath'
import { cartOf, fail, fakeServer, json, member } from './helpers'

let router, session, server
const bean = { variantId: 11, quantity: 2, label: '衣索比亞 耶加雪菲｜淺焙，半磅' }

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
    'POST /cart/items': ({ body }) => json(200, cartOf([1, body.quantity])),
  })
})

describe('未登入時記住要加的豆子', () => {
  it('去登入，登入後加入並回到原頁', async () => {
    await start('/beans/3?w=half')
    expect(await session.addToCart(bean)).toBe(false)
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('login'))
    expect(router.currentRoute.value.query.redirect).toBe('/beans/3?w=half')
    expect(server.count('POST /cart/items')).toBe(0)

    await session.login({})
    expect(server.calls.find((c) => c.key === 'POST /cart/items').body).toEqual({
      variantId: 11,
      quantity: 2,
    })
    expect(useCartStore().count).toBe(2)
    expect(router.currentRoute.value.fullPath).toBe('/beans/3?w=half')
    expect(usePendingStore().item).toBeNull()
  })

  it('登入頁重新整理後還記得', async () => {
    await start('/beans/3')
    await session.addToCart(bean)
    await start('/login?redirect=/beans/3')
    expect(usePendingStore().item).toMatchObject(bean)
  })

  it('後按的蓋掉先按的，超過 30 分鐘就忘記', async () => {
    await start('/')
    const pending = usePendingStore()
    pending.remember(bean)
    pending.remember({ ...bean, variantId: 12 })
    expect(pending.item.variantId).toBe(12)
    vi.useFakeTimers({ now: Date.now() + 31 * 60_000 })
    expect(pending.take()).toBeNull()
  })

  it('加入失敗仍回到原頁並說明，之後不會再偷偷加', async () => {
    server.routes['POST /cart/items'] = () => fail(409, 'INSUFFICIENT_STOCK', { available: 0 })
    await start('/beans/3')
    await session.addToCart(bean)
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('login'))
    await session.login({})
    expect(router.currentRoute.value.path).toBe('/beans/3')
    expect(useToastStore().list.at(-1)).toMatchObject({ tone: 'error' })
    expect(usePendingStore().item).toBeNull()
  })

  it('送出時才發現登入過期，也會記住並帶去登入', async () => {
    localStorage.setItem('doupu.token', 'T1')
    await start('/beans/3')
    await useAuthStore().restore()
    server.routes['POST /cart/items'] = () => fail(401, 'UNAUTHORIZED')
    await session.addToCart(bean)
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('login'))
    expect(usePendingStore().item).toMatchObject(bean)
  })

  it('登出會忘記', async () => {
    await start('/beans/3')
    usePendingStore().remember(bean)
    await session.logout()
    expect(usePendingStore().item).toBeNull()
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
    localStorage.setItem('doupu.token', 'T1')
    await start('/login?redirect=/cart')
    expect(router.currentRoute.value.path).toBe('/cart')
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
