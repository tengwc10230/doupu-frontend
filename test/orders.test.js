import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/stores/auth'
import { describeOrder } from '@/components/account/orderStory'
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
const orderOf = (more = {}) => ({
  id: 5,
  number: '261224ABCDEF',
  status: 'pending_payment',
  paymentStatus: 'unpaid',
  refundDue: 0,
  total: 200,
  recipient: { name: '阿明', phone: '0912345678', address: '台北市某路 1 號' },
  items: [
    {
      productId: 3,
      name: '肯亞 涅里',
      roast: 'light',
      flavor: 'floral_fruity',
      weight: 'half_pound',
      unitPrice: 100,
      quantity: 2,
      subtotal: 200,
    },
  ],
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
  paidAt: null,
  ...more,
})
const pageOf = (...items) => ({
  items,
  pageInfo: { page: 1, pageSize: 12, total: items.length, totalPages: 1 },
})
const LAST = 'GET /orders?page=1&pageSize=1'
let server, sentForms

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  sentForms = []
  HTMLFormElement.prototype.submit = function () {
    sentForms.push({ action: this.action, ...Object.fromEntries(new FormData(this)) })
  }
  server = fakeServer({
    'GET /auth/me': () => json(200, member),
    'GET /cart': () => json(200, cartOf([1, 2, { product: bean }])),
    'GET /products/3': () => json(200, bean),
    [LAST]: () => json(200, pageOf()),
    'POST /orders': () => json(201, orderOf()),
    'GET /orders/5': () => json(200, orderOf()),
    'POST /orders/5/payments': () =>
      json(201, { action: 'https://pay.example/checkout', fields: { MerchantTradeNo: 'X1' } }),
  })
})
afterEach(() => vi.useRealTimers())
const open = (path) => visit(path, { token: 'T1' })

describe('訂單現在的情況', () => {
  const story = (more, check) => describeOrder(orderOf(more), check)

  it('已取消但付過款：說會退款，不說成立，也不能再付', () => {
    const s = story({ status: 'cancelled', paymentStatus: 'paid', refundDue: 200 })
    expect(s.title + s.text).toContain('退')
    expect(s.title + s.text).toContain('200 元')
    expect(s.title + s.text).not.toContain('成立')
    expect(s).toMatchObject({ canPay: false, happy: false })
  })
  it('已付清又重複付款：訂單成立，並說明多付的會退', () => {
    const s = story({ status: 'paid', paymentStatus: 'paid', refundDue: 200 })
    expect(s.happy).toBe(true)
    expect(s.text).toContain('200 元')
  })
  it('正在查：只說在確認，不給付款', () => {
    const s = story({ paymentStatus: 'pending' }, 'asking')
    expect(s.title).toBe('正在確認付款')
    expect(s.canPay).toBe(false)
  })
  it('查完沒收到：先付款，再查一次是次要的，並提醒不要重複付', () => {
    const s = story({ paymentStatus: 'pending' })
    expect(s).toMatchObject({ title: '還沒收到付款', canPay: true, payLabel: '去付款', checkFirst: false })
    expect(s.canCheck).toBe(true)
    expect(s.note).toContain('不要重複付款')
  })
  it('查不到綠界：分不清有沒有付，先再查一次', () => {
    const s = story({ paymentStatus: 'pending' }, 'unknown')
    expect(s).toMatchObject({ canPay: true, canCheck: true, checkFirst: true })
    expect(s.title).not.toContain('還沒')
    expect(s.text).toContain('不要重複付款')
  })
  it('過了付款期限就不能付', () => {
    const expiresAt = new Date(Date.now() - 1000).toISOString()
    for (const check of ['', 'asking', 'unknown'])
      expect(story({ expiresAt, paymentStatus: 'pending' }, check).canPay).toBe(false)
  })
})

