import { test, expect, call, newMember, signIn, fillRecipient, RECIPIENT } from './kit'

test('只用鍵盤：從商品頁走到送出訂單', async ({ page, member, browserName }) => {
  test.skip(browserName !== 'chromium')
  await page.goto('/beans/17')
  await page.waitForLoadState('networkidle')
  const tabTo = async (test) => {
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab')
      const at = await page.evaluate(() => {
        const e = document.activeElement
        if (e === document.body || e.tagName === 'MAIN' || e.tabIndex < 0) return { text: '' }
        const s = getComputedStyle(
          e.type === 'radio' || e.type === 'checkbox' ? (e.closest('label') ?? e) : e,
        )
        return {
          text: (e.getAttribute('aria-label') ?? e.innerText ?? '') + (e.labels?.[0]?.innerText ?? ''),
          ring: s.outlineStyle !== 'none' || s.boxShadow !== 'none',
        }
      })
      if (test.test(at.text)) return expect(at.ring, `「${at.text}」看不出焦點在這`).toBe(true)
    }
    throw new Error(`用 Tab 走不到 ${test}`)
  }
  await tabTo(/放進購物車/)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('link', { name: '購物車，1 包' })).toBeVisible()
  await page.goto('/cart')
  await expect(page.getByRole('link', { name: '填收件資料' })).toBeVisible()
  await tabTo(/填收件資料/)
  await page.keyboard.press('Enter')
  await tabTo(/收件人/)
  await page.keyboard.type(RECIPIENT.name)
  await page.keyboard.press('Tab')
  await page.keyboard.type(RECIPIENT.phone)
  await page.keyboard.press('Tab')
  await page.keyboard.type(RECIPIENT.address)
  await tabTo(/送出訂單/)
  await page.keyboard.press('Enter')
  await page.waitForURL(/payment-stage\.ecpay/, { timeout: 30_000 })
  expect(await member.newOrders()).toBe(1)
})

test('連按送出：只成立一張訂單', async ({ page, member }) => {
  await member.call('POST', '/cart/items', { body: { variantId: 33, quantity: 1 } })
  await page.goto('/checkout')
  await fillRecipient(page)
  await page.getByRole('button', { name: '送出訂單，去付款' }).evaluate((b) => {
    b.click()
    b.click()
    b.click()
  })
  await page.waitForURL(/ecpay/, { timeout: 30_000 })
  expect(await member.newOrders()).toBe(1)
})

test('結帳途中斷線：說清楚，恢復後重送不會變兩張', async ({ page, context, member, allow }) => {
  allow.push(/ERR_INTERNET_DISCONNECTED|Failed to load/)
  await member.call('POST', '/cart/items', { body: { variantId: 33, quantity: 1 } })
  await page.goto('/checkout')
  await fillRecipient(page)
  await context.setOffline(true)
  await page.getByRole('button', { name: '送出訂單，去付款' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByLabel('地址')).toHaveValue(RECIPIENT.address)
  await page.getByRole('button', { name: '送出訂單，去付款' }).click()
  await page.waitForURL(/ecpay/, { timeout: 30_000 })
  expect(await member.newOrders()).toBe(1)
})

test('結帳途中回應遺失：後端已建單，重送不會變兩張', async ({ page, member, allow }) => {
  allow.push(/ERR_|Failed to load/)
  await member.call('POST', '/cart/items', { body: { variantId: 33, quantity: 1 } })
  await page.goto('/checkout')
  await fillRecipient(page)
  let lost = 0
  await page.route(/\/api\/orders$/, async (route) => {
    if (route.request().method() !== 'POST' || lost++) return route.continue()
    await route.fetch()
    return route.abort('connectionreset')
  })
  await page.getByRole('button', { name: '送出訂單，去付款' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: '送出訂單，去付款' }).click()
  await page.waitForURL(/ecpay/, { timeout: 30_000 })
  expect(await member.newOrders()).toBe(1)
})

test('登入憑證失效：請客人重新登入，登入後回到原本那頁', async ({ page, allow }) => {
  allow.push(/401/)
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('doupu.token', 'not-a-real-token'))
  await page.goto('/orders')
  await expect(page).toHaveURL(/\/login/)
  await expect(page.getByRole('main')).toContainText('過期')
  await page.getByLabel('電子郵件').fill('member@doupu.example')
  await page.getByLabel('密碼', { exact: true }).fill('doupu-member-2026')
  await page.getByRole('button', { name: '登入', exact: true }).click()
  await expect(page).toHaveURL(/\/orders$/)
})

