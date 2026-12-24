import { beforeEach, describe, expect, it } from 'vitest'
import { blankProduct, checkProduct } from '@/components/admin/productForm'
import { useAuthStore } from '@/stores/auth'
import { cartOf, deferred, fail, fakeServer, json, member } from './helpers'
import { alerts, button, errorOf, field, fill, press, settle, submit, text, visit } from './page'

const admin = { ...member, role: 'admin' }
const product = (more = {}) => ({
  id: 7,
  country: '肯亞',
  name: '涅里',
  roast: 'light',
  flavor: 'floral_fruity',
  process: 'washed',
  notes: ['黑醋栗', '番茄'],
  description: '亮。',
  active: true,
  createdAt: '2026-12-01T00:00:00Z',
  minPrice: 450,
  variants: [
    { id: 1, weight: 'half_pound', price: 450, stock: 8 },
    { id: 2, weight: 'one_pound', price: 850, stock: 0 },
  ],
  ...more,
})
const pageOf = (...items) => ({
  items,
  pageInfo: { page: 1, pageSize: 12, total: items.length, totalPages: 1 },
})
const LIST = 'GET /admin/products?page=1&pageSize=12'
let server

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  server = fakeServer({
    'GET /auth/me': () => json(200, admin),
    'GET /cart': () => json(200, cartOf()),
    [LIST]: () => json(200, pageOf(product())),
    'GET /admin/products/7': () => json(200, product()),
  })
})
const open = (path) => visit(path, { token: 'T1' })
const choose = async (label) => {
  field(label).click()
  await settle()
}

describe('商品列表', () => {
  it('看得到價格、庫存、上架狀態', async () => {
    await open('/admin/products')
    for (const s of ['肯亞 涅里｜淺焙', '450 元', '庫存 8', '已售完', '上架中']) expect(text()).toContain(s)
  })

  it('下架成功才改畫面；失敗維持原狀並說明', async () => {
    await open('/admin/products')
    server.routes['PUT /admin/products/7/active'] = () => fail(500, 'INTERNAL_ERROR')
    await press('下架')
    expect(text()).toContain('上架中')
    expect(document.body.textContent).toContain('訊息:INTERNAL_ERROR')
    server.routes['PUT /admin/products/7/active'] = ({ body }) => json(200, product(body))
    await press('下架')
    expect(text()).toContain('已下架')
  })

  it('下架的回應掉了：說不確定，並重讀列表顯示現在的狀態', async () => {
    await open('/admin/products')
    server.routes['PUT /admin/products/7/active'] = () => Promise.reject(new TypeError('Failed to fetch'))
    server.routes[LIST] = () => json(200, pageOf(product({ active: false })))
    await press('下架')
    expect(document.body.textContent).toContain('不確定有沒有完成')
    expect(text()).toContain('已下架')
  })

  it('刪除前先問，取消就不刪', async () => {
    await open('/admin/products')
    server.routes['DELETE /admin/products/7'] = () => json(204)
    await press('刪除')
    await press('取消', document.querySelector('dialog'))
    expect(server.count('DELETE /admin/products/7')).toBe(0)
    await press('刪除')
    server.routes[LIST] = () => json(200, pageOf())
    await press('永久刪除', document.querySelector('dialog'))
    expect(server.count('DELETE /admin/products/7')).toBe(1)
    expect(text()).not.toContain('涅里｜')
  })

  it('確認視窗開著時離開這一頁：視窗收起來，不會在別頁按到刪除', async () => {
    const router = await open('/admin/products')
    await press('刪除')
    const dialog = document.querySelector('dialog[aria-labelledby=confirm-title]')
    expect(dialog.open).toBe(true)
    await router.push('/nope')
    await settle()
    expect(dialog.open).toBe(false)
    expect(server.count('DELETE /admin/products/7')).toBe(0)
  })

  it('搜尋和狀態寫在網址裡', async () => {
    server.routes['GET /admin/products?q=%E8%82%AF%E4%BA%9E&active=false&page=1&pageSize=12'] = () =>
      json(200, pageOf())
    await open('/admin/products?q=肯亞&active=false')
    expect(field('搜尋').value).toBe('肯亞')
    expect(text()).toContain('沒有符合的豆子')
  })
})