describe('結帳頁', () => {
  const good = { 收件人: '阿明', 手機: '0912-345-678', 地址: '台北市某路 1 號' }
  const placed = () => server.calls.filter((c) => c.key === 'POST /orders')

  it('手機格式不對先擋下來', async () => {
    await open('/checkout')
    await fill({ ...good, 手機: '12345' })
    await submit()
    expect(errorOf('手機')).toContain('09')
    expect(placed()).toHaveLength(0)
  })

  it('連按只送一次；成功後帶去付款', async () => {
    const answer = deferred()
    server.routes['POST /orders'] = () => answer.promise
    await open('/checkout')
    await fill(good)
    await submit()
    await submit()
    expect(placed()).toHaveLength(1)
    expect(placed()[0].body).toEqual({
      recipient: { name: '阿明', phone: '0912345678', address: '台北市某路 1 號' },
      expectedTotal: 200,
      expectedItems: [{ variantId: 10, quantity: 2, price: 100 }],
    })
    answer.resolve(json(201, orderOf()))
    await settle()
    expect(sentForms).toEqual([{ action: 'https://pay.example/checkout', MerchantTradeNo: 'X1' }])
  })

  it('斷線後再送，用同一個防重複鍵；重新進來才換', async () => {
    const keys = () =>
      fetch.mock.calls
        .filter(([, i]) => i.headers['Idempotency-Key'])
        .map(([, i]) => i.headers['Idempotency-Key'])
    server.routes['POST /orders'] = () => {
      throw new TypeError('斷線')
    }
    await open('/checkout')
    await fill(good)
    await submit()
    expect(alerts()).toContain('不會重複下單')
    await submit()
    expect(keys()[0]).toMatch(/^[0-9a-f-]{36}$/)
    expect(keys()[1]).toBe(keys()[0])
    await open('/checkout')
    await fill(good)
    await submit()
    expect(keys()[2]).not.toBe(keys()[0])
  })

  it('總額變了：換成新的總額，請客人確認後再送', async () => {
    server.routes['POST /orders'] = () => fail(409, 'TOTAL_CHANGED', { currentTotal: 240 })
    await open('/checkout')
    await fill(good)
    server.routes['GET /cart'] = () => json(200, cartOf([1, 2, { product: bean, price: 120, subtotal: 240 }]))
    await submit()
    expect(alerts()).toContain('200 元')
    expect(alerts()).toContain('240 元')
    server.routes['POST /orders'] = () => json(201, orderOf({ total: 240 }))
    await submit()
    expect(placed().at(-1).body.expectedTotal).toBe(240)
  })

  it('總額沒變但豆子換了：說明差在哪裡，確認後才送', async () => {
    const other = { ...bean, id: 4, name: '尼耶利' }
    server.routes['POST /orders'] = () => fail(409, 'CART_CHANGED', { currentTotal: 200 })
    await open('/checkout')
    await fill(good)
    server.routes['GET /cart'] = () => json(200, cartOf([2, 2, { product: other }]))
    await submit()
    expect(alerts()).toContain('肯亞 涅里｜淺焙，半磅」已經不在購物車裡')
    expect(alerts()).toContain('多了「肯亞 尼耶利｜淺焙，半磅」2 包')
    expect(alerts()).not.toContain('總計從')
  })

  it('品項被刪了：說出是哪一支不見，不說價格變了', async () => {
    const other = { ...bean, id: 4, name: '尼耶利' }
    server.routes['GET /cart'] = () =>
      json(200, cartOf([1, 2, { product: bean }], [2, 1, { product: other }]))
    server.routes['POST /orders'] = () => fail(409, 'TOTAL_CHANGED', { currentTotal: 200 })
    await open('/checkout')
    await fill(good)
    server.routes['GET /cart'] = () => json(200, cartOf([1, 2, { product: bean }]))
    await submit()
    expect(alerts()).toContain('肯亞 尼耶利｜淺焙，半磅」已經不在購物車裡')
    expect(alerts()).not.toContain('價格')
    expect(alerts()).toContain('總計從 300 元變成 200 元')
  })

  it('切回結帳頁時內容變了：先說明，填過的留著', async () => {
    await open('/checkout')
    await fill(good)
    server.routes['GET /cart'] = () => json(200, cartOf([1, 3, { product: bean }]))
    window.dispatchEvent(new Event('focus'))
    await settle()
    expect(alerts()).toContain('肯亞 涅里｜淺焙，半磅」從 2 包變成 3 包')
    expect(field('地址').value).toBe(good.地址)
  })

  it('送出和重讀同時發生：購物車先被清空，斷線後仍能原樣重送', async () => {
    const answer = deferred()
    server.routes['POST /orders'] = () => answer.promise
    await open('/checkout')
    await fill(good)
    server.routes['GET /cart'] = () => json(200, cartOf())
    window.dispatchEvent(new Event('focus'))
    await submit()
    answer.reject(new TypeError('斷線'))
    await settle()
    server.routes['POST /orders'] = () => json(200, orderOf())
    await submit()
    expect(placed().map((c) => c.body.expectedTotal)).toEqual([200, 200])
  })

  it('送出前一刻內容才被改掉：仍說得出差在哪裡', async () => {
    await open('/checkout')
    await fill(good)
    server.routes['POST /orders'] = () => fail(409, 'TOTAL_CHANGED', { currentTotal: 300 })
    server.routes['GET /cart'] = () => json(200, cartOf([1, 3, { product: bean }]))
    window.dispatchEvent(new Event('focus'))
    await submit()
    expect(alerts()).toContain('從 2 包變成 3 包')
  })

  it('斷線後切換分頁：購物車其實清空了，表單還在，可以改地址重送', async () => {
    server.routes['POST /orders'] = () => {
      throw new TypeError('斷線')
    }
    await open('/checkout')
    await fill(good)
    await submit()
    server.routes['GET /cart'] = () => json(200, cartOf())
    window.dispatchEvent(new Event('focus'))
    await settle()
    server.routes['POST /orders'] = () => json(200, orderOf())
    await fill({ 地址: '台北市新路 2 號' })
    await submit()
    expect(placed().at(-1).body.recipient.address).toBe('台北市新路 2 號')
    expect(sentForms).toHaveLength(1)
  })

  it('上一張其實已成立又改了資料：說明不會再改、給訂單連結，之後換新的鍵', async () => {
    const keys = () =>
      fetch.mock.calls
        .filter(([, i]) => i.headers['Idempotency-Key'])
        .map(([, i]) => i.headers['Idempotency-Key'])
    server.routes['POST /orders'] = () => fail(409, 'ORDER_ALREADY_PLACED')
    await open('/checkout')
    await fill(good)
    await submit()
    expect(alerts()).toContain('先前就送出了')
    expect(button('看我的訂單').getAttribute('href')).toBe('/orders')
    await submit()
    expect(keys()[1]).not.toBe(keys()[0])
    server.routes['GET /cart'] = () => json(200, cartOf())
    await submit()
    expect(text()).toContain('先前就送出了')
    expect(button('看我的訂單')).toBeTruthy()
  })

  describe('填到一半的收件資料', () => {
    const relogin = async (user) => {
      server.routes['POST /auth/login'] = () => json(200, { token: `T${user.id}9`, user })
      server.routes['GET /auth/me'] = () => json(200, user)
      await fill({ 電子郵件: 'a@example.com', 密碼: 'password1' })
      await submit()
    }
    const expire = async () => {
      server.routes['POST /orders'] = () => fail(401, 'UNAUTHORIZED')
      const router = await open('/checkout')
      await fill(good)
      await submit()
      expect(router.currentRoute.value.path).toBe('/login')
      return router
    }

    it('送出時登入過期：重新登入回來還在；成立後清掉', async () => {
      await expire()
      await relogin(member)
      expect(field('地址').value).toBe(good.地址)
      expect(field('手機').value).toBe(good.手機)
      server.routes['POST /orders'] = () => json(201, orderOf())
      await submit()
      expect(sessionStorage.getItem('doupu.checkout')).toBeNull()
    })

    it('換另一位會員登入：看不到，也不留著', async () => {
      await expire()
      await relogin({ ...member, id: 2, name: '小華' })
      expect(field('地址').value).toBe('')
      expect(field('收件人').value).toBe('小華')
      expect(sessionStorage.getItem('doupu.checkout')).toBeNull()
    })

    it('登出就清掉', async () => {
      await open('/checkout')
      await fill(good)
      expect(sessionStorage.getItem('doupu.checkout')).toContain(good.地址)
      useAuthStore().logout()
      await settle()
      expect(sessionStorage.getItem('doupu.checkout')).toBeNull()
    })
  })

  it('庫存不夠：說是哪一支，要回購物車改', async () => {
    server.routes['POST /orders'] = () => fail(409, 'INSUFFICIENT_STOCK', { variantId: 10, available: 1 })
    await open('/checkout')
    await fill(good)
    server.routes['GET /cart'] = () =>
      json(200, cartOf([1, 2, { product: bean, stock: 1, available: false }]))
    await submit()
    expect(alerts()).toContain('肯亞 涅里')
    expect(button('回購物車修改').getAttribute('href')).toBe('/cart')
  })

  it.each(['POST /orders', 'POST /orders/5/payments'])(
    '%s 還沒回來就去逛別頁：不拉去綠界，說訂單在哪裡付款',
    async (slow) => {
      const answer = deferred()
      const reply = server.routes[slow]
      server.routes[slow] = () => answer.promise
      const router = await open('/checkout')
      await fill(good)
      await submit()
      await router.push('/nope')
      await settle()
      answer.resolve(reply())
      await settle()
      expect(sentForms).toEqual([])
      expect(router.currentRoute.value.path).toBe('/nope')
      expect(document.body.textContent).toContain('訂單 261224ABCDEF 已建立，還沒付款')
      expect(document.querySelector('a[href="/orders/5"]')).toBeTruthy()
    },
  )

  it('訂單建立了但付款沒開始：到訂單頁，可以再付', async () => {
    server.routes['POST /orders/5/payments'] = () => fail(500, 'INTERNAL_ERROR')
    const router = await open('/checkout')
    await fill(good)
    await submit()
    expect(router.currentRoute.value.path).toBe('/orders/5')
    expect(button('去付款')).toBeTruthy()
  })
})

