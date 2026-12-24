import { test, expect, payAtEcpay, orderTo, signIn } from './kit'

const status = async (member, id) => {
  const { body } = await member.call('GET', `/orders/${id}`)
  return `${body.status}/${body.paymentStatus}`
}

test('驗證碼打錯：不算付款，說清楚，可以再付一次成功', async ({ page, member }) => {
  test.setTimeout(170_000)
  const order = await orderTo(page, member)
  await payAtEcpay(page, { otp: '9999' })
  await page.waitForTimeout(6000)
  await page.screenshot({ path: 'test-results/otp-wrong.png' })
  test.info().annotations.push({ type: '打錯後停在', description: page.url() })
  expect(await status(member, order.id)).toMatch(/^pending_payment/)

  await page.goto(`/orders/${order.id}`)
  await expect(
    page.getByRole('heading', { name: /付款沒有成功|還沒收到付款|還沒付款|還不知道/ }),
  ).toBeVisible({ timeout: 30_000 })
  await page.screenshot({ path: 'test-results/otp-wrong-order.png' })
  await page.getByRole('button', { name: /再付一次|去付款/ }).click()
  await payAtEcpay(page)
  await expect(page.getByRole('heading', { name: /付款完成.*訂單成立/ })).toBeVisible({ timeout: 40_000 })
  expect(await status(member, order.id)).toBe('paid/paid')
})

test('在綠界按上一頁：購物車不會再下一張，訂單還能付', async ({ page, member }) => {
  const order = await orderTo(page, member)
  await page.goBack()
  await page.waitForTimeout(3000)
  await page.screenshot({ path: 'test-results/back-from-ecpay.png' })
  expect(await member.newOrders()).toBe(1)
  await page.goto(`/orders/${order.id}`)
  await expect(page.getByRole('button', { name: /去付款/ })).toBeVisible({ timeout: 30_000 })
})

test('同一張訂單在兩個分頁都付了：只算一次，另一筆標為要退款', async ({ page, context, member, admin }) => {
  test.setTimeout(200_000)
  const order = await orderTo(page, member)
  const other = await context.newPage()
  await signIn(other, member.token)
  await other.goto(`/orders/${order.id}`)
  await other.getByRole('button', { name: /去付款/ }).click()
  await other.waitForURL(/ecpay/)
  await payAtEcpay(page)
  await expect(page.getByRole('heading', { name: /付款完成.*訂單成立/ })).toBeVisible({ timeout: 40_000 })
  await payAtEcpay(other)
  await expect(other.getByRole('main')).toContainText('重複的付款', { timeout: 40_000 })
  const detail = (await admin.call('GET', `/admin/orders/${order.id}`)).body
  expect(detail.refundDue).toBe(order.total)
  expect(detail.status).toBe('paid')

  await page.close() // 分頁共用登入，換成管理員後，會員的訂單頁會跟著換人而讀不到
  await signIn(other, admin.token)
  await other.goto(`/admin/orders/${order.id}`)
  await expect(other.getByRole('heading', { name: /需退款/ })).toBeVisible()
  await other.getByRole('button', { name: '標記已退款' }).click()
  await other.getByRole('dialog').getByRole('button').last().click()
  await expect(other.getByRole('heading', { name: /需退款/ })).toHaveCount(0)
  expect((await admin.call('GET', `/admin/orders/${order.id}`)).body.refundDue).toBeFalsy()
})

test('付款前管理員取消，客人仍付了：不出貨，標為要退款', async ({ page, member, admin }) => {
  test.setTimeout(150_000)
  const order = await orderTo(page, member)
  const cancel = await admin.call('PATCH', `/admin/orders/${order.id}`, { body: { status: 'cancelled' } })
  expect(cancel.status).toBe(200)
  await payAtEcpay(page)
  await expect(page.getByRole('heading', { name: /訂單已取消，.*會退給你/ })).toBeVisible({ timeout: 40_000 })
  expect((await admin.call('GET', `/admin/orders/${order.id}`)).body.refundDue).toBe(order.total)
})