describe('新增商品', () => {
  const words = { 產地: '盧安達', 豆名: '測試 基伍湖', 風味描述: '紅茶、 柑橘,', 介紹: '清楚。' }
  const numbers = { 半磅價格: '420', 半磅庫存: '10', '1 磅價格': '800', '1 磅庫存': '0' }

  it('缺的欄位都指出來，不送出', async () => {
    await open('/admin/products/new')
    await submit()
    for (const label of ['產地', '豆名', '風味描述', '介紹', '半磅價格', '1 磅庫存'])
      expect(errorOf(label), label).not.toBe('')
    expect(document.activeElement).toBe(field('產地'))
  })

  it('選欄位，校樣立刻跟著變', async () => {
    await open('/admin/products/new')
    await fill(words)
    await choose('深焙')
    await choose('日曬')
    const proof = document.querySelector('figure').textContent
    for (const s of ['盧安達 測試 基伍湖', '深焙', '日曬', '紅茶、柑橘']) expect(proof).toContain(s)
  })

  it('連按只建立一支，成功後回列表', async () => {
    const answer = deferred()
    server.routes['POST /admin/products'] = () => answer.promise
    const router = await open('/admin/products/new')
    await fill({ ...words, ...numbers })
    await submit()
    await submit()
    const sent = server.calls.filter((c) => c.key === 'POST /admin/products')
    expect(sent).toHaveLength(1)
    expect(sent[0].body).toEqual({
      country: '盧安達',
      name: '測試 基伍湖',
      roast: 'light',
      flavor: 'floral_fruity',
      process: 'washed',
      notes: ['紅茶', '柑橘'],
      description: '清楚。',
      active: true,
      variants: [
        { weight: 'half_pound', price: 420, stock: 10 },
        { weight: 'one_pound', price: 800, stock: 0 },
      ],
    })
    answer.resolve(json(201, product()))
    await settle()
    expect(router.currentRoute.value.path).toBe('/admin/products')
  })

  it('1 磅沒有比半磅貴：先問，回去改就不送出', async () => {
    server.routes['POST /admin/products'] = () => json(201, product())
    await open('/admin/products/new')
    await fill({ ...words, ...numbers, '1 磅價格': '80' })
    await submit()
    const dialog = () => document.querySelector('dialog')
    expect(dialog().textContent).toContain('半磅 420 元，1 磅 80 元')
    await press('回去改', dialog())
    expect(server.count('POST /admin/products')).toBe(0)
    await submit()
    await press('沒錯，照存', dialog())
    expect(server.count('POST /admin/products')).toBe(1)
  })

  it('後端指出的欄位標在對的格子', async () => {
    server.routes['POST /admin/products'] = () =>
      fail(400, 'VALIDATION_ERROR', {
        fields: { 'notes.1': '最多 12 個字', 'variants.1.price': '不能大於 100000' },
      })
    await open('/admin/products/new')
    await fill({ ...words, ...numbers })
    await submit()
    expect(errorOf('風味描述')).toBe('最多 12 個字')
    expect(errorOf('1 磅價格')).toBe('不能大於 100000')
  })
})

describe('編輯商品', () => {
  it('庫存上限和後端一致：一百萬可以，再多就擋', () => {
    const v = { ...blankProduct(), stock_half_pound: 1000000, stock_one_pound: 1000001 }
    expect(checkProduct(v).stock_half_pound).toBeUndefined()
    expect(checkProduct(v).stock_one_pound).toContain('1000000')
  })

  it('編輯期間賣掉了：更新庫存並說明，其他改過的字留著，再存就成功', async () => {
    const router = await open('/admin/products/7/edit')
    await fill({ 介紹: '改過的介紹', 半磅庫存: '20' })
    server.routes['PUT /admin/products/7'] = () => fail(409, 'STOCK_CHANGED')
    server.routes['GET /admin/products/7'] = () => {
      const fresh = product()
      fresh.variants[0].stock = 6
      return json(200, fresh)
    }
    await submit()
    expect(field('介紹').value).toBe('改過的介紹')
    expect(field('半磅庫存').value).toBe('6')
    expect(errorOf('半磅庫存')).toContain('8')
    expect(alerts()).toContain('庫存')

    server.routes['PUT /admin/products/7'] = () => json(200, product())
    await fill({ 半磅庫存: '18' })
    await submit()
    expect(server.calls.filter((c) => c.key === 'PUT /admin/products/7').at(-1).body.variants[0]).toEqual({
      weight: 'half_pound',
      price: 450,
      stock: 18,
      previousStock: 6,
    })
    expect(router.currentRoute.value.path).toBe('/admin/products')
  })

  it('存檔時登入過期：直接帶去登入，回來時改的內容還在', async () => {
    const router = await open('/admin/products/7/edit')
    await fill({ 介紹: '改過的介紹' })
    server.routes['PUT /admin/products/7'] = () => fail(401, 'UNAUTHORIZED')
    await submit()
    expect(router.currentRoute.value).toMatchObject({
      name: 'login',
      query: { redirect: '/admin/products/7/edit' },
    })
    expect(document.querySelector('dialog')?.open ?? false).toBe(false)
    expect(text()).not.toContain('只有店主能看')
    await open('/admin/products/7/edit')
    expect(field('介紹').value).toBe('改過的介紹')
    expect(alerts()).toContain('還沒存')
  })

  it('編輯到一半在別的分頁登出：說內容有收著，登入回來還在', async () => {
    await open('/admin/products/7/edit')
    useAuthStore().followOtherTabs()
    await fill({ 介紹: '改過的介紹' })
    localStorage.removeItem('doupu.token')
    window.dispatchEvent(new StorageEvent('storage', { key: 'doupu.token' }))
    await settle()
    expect(document.body.textContent).toContain('改到一半的內容先收著')
    await open('/admin/products/7/edit')
    expect(field('介紹').value).toBe('改過的介紹')
    expect(alerts()).toContain('還沒存')
  })

  it('風味太長：錯誤訊息只引用開頭，不整串照抄', () => {
    const { notes } = checkProduct({ ...blankProduct(), notes: 'W'.repeat(10000) })
    expect(notes).toContain('最多 12 個字')
    expect(notes.length).toBeLessThan(50)
  })

  it('改了沒存就離開會先問', async () => {
    const router = await open('/admin/products/7/edit')
    await fill({ 介紹: '改過' })
    router.push('/admin/products')
    await settle()
    expect(router.currentRoute.value.path).toBe('/admin/products/7/edit')
    await press('不存，離開', document.querySelector('dialog'))
    expect(router.currentRoute.value.path).toBe('/admin/products')
  })

  it('商品不存在', async () => {
    server.routes['GET /admin/products/7'] = () => fail(404, 'NOT_FOUND')
    await open('/admin/products/7/edit')
    expect(text()).toContain('找不到這支豆子')
    expect(button('回商品列表')).toBeTruthy()
  })
})