describe('付款結果頁', () => {
  beforeEach(() => (server.routes['GET /orders/5'] = () => json(200, orderOf({ paymentStatus: 'pending' }))))
  const paid = () => orderOf({ status: 'paid', paymentStatus: 'paid', paidAt: new Date().toISOString() })

  it('進來先查一次，付好了就說訂單成立', async () => {
    server.routes['POST /orders/5/payments/refresh'] = () => json(200, paid())
    await open('/orders/5/result')
    expect(text()).toContain('訂單成立')
  })

  it('確認中：每隔 10 秒以上再查，幾次後改由客人自己按', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const REFRESH = 'POST /orders/5/payments/refresh'
    server.routes[REFRESH] = () => json(200, orderOf({ paymentStatus: 'pending' }))
    await open('/orders/5/result')
    expect(server.count(REFRESH)).toBe(1)
    await vi.advanceTimersByTimeAsync(9_000)
    expect(server.count(REFRESH)).toBe(1)
    await vi.advanceTimersByTimeAsync(200_000)
    const stopped = server.count(REFRESH)
    expect(stopped).toBeGreaterThan(2)
    expect(stopped).toBeLessThan(8)
    server.routes[REFRESH] = () => json(200, paid())
    await press('再查一次')
    await vi.advanceTimersByTimeAsync(12_000)
    expect(text()).toContain('訂單成立')
  })

  it('離開頁面就不再查', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const REFRESH = 'POST /orders/5/payments/refresh'
    server.routes[REFRESH] = () => json(200, orderOf({ paymentStatus: 'pending' }))
    const router = await open('/orders/5/result')
    await router.push('/cart')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(server.count(REFRESH)).toBe(1)
  })

  it('綠界查不到：不說還沒付款，仍看得到訂單', async () => {
    server.routes['POST /orders/5/payments/refresh'] = () => fail(502, 'PAYMENT_PROVIDER_UNAVAILABLE')
    await open('/orders/5/result')
    expect(text()).toContain('還不知道有沒有付成')
    expect(text()).toContain('261224ABCDEF')
    expect(text()).not.toContain('訂單成立')
  })

  it('超過期限才付款、訂單已取消：仍會查，查到就說要退款', async () => {
    const late = { status: 'cancelled', paymentStatus: 'pending' }
    server.routes['GET /orders/5'] = () => json(200, orderOf(late))
    server.routes['POST /orders/5/payments/refresh'] = () =>
      json(200, orderOf({ ...late, paymentStatus: 'paid', refundDue: 200 }))
    await open('/orders/5/result')
    expect(text()).toContain('200 元 會退給你')
  })
})

