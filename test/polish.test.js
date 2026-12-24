import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { brewTips } from '@/lib/brew'
import { skyOf } from '@/press/sky'
import { cartOf, fakeServer, json, member } from './helpers'
import { button, settle, text, visit } from './page'

/* 兩個沒有前文的人看完網站的建議：少重複、拉開主次、把有用的資訊拉出來。 */

const bean = (id, more = {}) => ({
  id,
  country: '哥倫比亞',
  name: '薇拉',
  roast: 'medium',
  flavor: 'caramel_sweet',
  process: 'washed',
  notes: ['焦糖', '紅蘋果'],
  description: '建議 92 度、1:16，兩分鐘左右沖完。',
  minPrice: 360,
  variants: [
    { id: id * 10, weight: 'half_pound', price: 360, stock: 9 },
    { id: id * 10 + 1, weight: 'one_pound', price: 660, stock: 9 },
  ],
  ...more,
})
let server
const stock = (...items) => {
  server.routes['GET /products?pageSize=48&page=1'] = () => json(200, { items, pageInfo: { totalPages: 1 } })
  server.routes['GET /products?sort=newest&page=1&pageSize=12'] = () =>
    json(200, { items, pageInfo: { page: 1, pageSize: 12, total: items.length, totalPages: 1 } })
  for (const b of items) server.routes[`GET /products/${b.id}`] = () => json(200, b)
}
beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {} }))
  server = fakeServer({
    'GET /auth/me': () => json(200, member),
    'GET /cart': () => json(200, cartOf([1, 1, { product: bean(1) }])),
    'POST /cart/items': () => json(200, cartOf([1, 1, { product: bean(1) }])),
    'GET /orders?page=1&pageSize=1': () => json(200, { items: [] }),
  })
  stock(bean(1), bean(2, { roast: 'dark' }))
})
afterEach(() => vi.unstubAllGlobals())

describe('沖煮建議：只從介紹裡找，沒寫的不編', () => {
  const tips = (d) => Object.fromEntries(brewTips(d).map((t) => [t.label, t.value]))
  it.each([
    [
      '建議 92 度、1:16，磨得比砂糖粗一點，兩分鐘左右沖完。',
      { 水溫: '92 度', 粉水比: '1:16', 時間: '兩分鐘左右' },
    ],
    ['水溫 90 到 91 度就好', { 水溫: '90 到 91 度' }],
    ['第一次沖用 15 克粉、240 克水、92 度', { 水溫: '92 度', 粉水比: '15 克粉、240 克水' }],
    [
      '做冰滴或冷萃特別好：60 克粉配 700 克冷水，冰箱放 12 小時，倒出來不必加糖。',
      { 粉水比: '60 克粉、700 克冷水', 時間: '12 小時', 沖法: '冰滴、冷萃' },
    ],
    [
      '養到第十天草莓才真正跑出來。做冰手沖特別好，粉量加到 1:12',
      { 粉水比: '1:12', 養豆: '第十天', 沖法: '冰手沖' },
    ],
    [
      '家裡有義式機或摩卡壺的，直接拿這支。開封後兩週內喝完最好',
      { 沖法: '義式機、摩卡壺', 賞味: '開封後兩週內' },
    ],
    ['法式濾壓四分鐘，加不加奶都好。', { 時間: '四分鐘', 沖法: '法式濾壓' }],
    ['手沖、美式咖啡機都能喝，水溫差個幾度也不會翻臉。', { 沖法: '手沖、美式咖啡機' }],
    ['不適合手沖。像冰過的紅蘋果，差個 3 度也沒關係。', {}],
    ['', {}],
  ])('%s', (description, expected) => expect(tips(description)).toEqual(expected))
})

describe('商品頁', () => {
  it('介紹旁邊列沖煮建議，不再重複圖版說明裡已有的產地和烘焙', async () => {
    await visit('/beans/1')
    const table = document.querySelector('.facts').textContent
    expect(table).toContain('92 度')
    expect(table).not.toContain('哥倫比亞')
    expect(text().match(/原豆|整顆咖啡豆/g)).toHaveLength(1)
  })
  it('介紹沒寫沖法就沒有這張表', async () => {
    stock(bean(1, { description: '像咬一口蘋果。' }))
    await visit('/beans/1')
    expect(document.querySelector('.facts')).toBeNull()
  })
  it('說買 1 磅比兩包半磅省多少；其中一種賣完或沒比較便宜就不說', async () => {
    await visit('/beans/1')
    expect(text()).toContain('1 磅比兩包半磅省 60 元')
    const [half, one] = bean(1).variants
    stock(bean(1, { variants: [half, { ...one, stock: 0 }] }))
    await visit('/beans/1')
    expect(text()).not.toContain('省')
    stock(bean(1, { variants: [half, { ...one, price: 720 }] }))
    await visit('/beans/1')
    expect(text()).not.toContain('省')
  })
})

describe('豆卡', () => {
  it('同名的豆子，標題就分得出烘焙度', async () => {
    await visit('/beans')
    const titles = [...document.querySelectorAll('article h3')].map((h) => h.textContent.replace(/\s/g, ''))
    expect(titles).toEqual(['哥倫比亞薇拉｜中焙', '哥倫比亞薇拉｜深焙'])
    await visit('/')
    expect(document.querySelector('#new h3').textContent).toContain('薇拉｜中焙')
  })
})

describe('首頁檢索表', () => {
  it('格子裡已經全部列出時，不再寫「全部 1 支」；放不下才寫', async () => {
    await visit('/')
    expect(document.querySelectorAll('#find .more')).toHaveLength(0)
    stock(bean(1), bean(3), bean(4))
    await visit('/')
    expect(document.querySelector('#find .more').textContent).toContain('3 支')
  })
  it('預覽先放不在最新上架裡的豆子，不和下一區重複', async () => {
    const { firstPick } = await import('@/lib/beans')
    const list = [1, 2, 3, 4, 5, 6, 7, 8].map((id) => bean(id))
    list[6].variants = list[6].variants.map((v) => ({ ...v, stock: 0 }))
    expect(firstPick(list, list.slice(0, 6)).id).toBe(8)
    expect(firstPick(list.slice(0, 3), list.slice(0, 3)).id).toBe(1)
    expect(firstPick([], [])).toBeNull()
  })
  it('預覽先選重量，再按一顆主要按鈕', async () => {
    await visit('/', { token: 'T' })
    const card = document.querySelector('#find article')
    card.querySelectorAll('input[type=radio]')[1].click()
    await settle()
    const buy = button('加入購物車', card)
    expect(card.querySelectorAll('button')).toHaveLength(1)
    buy.click()
    await settle()
    expect(server.calls.find((c) => c.key === 'POST /cart/items').body).toEqual({
      variantId: 11,
      quantity: 1,
    })
  })
})

it('購物車和結帳寫明免運費，也在按鈕旁說不會真的收款', async () => {
  await visit('/cart', { token: 'T' })
  expect(text()).toContain('免運費')
  expect(document.querySelector('aside').textContent).toContain('不會真的收款')
  await visit('/checkout', { token: 'T' })
  expect(document.querySelector('aside').textContent).toContain('免運費')
})

it('圖還沒畫好時先露出那支豆子的天色，三種烘焙度各不同', () => {
  const skies = ['light', 'medium', 'dark'].map((roast) => skyOf({ roast }))
  expect(new Set(skies).size).toBe(3)
  expect(skies.every((s) => s.startsWith('linear-gradient('))).toBe(true)
  expect(skyOf({})).toBe(skies[0])
})
