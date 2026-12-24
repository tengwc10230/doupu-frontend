import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cartOf, fakeServer, json, member } from './helpers'
import { settle, visit } from './page'
import { pageOf } from '@/composables/useBeanFilters'

const bean = (stock) => ({
  id: 1,
  country: '肯亞',
  name: '涅里 水洗處理',
  roast: 'light',
  flavor: 'floral_fruity',
  process: 'washed',
  notes: ['莓果'],
  description: '',
  minPrice: 450,
  variants: [
    { id: 10, weight: 'half_pound', price: 450, stock },
    { id: 11, weight: 'one_pound', price: 850, stock },
  ],
})
let server
const page = (n, totalPages) => ({ page: n, pageSize: 12, total: totalPages * 12, totalPages })

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  server = fakeServer({
    'GET /auth/me': () => json(200, { user: member }),
    'GET /cart': () => json(200, cartOf()),
    'GET /products/1': () => json(200, bean(8)),
    'POST /cart/items': () => json(200, cartOf([1, 1])),
  })
})

describe('商品頁的固定購買列', () => {
  it('寫出目前規格和價格，按了就放進購物車', async () => {
    await visit('/beans/1', { token: 'T' })
    const bar = document.querySelector('[data-bar]')
    expect(bar.textContent).toContain('半磅')
    expect(bar.textContent).toContain('450 元')
    bar.querySelector('button').click()
    await settle()
    expect(server.calls.find((c) => c.key === 'POST /cart/items').body).toEqual({
      variantId: 10,
      quantity: 1,
    })
  })

  it('賣完了就寫售完，不能按', async () => {
    server.routes['GET /products/1'] = () => json(200, bean(0))
    await visit('/beans/1')
    const button = document.querySelector('[data-bar] button')
    expect(button.textContent).toContain('售完')
    expect(button.disabled).toBe(true)
  })

  it('回到看過的商品頁，還沒動手選之前，預選的規格賣完就改選有貨的', async () => {
    const other = { ...bean(8), id: 3 }
    server.routes['GET /products/3'] = () => json(200, other)
    await visit('/beans/3', { token: 'T' })
    server.routes['GET /products/3'] = () =>
      json(200, { ...other, variants: other.variants.map((v) => (v.id === 10 ? { ...v, stock: 0 } : v)) })
    await visit('/beans/3', { token: 'T' })
    const bar = document.querySelector('[data-bar]')
    expect(bar.textContent).toContain('1 磅')
    expect(bar.querySelector('button').disabled).toBe(false)
  })

  it('選好的規格看到一半賣完：停在原規格顯示售完，不自動換成另一種', async () => {
    // 用另一支豆子，免得這裡的售完留在商品快取裡影響別的測試
    const other = { ...bean(8), id: 2 }
    server.routes['GET /products/2'] = () => json(200, other)
    await visit('/beans/2', { token: 'T' })
    const half = { ...other, variants: other.variants.map((v) => (v.id === 10 ? { ...v, stock: 0 } : v)) }
    server.routes['GET /products/2'] = () => json(200, half)
    server.routes['POST /cart/items'] = () =>
      json(409, { error: { code: 'INSUFFICIENT_STOCK', message: '庫存不足', available: 0 } })
    const button = document.querySelector('[data-bar] button')
    button.click()
    await settle()
    const bar = document.querySelector('[data-bar]')
    expect(bar.textContent).toContain('半磅')
    expect(bar.textContent).toContain('450 元')
    expect(button.textContent).toContain('售完')
    expect(button.disabled).toBe(true)
  })
})

it('加購通知的「｜淺焙」和前面的字包在一起，不會斷行', async () => {
  await visit('/beans/1', { token: 'T' })
  document.querySelector('[data-bar] button').click()
  await settle()
  const kept = document.querySelector('[popover] .whitespace-nowrap')
  expect(kept.textContent).toBe('水洗處理｜淺焙')
  expect(document.querySelector('[popover] p + p').textContent).toBe(
    '肯亞 涅里 水洗處理｜淺焙，半磅\u00a01\u00a0包',
  )
})

it('在商品頁時別的分頁改了購物車：頁首的包數跟著變', async () => {
  await visit('/beans/1', { token: 'T' })
  server.routes['GET /cart'] = () => json(200, cartOf([1, 7]))
  window.dispatchEvent(new StorageEvent('storage', { key: 'doupu.cart' }))
  await settle()
  expect(document.querySelector('header').textContent).toContain('7')
})

it('到了購物車，「看購物車」的通知就收起來', async () => {
  const full = () => json(200, cartOf([1, 1, { product: bean(8) }]))
  server.routes['POST /cart/items'] = full
  const router = await visit('/beans/1', { token: 'T' })
  document.querySelector('[data-bar] button').click()
  await settle()
  expect(document.querySelector('[popover]').textContent).toContain('已加入購物車')
  server.routes['GET /cart'] = full
  await router.push('/cart')
  await settle()
  await vi.waitFor(() =>
    expect(document.querySelector('[popover]')?.textContent ?? '').not.toContain('已加入購物車'),
  ) // 收起來有動畫
})

it('字級都用相對單位，客人把瀏覽器字型調大才會跟著變大', () => {
  const files = import.meta.glob('/src/**/*.{vue,css}', { eager: true, query: '?raw', import: 'default' })
  const fixed = Object.entries(files).flatMap(([path, source]) =>
    (source.match(/(?<![-\w])text-\[(?!#)[^\]]*\dpx[^\]]*\]/g) ?? []).map((c) => `${path} ${c}`),
  )
  expect(Object.keys(files).length).toBeGreaterThan(30)
  expect(fixed).toEqual([])
})

it('編號 0 也說找不到，不會一直讀取', async () => {
  server.routes['GET /products/0'] = () => json(404, { error: { code: 'NOT_FOUND', message: '找不到' } })
  await visit('/beans/0')
  expect(document.querySelector('#main').textContent).toContain('這支豆子不在架上')
})

it('網址頁碼大到離譜也看得懂', () => {
  expect(['99999999999999999999', '1e30', '-5', 'abc', '3', undefined].map(pageOf)).toEqual([
    1e6, 1e6, 1, 1, 3, 1,
  ])
})

describe('分頁', () => {
  it.each([
    [1, 3, ['1', '2', '3']],
    [5, 9, ['1', '…', '4', '5', '6', '…', '9']],
  ])('第 %i 頁，共 %i 頁：手機也看得到頭尾', async (n, total, expected) => {
    const { createApp, nextTick } = await import('vue')
    const { createRouter, createMemoryHistory } = await import('vue-router')
    const { default: PageNav } = await import('@/components/ui/PageNav.vue')
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: {} }],
    })
    const el = document.createElement('div')
    createApp(PageNav, { pageInfo: page(n, total) })
      .use(router)
      .mount(el)
    const cells = [...el.querySelectorAll('[data-pages] > *')]
    expect(cells.map((c) => c.textContent)).toEqual(expected)
    expect(cells.some((c) => c.className.includes('hidden'))).toBe(false)
    // 只有目前這頁標成「目前」，上一頁、下一頁不算
    await router.isReady()
    await nextTick()
    const current = [...el.querySelectorAll('[aria-current]')]
    expect(current.map((c) => c.textContent)).toEqual([String(n)])
  })
})
