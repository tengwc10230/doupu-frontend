import AxeBuilder from '@axe-core/playwright'
import { test, expect, signIn } from './kit'

const audit = async (page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  return violations.map(
    (v) =>
      `${page.url()} ${v.id}：${v.nodes
        .slice(0, 3)
        .map((n) => n.target)
        .join(' ; ')}`,
  )
}

test('自動無障礙檢查：前台', async ({ page, member }) => {
  await member.call('POST', '/cart/items', { body: { variantId: 33, quantity: 1 } })
  const found = []
  for (const path of [
    '/',
    '/beans',
    '/beans?view=table',
    '/beans/2',
    '/beans/7',
    '/cart',
    '/checkout',
    '/orders',
    '/nope',
  ]) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(1200)
    found.push(...(await audit(page)))
  }
  expect(found).toEqual([])
})

test('自動無障礙檢查：登入、註冊、後台', async ({ page, admin }) => {
  const found = []
  for (const path of [
    '/login',
    '/register',
    '*',
    '/admin/products',
    '/admin/products/new',
    '/admin/products/2/edit',
    '/admin/orders',
  ]) {
    if (path === '*') await signIn(page, admin.token)
    else {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      found.push(...(await audit(page)))
    }
  }
  expect(found).toEqual([])
})
