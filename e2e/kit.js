import { test as base, expect } from '@playwright/test'

export { expect }
export const API = process.env.E2E_API ?? 'https://doupu-backend.vercel.app/api'
export const ADMIN = {
  email: 'admin@doupu.example',
  password: process.env.E2E_ADMIN_PASSWORD ?? 'doupu-admin-2026',
}
export const PASSWORD = 'e2e-only-2026'
export const newEmail = () =>
  `e2e-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@doupu.example`

export async function call(method, path, { token, body, headers } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body && JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

export async function newMember(name = '自動測試') {
  const email = newEmail()
  const { status, body } = await call('POST', '/auth/register', { body: { email, password: PASSWORD, name } })
  if (status !== 201) throw new Error(`註冊失敗 ${status} ${JSON.stringify(body)}`)
  return { email, token: body.token, call: (m, p, o) => call(m, p, { token: body.token, ...o }) }
}

export const signIn = (page, token) =>
  page.addInitScript((t) => localStorage.setItem('doupu.token', t), token)

export const test = base.extend({
  /** 測試中允許出現的錯誤，寫成正規式；其他的 console 錯誤、例外、5xx 都算失敗 */
  allow: [async ({}, use) => use([]), { box: true }],
  problems: [
    async ({ context, allow }, use) => {
      const seen = []
      const note = (text) => allow.some((re) => re.test(text)) || seen.push(text)
      const ours = (page) => !/ecpay/.test(page?.url() ?? '')
      // 掛在 context 上，測試中另開的分頁也算
      context.on('weberror', (e) => ours(e.page()) && note(`例外 ${e.error().message}`))
      context.on(
        'console',
        (m) => m.type() === 'error' && ours(m.page()) && note(`console ${m.text()} ${m.location().url}`),
      )
      context.on(
        'response',
        (r) => r.status() >= 500 && !/ecpay\.com/.test(r.url()) && note(`HTTP ${r.status()} ${r.url()}`),
      )
      await use(seen)
      expect(seen, '測試途中出現沒預期的錯誤').toEqual([])
    },
    { auto: true },
  ],
  /** 每個 worker 固定用一個會員，才不會碰到註冊次數上限。測試前清空購物車；newOrders 只算這個測試裡下的單 */
  member: async ({ page }, use, info) => {
    const email = `e2e-worker-${info.parallelIndex}@doupu.example`
    const credentials = { email, password: PASSWORD }
    let res = await call('POST', '/auth/login', { body: credentials })
    if (res.status !== 200)
      res = await call('POST', '/auth/register', { body: { ...credentials, name: '自動測試' } })
    if (!res.body?.token) throw new Error(`測試會員無法登入 ${res.status} ${JSON.stringify(res.body)}`)
    const { token } = res.body
    const member = { email, token, call: (m, p, o) => call(m, p, { token, ...o }) }
    const total = async () => (await member.call('GET', '/orders')).body.pageInfo.total
    for (const item of (await member.call('GET', '/cart')).body.items)
      await member.call('DELETE', `/cart/items/${item.id}`)
    const before = await total()
    member.newOrders = async () => (await total()) - before
    await signIn(page, token)
    await use(member)
  },
  admin: [
    async ({}, use) => {
      const { status, body } = await call('POST', '/auth/login', { body: ADMIN })
      if (status !== 200) throw new Error(`管理員登入失敗 ${status}`)
      await use({ token: body.token, call: (m, p, o) => call(m, p, { token: body.token, ...o }) })
    },
    { scope: 'worker' },
  ],
})

/** 只在綠界測試環境的網域填卡，其他網域一律停下 */
function onlyStage(page) {
  const { hostname } = new URL(page.url())
  if (!/^(payment|cc)-stage\.ecpay\.com\.tw$/.test(hostname)) throw new Error(`不是綠界測試環境：${hostname}`)
}

/** 在綠界填測試卡並送出驗證碼。otp 填錯就是付款失敗 */
export async function payAtEcpay(page, { otp = '1234' } = {}) {
  await page.waitForURL(/payment-stage\.ecpay/, { timeout: 30_000 })
  onlyStage(page)
  await page.locator('#CCpart1:visible').waitFor({ timeout: 30_000 })
  const card = {
    CCpart1: '4311', CCpart2: '9522', CCpart3: '2222', CCpart4: '2222', creditMM: '12', creditYY: '30', CreditBackThree: '222',
    CCHolderTemp: 'TEST USER', CellPhoneCheck: '0900000000', EmailTemp: 'test@example.com', Address: 'test address',
  } // prettier-ignore
  await page.waitForTimeout(1500) // 綠界的頁面載入後還會重設欄位
  for (const [id, value] of Object.entries(card)) {
    const field = page.locator(`#${id}:visible`)
    if (!(await field.count())) continue
    await field.fill('') // 綠界會記住上次的付款人
    await field.click()
    await field.pressSequentially(value, { delay: 15 })
  }
  // 送出後會先跳提醒，再跳確認，次數不固定
  const confirm = page.locator('#btnConfirm:visible')
  for (let i = 0; i < 5 && /payment-stage/.test(page.url()); i++) {
    if (await confirm.count()) {
      onlyStage(page)
      await confirm.click()
      await page.waitForURL(/cc-stage/, { timeout: 30_000 })
      break
    }
    const popup = page.locator('.simplert--shown button:visible').last()
    if (await popup.count()) await popup.click()
    else await page.locator('#CreditPaySubmit').click()
    await page.waitForTimeout(1500)
  }
  await page.waitForURL(/cc-stage/, { timeout: 30_000 })
  onlyStage(page)
  await expect(page.locator('body')).toContainText('模擬')
  await page.locator('#GetOTPPwd').click()
  await page.waitForTimeout(1500)
  await page.locator('input:visible').first().fill(otp)
  await page.locator('a:visible, button:visible, input[type=submit]:visible, input[type=button]:visible')
    .filter({ hasText: /送出|確認|Submit|OK/i }).first().click() // prettier-ignore
}

export const RECIPIENT = { name: '自動測試', phone: '0900000000', address: '台北市測試區測試路 1 號' }

export async function fillRecipient(page, r = RECIPIENT) {
  await page.getByLabel('收件人').fill(r.name)
  await page.getByLabel('手機').fill(r.phone)
  await page.getByLabel('地址').fill(r.address)
}

/** 庫存被測試買光時在這裡就停下，不然後面會對著空的結帳頁測 */
export async function putInCart(member, variantId = 33, quantity = 1) {
  const { status, body } = await member.call('POST', '/cart/items', { body: { variantId, quantity } })
  expect(status, `加入購物車失敗 ${JSON.stringify(body)}`).toBeLessThan(300)
}

/** 用 API 備好購物車，走結帳頁送出，停在綠界 */
export async function orderTo(page, member, variantId = 33, quantity = 1) {
  await putInCart(member, variantId, quantity)
  await page.goto('/checkout')
  await fillRecipient(page)
  await page.getByRole('button', { name: '送出訂單，去付款' }).click()
  await page.waitForURL(/ecpay/, { timeout: 30_000 })
  const { body } = await member.call('GET', '/orders')
  return body.items[0]
}

export async function noSideScroll(page) {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(extra, `左右溢出 ${page.url()}`).toBeLessThanOrEqual(0)
}