test('名字和地址含 HTML：會員和後台都原樣顯示，不會執行', async ({ page, admin }) => {
  const evil = '<img src=x onerror="window.hacked=1">'
  const member = await newMember(evil)
  await signIn(page, member.token)
  await member.call('POST', '/cart/items', { body: { variantId: 33, quantity: 1 } })
  await page.goto('/checkout')
  await fillRecipient(page, { ...RECIPIENT, name: evil, address: `${evil} 路 1 號` })
  await page.getByRole('button', { name: '送出訂單，去付款' }).click()
  await page.waitForURL(/ecpay/, { timeout: 30_000 })
  const { id } = (await member.call('GET', '/orders')).body.items[0]
  await page.goto(`/orders/${id}`)
  await expect(page.getByRole('main')).toContainText(evil)
  expect(await page.evaluate(() => window.hacked)).toBeUndefined()
  await signIn(page, admin.token)
  await page.goto(`/admin/orders/${id}`)
  await expect(page.getByRole('main')).toContainText(evil)
  expect(await page.evaluate(() => window.hacked)).toBeUndefined()
})

test('管理員：新增、改價、下架、重新上架、刪除，前台都跟著變', async ({ page, admin, allow }) => {
  allow.push(/404/)
  await signIn(page, admin.token)
  const name = `自動測試豆 ${Date.now().toString(36)}`
  await page.goto('/admin/products/new')
  await page.getByLabel('產地').fill('測試國')
  await page.getByLabel('豆名').fill(name)
  await page.getByLabel('風味描述').fill('茉莉、白桃')
  await page.getByLabel('介紹').fill('自動測試用，測完會刪掉。')
  for (const [label, v] of [
    ['半磅價格', '300'],
    ['半磅庫存', '5'],
    ['1 磅價格', '550'],
    ['1 磅庫存', '3'],
  ])
    await page.getByLabel(label).fill(v)
  await page.locator('main form button[type=submit]').click()
  await expect(page).toHaveURL(/\/admin\/products(\?|$)/)
  const id = (await admin.call('GET', `/admin/products?q=${encodeURIComponent(name.split(' ')[1])}`)).body
    .items[0].id
  const front = async () => {
    const r = await call('GET', `/products/${id}`)
    return r.status === 200 ? r.body.variants[0].price : r.status
  }
  try {
    expect(await front()).toBe(300)
    await page.goto(`/admin/products/${id}/edit`)
    await page.getByLabel('半磅價格').fill('333')
    await page.locator('main form button[type=submit]').click()
    await expect.poll(front).toBe(333)
    await page.goto(`/admin/products?q=${encodeURIComponent(name.split(' ')[1])}`)
    await page.getByRole('button', { name: '下架', exact: true }).click()
    await expect.poll(front).toBe(404)
    await page.getByRole('button', { name: '上架', exact: true }).click()
    await expect.poll(front).toBe(333)
    await page.getByRole('button', { name: '刪除' }).click()
    await page.getByRole('dialog').getByRole('button', { name: /刪除/ }).click()
    await expect.poll(front).toBe(404)
  } finally {
    await admin.call('DELETE', `/admin/products/${id}`)
  }
})

test('買的當下漲價：先告訴客人新價格，再按一次才照新價格成立', async ({ page, member, admin, allow }) => {
  allow.push(/409/)
  const bean = {
    country: '測試國', name: `漲價豆 ${Date.now().toString(36)}`, roast: 'light', flavor: 'floral_fruity', process: 'washed',
    notes: ['茉莉'], description: '自動測試用，測完會刪掉。', active: true,
    variants: [{ weight: 'half_pound', price: 300, stock: 5 }, { weight: 'one_pound', price: 550, stock: 5 }],
  } // prettier-ignore
  const created = await admin.call('POST', '/admin/products', { body: bean })
  expect(created.status, JSON.stringify(created.body)).toBe(201)
  const { id, variants } = created.body
  try {
    await member.call('POST', '/cart/items', { body: { variantId: variants[0].id, quantity: 1 } })
    await page.goto('/checkout')
    await fillRecipient(page)
    await expect(page.getByRole('main')).toContainText('300 元')
    const raised = await admin.call('PUT', `/admin/products/${id}`, {
      body: {
        ...bean,
        variants: bean.variants.map((v, i) => ({ ...v, price: i ? 550 : 333, previousStock: 5 })),
      },
    })
    expect(raised.status, JSON.stringify(raised.body)).toBe(200)
    const send = page.getByRole('button', { name: '送出訂單，去付款' })
    await send.click()
    await expect(page.getByRole('main').getByRole('alert')).toContainText('333')
    expect(await member.newOrders()).toBe(0)
    await send.click()
    await page.waitForURL(/ecpay/, { timeout: 30_000 })
    expect((await member.call('GET', '/orders')).body.items[0].total).toBe(333)
  } finally {
    await admin.call('DELETE', `/admin/products/${id}`)
  }
})

test('慢速手機網路：10 秒內看得到並能按購買', async ({ page, context }) => {
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: 200_000,
    uploadThroughput: 94_000,
  })
  const start = Date.now()
  await page.goto('/beans/17', { waitUntil: 'commit' })
  await expect(page.locator('[data-buy] button[type=submit]')).toBeEnabled()
  const ms = Date.now() - start
  test.info().annotations.push({ type: '可購買', description: `${ms} ms` })
  expect(ms).toBeLessThan(10_000)
})
