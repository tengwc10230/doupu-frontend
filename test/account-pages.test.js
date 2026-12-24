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

  it('等待時已經離開：登入照樣成功，但不把人拉走', async () => {
    const answer = deferred()
    server.routes['POST /auth/login'] = () => answer.promise
    const router = await visit('/login?redirect=/cart')
    await fill(good)
    await submit()
    await router.push('/nope')
    answer.resolve(json(200, { token: 'T1', user: member }))
    await settle()
    expect(router.currentRoute.value.path).toBe('/nope')
    expect(localStorage.getItem('doupu.token')).toBe('T1')
  })

  it('說出購物車裡的豆子會留著，換到註冊頁也不會忘記原頁', async () => {
    const saved = { variantId: 10, productId: 3, quantity: 2, weight: 'half_pound', product: bean }
    localStorage.setItem('doupu.guest', JSON.stringify([saved]))
    const router = await visit('/login?redirect=/checkout')
    expect(text()).toContain('購物車裡的 2 包')
    await press('註冊新帳號')
    expect(router.currentRoute.value.fullPath).toBe('/register?redirect=/checkout')
    expect(text()).toContain('購物車裡的 2 包')
  })

  it('購物車是空的就不提', async () => {
    await visit('/login')
    expect(text()).not.toContain('購物車裡的')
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

  it('密碼太長：說明上限，不靜靜截短', async () => {
    await visit('/register')
    await fill({ ...good, 密碼: 'x'.repeat(130) })
    expect(field('密碼').hasAttribute('maxlength')).toBe(false)
    await submit()
    expect(errorOf('密碼')).toContain('最多 128 個字，現在有 130 個')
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

  it('切回這個分頁：換成別處改過的數量，正在輸入的不蓋掉', async () => {
    await visit('/cart', { token: 'T1' })
    server.routes['GET /cart'] = () => json(200, cartOf(line(1, 4)))
    server.routes['PATCH /cart/items/1'] = ({ body }) => json(200, cartOf(line(1, body.quantity)))
    window.dispatchEvent(new Event('focus'))
    await settle()
    expect(quantity()).toBe('4')
    const input = document.querySelector('#main input')
    input.value = '7'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    server.routes['GET /cart'] = () => json(200, cartOf(line(1, 5)))
    document.dispatchEvent(new Event('visibilitychange'))
    await settle()
    expect(quantity()).toBe('7')
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await settle()
    expect(server.calls.at(-1)).toMatchObject({ key: 'PATCH /cart/items/1', body: { quantity: 7 } })
    expect(quantity()).toBe('7')
  })

  it('別的分頁這時才存好：收到通知就重讀；自己存好也會通知別人', async () => {
    await visit('/cart', { token: 'T1' })
    server.routes['GET /cart'] = () => json(200, cartOf(line(1, 4)))
    window.dispatchEvent(new StorageEvent('storage', { key: 'doupu.cart' }))
    await settle()
    expect(quantity()).toBe('4')
    server.routes['PATCH /cart/items/1'] = ({ body }) => json(200, cartOf(line(1, body.quantity)))
    await press('增加一包')
    expect(quantity()).toBe('5')
    expect(localStorage.getItem('doupu.cart')).toBeTruthy()
  })

  it('切回來時有豆子不見了：說是哪一支', async () => {
    const other = { ...bean, id: 4, name: '尼耶利' }
    server.routes['GET /cart'] = () => json(200, cartOf(line(1, 2), line(2, 1, { product: other })))
    await visit('/cart', { token: 'T1' })
    server.routes['GET /cart'] = () => json(200, cartOf(line(1, 2)))
    window.dispatchEvent(new Event('focus'))
    await settle()
    expect(document.body.textContent).toContain('肯亞 尼耶利｜淺焙，半磅」已經不在購物車裡')
  })

  it('切回來時價格變了：說從多少變成多少', async () => {
    await visit('/cart', { token: 'T1' })
    server.routes['GET /cart'] = () => json(200, cartOf(line(1, 2, { price: 120, subtotal: 240 })))
    window.dispatchEvent(new Event('focus'))
    await settle()
    expect(document.body.textContent).toContain('價格從 100 元變成 120 元')
  })

  it('連點兩下移除：只移除一樣，不會誤刪補上來的下一樣', async () => {
    const other = { ...bean, id: 4, name: '尼耶利' }
    server.routes['GET /cart'] = () => json(200, cartOf(line(1, 2), line(2, 1, { product: other })))
    server.routes['DELETE /cart/items/1'] = () => json(200, cartOf(line(2, 1, { product: other })))
    server.routes['DELETE /cart/items/2'] = () => json(200, cartOf())
    await visit('/cart', { token: 'T1' })
    await press('移除 肯亞 涅里｜淺焙，半磅')
    await press('移除 肯亞 尼耶利｜淺焙，半磅')
    expect(server.count('DELETE /cart/items/2')).toBe(0)
    await new Promise((r) => setTimeout(r, 650))
    await press('移除 肯亞 尼耶利｜淺焙，半磅')
    expect(server.count('DELETE /cart/items/2')).toBe(1)
  })

  it('剛移除一樣就去按別處的移除：馬上算數', async () => {
    const other = line(2, 1, { product: { ...bean, id: 4, name: '尼耶利' } })
    server.routes['GET /cart'] = () => json(200, cartOf(line(1, 2), other))
    server.routes['DELETE /cart/items/1'] = () => json(200, cartOf(other))
    server.routes['DELETE /cart/items/2'] = () => json(200, cartOf())
    await visit('/cart', { token: 'T1' })
    const click = async (name, clientY) => {
      button(name).dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 300, clientY }))
      await settle()
    }
    await click('移除 肯亞 涅里｜淺焙，半磅', 100)
    await click('移除 肯亞 尼耶利｜淺焙，半磅', 260)
    expect(server.count('DELETE /cart/items/2')).toBe(1)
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

  it('那一項已經不在（剛下單或別處移除）：說清楚去了哪裡，不說找不到', async () => {
    await visit('/cart', { token: 'T1' })
    server.routes['PATCH /cart/items/1'] = () => fail(404, 'NOT_FOUND')
    server.routes['GET /cart'] = () => json(200, cartOf())
    server.routes['GET /orders?page=1&pageSize=5'] = () => json(200, { items: [] })
    await press('增加一包')
    expect(document.body.textContent).toContain('已經不在購物車裡了。可能是店家刪除了')
    expect(document.body.textContent).not.toContain('訊息:NOT_FOUND')
  })

  it('重新整理才發現豆子被刪、價格變了：也要說；自己移除的不說', async () => {
    const other = { ...bean, id: 4, name: '尼耶利' }
    server.routes['GET /cart'] = () => json(200, cartOf(line(1, 2), line(2, 1, { product: other })))
    await visit('/cart', { token: 'T1' })
    server.routes['GET /cart'] = () => json(200, cartOf(line(1, 2, { price: 999 })))
    await visit('/cart', { token: 'T1' })
    expect(document.body.textContent).toContain('尼耶利｜淺焙，半磅」已經不在購物車裡')
    expect(document.body.textContent).toContain('價格從 100 元變成 999 元')
    server.routes['DELETE /cart/items/1'] = () => json(200, cartOf())
    server.routes['GET /orders?page=1&pageSize=5'] = () => json(200, { items: [] })
    await visit('/cart', { token: 'T1' })
    await press('移除 肯亞 涅里｜淺焙，半磅')
    expect(document.body.textContent).toContain('已移除')
    expect(document.body.textContent).not.toContain('已經不在購物車裡')
  })

  it('空的購物車：有還沒付款的訂單就指路', async () => {
    server.routes['GET /cart'] = () => json(200, cartOf())
    server.routes['GET /orders?page=1&pageSize=5'] = () =>
      json(200, {
        items: [
          { id: 8, number: 'B8', status: 'cancelled', expiresAt: '2026-12-24T03:00:00Z' },
          { id: 9, number: 'B9', status: 'pending_payment', expiresAt: '2026-12-24T04:00:00Z' },
        ],
      })
    await visit('/cart', { token: 'T1' })
    expect(button('去看訂單 B9').getAttribute('href')).toBe('/orders/9')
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
