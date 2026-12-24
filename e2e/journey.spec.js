import {
  test,
  expect,
  call,
  newEmail,
  PASSWORD,
  RECIPIENT,
  fillRecipient,
  payAtEcpay,
  noSideScroll,
} from './kit'

test('第一次來的客人：挑豆子、註冊、改購物車、付款、看到訂單', async ({ page }) => {
  test.setTimeout(150_000)
  await page.goto('/')
  await page.getByRole('navigation', { name: '主選單' }).getByRole('link', { name: '找豆子' }).click()
  await page.getByPlaceholder(/./).first().fill('喜拉朵')
  await page.keyboard.press('Enter')
  await page
    .getByRole('main')
    .getByRole('link', { name: /喜拉朵/ })
    .first()
    .click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('喜拉朵')
  await page.locator('[data-buy] button[type=submit]').click()

  // 沒登入也能加入、看購物車；結帳才登入，改註冊，購物車要跟著帳號
  await expect(page.getByRole('link', { name: '購物車，1 包' })).toBeVisible()
  await page.getByRole('link', { name: '購物車，1 包' }).click()
  await page.getByRole('link', { name: '登入後結帳' }).click()
  await expect(page).toHaveURL(/\/login/)
  await page.getByRole('main').getByRole('link', { name: '註冊新帳號' }).click()
  const email = newEmail()
  await page.getByLabel('名字').fill('自動測試')
  await page.getByLabel('電子郵件').fill(email)
  await page.getByLabel('密碼', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: '註冊', exact: true }).click()
  await expect(page).toHaveURL(/\/checkout/)
  await expect(page.getByRole('link', { name: '購物車，1 包' })).toBeVisible()

  await page.getByRole('link', { name: '購物車，1 包' }).click()
  await expect(page.getByRole('heading', { level: 1, name: '購物車' })).toBeVisible() // 結帳頁也有品項，要等換頁
  const token = await page.evaluate(() => localStorage.getItem('doupu.token'))
  const saved = async () => (await call('GET', '/cart', { token })).body.items.map((i) => i.quantity)
  await page.getByRole('main').getByRole('button', { name: '增加一包' }).click()
  await page.getByRole('main').getByRole('button', { name: '增加一包' }).click()
  await expect.poll(saved, '畫面加的數量要存到後端').toEqual([3])
  await page.getByRole('main').getByRole('button', { name: '減少一包' }).click()
  await expect.poll(saved).toEqual([2])
  await page.reload()
  await expect(page.getByRole('heading', { name: '一共 2 包' })).toBeVisible()
  await noSideScroll(page)

  await page.getByRole('link', { name: '填收件資料' }).click()
  await fillRecipient(page, { ...RECIPIENT, phone: '123' })
  await page.getByRole('button', { name: '送出訂單，去付款' }).click()
  await expect(page.getByLabel('手機')).toHaveAttribute('aria-invalid', 'true')
  await page.getByLabel('手機').fill(RECIPIENT.phone)
  await noSideScroll(page)
  await page.getByRole('button', { name: '送出訂單，去付款' }).click()
  await payAtEcpay(page)

  await expect(page.getByRole('heading', { name: /付款完成.*訂單成立/ })).toBeVisible({ timeout: 40_000 })
  await noSideScroll(page)
  await page.getByRole('link', { name: '看訂單明細' }).click()
  await expect(page).toHaveURL(/\/orders\/\d+$/) // 換頁時帳號選單會收起來，所以要等換完
  await expect(page.getByRole('main')).toContainText('喜拉朵')
  await expect(page.getByRole('main')).toContainText(RECIPIENT.address)
  await expect(page.getByRole('link', { name: '購物車，0 包' })).toBeVisible()

  await page.getByLabel('我的帳號').click()
  await page.getByRole('button', { name: '登出' }).click()
  await expect(page.getByRole('link', { name: '依口味找豆子' })).toBeVisible()
  await page.goto('/orders')
  await expect(page).toHaveURL(/\/login/)
})