describe('我的訂單', () => {
  it('列表看得到編號、內容、金額、狀態', async () => {
    server.routes['GET /orders?page=1&pageSize=12'] = () => json(200, pageOf(orderOf()))
    await open('/orders')
    for (const s of ['261224ABCDEF', '肯亞 涅里', '200 元', '待付款']) expect(text()).toContain(s)
  })

  describe('去過綠界的待付款訂單', () => {
    const REFRESH = 'POST /orders/5/payments/refresh'
    const pending = () => json(200, orderOf({ paymentStatus: 'pending' }))
    const stamp = () => document.querySelector('.stamp').textContent
    beforeEach(() => {
      server.routes['GET /orders/5'] = pending
      server.routes[REFRESH] = pending
    })

    it('進來自動查一次：查的時候不能付，查完主要動作是去付款', async () => {
      const answer = deferred()
      server.routes[REFRESH] = () => answer.promise
      await open('/orders/5')
      expect(text()).toContain('正在確認付款')
      expect(stamp()).not.toBe('待付')
      expect(() => button('去付款')).toThrow()
      answer.resolve(pending())
      await settle()
      expect(text()).toContain('還沒收到付款')
      expect(text()).not.toContain('正在確認付款')
      expect(stamp()).toBe('待付')
      expect(button('去付款').className).toContain('ink')
      expect(button('再查一次').className).toContain('line')
      expect(server.count(REFRESH)).toBe(1)
    })

    it('查到已付：直接換成訂單成立', async () => {
      server.routes[REFRESH] = () => json(200, orderOf({ status: 'paid', paymentStatus: 'paid' }))
      await open('/orders/5')
      expect(text()).toContain('訂單成立')
      expect(stamp()).toBe('付訖')
    })

    it('查詢失敗：先再查一次，付款是次要；太快再按會等滿間隔才真的查', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      server.routes[REFRESH] = () => fail(502, 'PAYMENT_PROVIDER_UNAVAILABLE')
      await open('/orders/5')
      expect(button('再查一次').className).toContain('ink')
      expect(button('去付款').className).toContain('line')
      expect(stamp()).not.toBe('待付')
      server.routes[REFRESH] = pending
      await press('再查一次')
      expect(text()).toContain('正在確認付款')
      expect(server.count(REFRESH)).toBe(1)
      await vi.advanceTimersByTimeAsync(12_000)
      expect(server.count(REFRESH)).toBe(2)
      expect(text()).toContain('還沒收到付款')
    })

    it('付款開太多次：說明原因，收起付款按鈕，留下再查一次', async () => {
      server.routes['POST /orders/5/payments'] = () => fail(409, 'PAYMENT_LIMIT')
      await open('/orders/5')
      await press('去付款')
      expect(alerts()).toContain('訊息:PAYMENT_LIMIT')
      expect(() => button('去付款')).toThrow()
      expect(button('再查一次').className).toContain('ink')
    })
  })

  it('還沒去過綠界的訂單：不用查，直接去付款', async () => {
    await open('/orders/5')
    expect(text()).toContain('還沒付款')
    expect(button('去付款')).toBeTruthy()
    expect(() => button('再查一次')).toThrow()
  })

  it('別人的訂單：找不到', async () => {
    server.routes['GET /orders/5'] = () => fail(404, 'NOT_FOUND')
    await open('/orders/5')
    expect(text()).toContain('找不到這張訂單')
  })

  it('按付款時才發現已經不能付：說明並換成最新狀態', async () => {
    await open('/orders/5')
    server.routes['POST /orders/5/payments'] = () => fail(409, 'ORDER_NOT_PAYABLE')
    server.routes['GET /orders/5'] = () => json(200, orderOf({ status: 'cancelled' }))
    await press('去付款')
    expect(alerts()).toContain('訊息:ORDER_NOT_PAYABLE')
    expect(text()).toContain('已取消')
    expect(() => button('去付款')).toThrow()
  })
})

