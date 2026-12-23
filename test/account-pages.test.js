import { beforeEach, describe, expect, it } from 'vitest'
import { cartOf, deferred, fail, fakeServer, json, member } from './helpers'
import { alerts, button, errorOf, field, fill, press, settle, submit, text, visit } from './page'

const bean = {
  id: 3,
  country: '肯亞',
  name: '涅里',
  roast: 'light',
  flavor: 'floral_fruity',
  process: 'washed',
}
const line = (id, quantity, more) => [id, quantity, { product: bean, ...more }]
let server

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  server = fakeServer({
    'POST /auth/login': () => json(200, { token: 'T1', user: member }),
    'POST /auth/register': () => json(201, { token: 'T1', user: member }),
    'GET /auth/me': () => json(200, member),
    'GET /cart': () => json(200, cartOf(line(1, 2))),
    'POST /cart/items': () => json(200, cartOf(line(1, 2))),
  })
})

describe('登入頁', () => {
  const good = { 電子郵件: 'a@example.com', 密碼: 'password1' }

  it('沒填就送出：指出哪一格，不打擾後端', async () => {
    await visit('/login')
    await submit()
    expect(errorOf('電子郵件')).not.toBe('')
    expect(errorOf('密碼')).not.toBe('')
    expect(document.activeElement).toBe(field('電子郵件'))
    expect(server.count('POST /auth/login')).toBe(0)
  })

  it('密碼錯：說明原因，email 留著', async () => {
    server.routes['POST /auth/login'] = () =>
      json(401, { error: { code: 'INVALID_CREDENTIALS', message: 'email 或密碼不正確' } })
    await visit('/login')
    await fill(good)
    await submit()
    expect(alerts()).toContain('電子郵件或密碼不正確')
    expect(field('電子郵件').value).toBe('a@example.com')
  })

  it('連按只送一次', async () => {
    const answer = deferred()
    server.routes['POST /auth/login'] = () => answer.promise
    const router = await visit('/login?redirect=/cart')
    await fill(good)
    await submit()
    await submit()
    expect(server.count('POST /auth/login')).toBe(1)
    answer.resolve(json(200, { token: 'T1', user: member }))
    await settle()
    expect(router.currentRoute.value.path).toBe('/cart')
  })

  it('說出登入後會放進購物車的那一包，換到註冊頁也不會忘記原頁', async () => {
    sessionStorage.setItem(
      'doupu.pending',
      JSON.stringify({ variantId: 1, quantity: 1, label: '肯亞 涅里｜淺焙，半磅', savedAt: Date.now() }),
    )
    const router = await visit('/login?redirect=/beans/3')
    expect(text()).toContain('肯亞 涅里｜淺焙，半磅')
    await press('註冊新帳號')
    expect(router.currentRoute.value.fullPath).toBe('/register?redirect=/beans/3')
    expect(text()).toContain('肯亞 涅里｜淺焙，半磅')
  })
})

describe('註冊頁', () => {
  const good = { 名字: '阿明', 電子郵件: 'a@example.com', 密碼: 'password1' }

  it('密碼太短先擋下來', async () => {
    await visit('/register')
    await fill({ ...good, 密碼: 'short' })
    await submit()
    expect(errorOf('密碼')).toContain('8')
    expect(text().match(/8 個字/g)).toHaveLength(1)
    expect(server.count('POST /auth/register')).toBe(0)
  })

  it('藏書票跟著名字變', async () => {
    await visit('/register')
    await fill({ 名字: '林小滿' })
    expect(document.querySelector('figure').textContent).toContain('林小滿')
  })

  it('email 用過了：標在那一格，說法跟欄位一樣叫電子郵件', async () => {
    server.routes['POST /auth/register'] = () =>
      json(409, { error: { code: 'EMAIL_TAKEN', message: '這個 email 已經註冊過，請直接登入' } })
    await visit('/register')
    await fill(good)
    await submit()
    expect(errorOf('電子郵件')).toBe('這個電子郵件已經註冊過，請直接登入')
  })

  it('註冊太多次：說明原因，填過的留著', async () => {
    server.routes['POST /auth/register'] = () => fail(429, 'TOO_MANY_ATTEMPTS')
    await visit('/register')
    await fill(good)
    await submit()
    expect(alerts()).toContain('訊息:TOO_MANY_ATTEMPTS')
    expect(field('名字').value).toBe('阿明')
  })

  it('成功後送出的只有三個欄位，並回首頁', async () => {
    const router = await visit('/register')
    await fill(good)
    await submit()
    expect(server.calls.find((c) => c.key === 'POST /auth/register').body).toEqual({
      name: '阿明',
      email: 'a@example.com',
      password: 'password1',
    })
    expect(router.currentRoute.value.path).toBe('/')
  })
})

describe('購物車頁', () => {
  const quantity = () => document.querySelector('#main input').value

  it('改數量失敗：畫面還原並說明', async () => {
    await visit('/cart', { token: 'T1' })
    server.routes['PATCH /cart/items/1'] = () => fail(409, 'INSUFFICIENT_STOCK', { available: 2 })
    button('增加一包').click()
    await Promise.resolve()
    await settle()
    expect(quantity()).toBe('2')
    expect(alerts()).toContain('訊息:INSUFFICIENT_STOCK')
    expect(text()).toContain('200 元')
  })

  it('有買不到的品項：說明原因、可以一鍵改成買得到的數量，改完才能結帳', async () => {
    server.routes['GET /cart'] = () => json(200, cartOf(line(1, 5, { stock: 3, available: false })))
    server.routes['PATCH /cart/items/1'] = ({ body }) =>
      json(200, cartOf(line(1, body.quantity, { stock: 3 })))
    await visit('/cart', { token: 'T1' })
    expect(() => button('填收件資料')).not.toThrow()
    expect(button('填收件資料').disabled).toBe(true)
    await press('改成 3 包')
    expect(quantity()).toBe('3')
    expect(button('填收件資料').getAttribute('href')).toBe('/checkout')
  })

  it('移除後可以放回去', async () => {
    await visit('/cart', { token: 'T1' })
    server.routes['DELETE /cart/items/1'] = () => json(200, cartOf())
    await press('移除 肯亞 涅里｜淺焙，半磅')
    expect(text()).toContain('購物車是空的')
    await press('放回去')
    expect(server.calls.at(-1)).toMatchObject({
      key: 'POST /cart/items',
      body: { variantId: 10, quantity: 2 },
    })
    expect(quantity()).toBe('2')
  })

  it('讀不到時可以重試', async () => {
    server.routes['GET /cart'] = () => fail(500, 'INTERNAL_ERROR')
    await visit('/cart', { token: 'T1' })
    expect(alerts()).toContain('訊息:INTERNAL_ERROR')
    server.routes['GET /cart'] = () => json(200, cartOf(line(1, 2)))
    await press('再試一次')
    expect(quantity()).toBe('2')
  })
})