describe('後台訂單', () => {
  beforeEach(() => (server.routes['GET /auth/me'] = () => json(200, { ...member, role: 'admin' })))
  const LIST = 'GET /admin/orders?'

  it('依狀態和需退款篩選，標出要退的金額', async () => {
    server.routes[`${LIST}page=1&pageSize=12`] = () => json(200, pageOf(orderOf()))
    server.routes[`${LIST}status=paid&page=1&pageSize=12`] = () => json(200, pageOf())
    server.routes[`${LIST}refundDue=true&page=1&pageSize=12`] = () =>
      json(200, pageOf(orderOf({ status: 'cancelled', paymentStatus: 'paid', refundDue: 200 })))
    const router = await open('/admin/orders')
    await fill({ 狀態: 'paid' })
    await settle()
    expect(router.currentRoute.value.query.status).toBe('paid')
    expect(text()).toContain('沒有符合的訂單')
    await fill({ 狀態: '' })
    await settle()
    field('只看需退款').click()
    await settle()
    expect(text()).toContain('需退款 200 元')
  })

  it('網址帶了不存在的狀態：當成全部', async () => {
    server.routes[`${LIST}page=1&pageSize=12`] = () => json(200, pageOf(orderOf()))
    await open('/admin/orders?status=bogus&refundDue=maybe')
    expect(text()).toContain('全部 1 張')
    expect(field('狀態').value).toBe('')
  })

  it('已付款 → 出貨：先確認再送，畫面換成新狀態', async () => {
    server.routes['GET /admin/orders/5'] = () => json(200, orderOf({ status: 'paid', paymentStatus: 'paid' }))
    server.routes['PATCH /admin/orders/5'] = ({ body }) =>
      json(200, orderOf({ status: body.status, paymentStatus: 'paid' }))
    await open('/admin/orders/5')
    await press('標記為已出貨')
    await press('已出貨', document.querySelector('dialog'))
    expect(server.calls.at(-1).body).toEqual({ status: 'shipped' })
    expect(button('標記為已完成')).toBeTruthy()
  })

  it('狀態已經被別人改過：說明並讀最新的', async () => {
    server.routes['GET /admin/orders/5'] = () => json(200, orderOf())
    server.routes['PATCH /admin/orders/5'] = () => fail(409, 'INVALID_TRANSITION')
    await open('/admin/orders/5')
    server.routes['GET /admin/orders/5'] = () => json(200, orderOf({ status: 'paid', paymentStatus: 'paid' }))
    await press('取消這張訂單')
    await press('取消訂單', document.querySelector('dialog'))
    expect(alerts()).toContain('訊息:INVALID_TRANSITION')
    expect(button('標記為已出貨')).toBeTruthy()
  })

  it('取消了又沒收到錢：不用紅字說還沒收到', async () => {
    server.routes['GET /admin/orders/5'] = () => json(200, orderOf({ status: 'cancelled' }))
    await open('/admin/orders/5')
    expect(text()).toContain('付款 沒有收到付款')
  })

  it('已付款的訂單：說明為什麼這裡不能取消', async () => {
    server.routes['GET /admin/orders/5'] = () => json(200, orderOf({ status: 'paid', paymentStatus: 'paid' }))
    await open('/admin/orders/5')
    expect(text()).toContain('付款後這裡不能取消')
  })

  it('退款處理好後標記，標記就消失', async () => {
    const due = { status: 'cancelled', paymentStatus: 'paid' }
    server.routes['GET /admin/orders/5'] = () => json(200, orderOf({ ...due, refundDue: 200 }))
    server.routes['POST /admin/orders/5/refund'] = () => json(200, orderOf(due))
    await open('/admin/orders/5')
    expect(text()).toContain('需退款 200 元')
    await press('標記已退款')
    await press('已經退好了', document.querySelector('dialog'))
    expect(text()).not.toContain('需退款')
  })
})
