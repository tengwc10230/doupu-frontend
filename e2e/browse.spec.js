import { test, expect, noSideScroll, putInCart } from './kit'

const names = (page) => page.getByRole('main').locator('a[href^="/beans/"]')

test('篩選、排序、換頁、上一頁都對得起來', async ({ page }) => {
  await page.goto('/beans')
  await expect(names(page).first()).toBeVisible()
  await page.getByRole('link', { name: '第 2 頁' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.getByRole('link', { name: '第 2 頁' })).toHaveAttribute('aria-current', 'page')
  await page.goBack()
  await expect(page).not.toHaveURL(/page=2/)

  await page.goto('/beans?view=table')
  for (const [label, sorted] of [
    ['價格低到高', (a, b) => a - b],
    ['價格高到低', (a, b) => b - a],
  ]) {
    await page.getByLabel('排序').selectOption({ label })
    await expect(async () => {
      const text = await page.getByRole('main').locator('table').innerText()
      const rows = await page.getByRole('main').locator('table tbody tr').allInnerTexts()
      const prices = rows.map((r) => Number(r.match(/([\d,]+)\s*元/)?.[1].replace(',', '')))
      expect(prices.length, text.slice(0, 80)).toBeGreaterThan(5)
      expect(prices).toEqual([...prices].sort(sorted))
    }).toPass({ timeout: 12_000 })
  }
  await page.goto('/beans')
  await page.getByRole('main').getByText('深焙', { exact: true }).first().click()
  await expect(page).toHaveURL(/roast=dark/)
  await page.getByRole('button', { name: '清除條件' }).click()
  await expect(page).not.toHaveURL(/roast/)
})

test('查無結果、讀取中、讀取失敗都有說明，失敗後能重試', async ({ page, allow }) => {
  allow.push(/503|Failed to load resource/)
  await page.goto('/beans?q=找不到的豆子')
  await expect(page.getByRole('main')).toContainText('找不到的豆子')
  let mode = 'slow'
  await page.route(/\/api\/products/, async (route) => {
    if (mode === 'slow') await new Promise((r) => setTimeout(r, 1500))
    if (mode === 'fail')
      return route.fulfill({
        status: 503,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: '{}',
      })
    return route.continue().catch(() => {})
  })
  await page.goto('/beans', { waitUntil: 'commit' })
  await expect(page.locator('[aria-busy=true], [role=status]').first()).toBeVisible()
  await expect(names(page).first()).toBeVisible()
  mode = 'fail'
  await page.reload()
  await expect(page.getByRole('heading', { name: '豆子沒有印出來' })).toBeVisible()
  mode = 'ok'
  await page
    .getByRole('main')
    .getByRole('button', { name: /再試|重試|重新/ })
    .click()
  await expect(names(page).first()).toBeVisible()
})

test('每一頁在各種寬度都不會左右溢出', async ({ page, member, isMobile }) => {
  await putInCart(member, 33, 2)
  const widths = isMobile ? [null] : [320, 390, 480, 568, 639, 768, 1024, 1920]
  for (const path of [
    '/',
    '/beans',
    '/beans?view=table',
    '/beans/5',
    '/cart',
    '/checkout',
    '/orders',
    '/nope',
  ]) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    for (const width of widths) {
      if (width) await page.setViewportSize({ width, height: 900 })
      await noSideScroll(page)
    }
  }
})

test('字不會排壞：風味詞不拆成兩行，「跳到主要內容」平常看不到', async ({ page }) => {
  await page.goto('/beans')
  await expect(names(page).first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const split = await page
    .locator('article .notes span span')
    .evaluateAll((all) =>
      all
        .filter((e) => e.offsetHeight > 1.5 * parseFloat(getComputedStyle(e).lineHeight))
        .map((e) => e.innerText),
    )
  expect(split).toEqual([])

  await page.goto('/')
  // 只移到畫面外的話，手機往下拉過頭時會露出來蓋在字上
  const skip = await page.getByRole('link', { name: '跳到主要內容' }).boundingBox()
  expect(skip.width * skip.height).toBeLessThanOrEqual(1)
})

test('字型一次換好：主要頁面只下載兩個字型檔', async ({ page }) => {
  const files = new Set() // 後面幾頁會用快取，不一定再下載，所以合起來看
  for (const path of ['/', '/beans', '/beans/17', '/login']) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    const names = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((r) => /woff2/.test(r.name))
        .map((r) => r.name.split('/').pop()),
    )
    names.forEach((name) => files.add(name.split('-')[0]))
  }
  expect([...files].sort()).toEqual(['display', 'text'])
})

// 頁面還在下載就離開，瀏覽器會取消下載；曾經因此自動重整，把人拉回上一頁
test('還沒載完就換到別頁，不會被拉回來', async ({ page, allow }) => {
  allow.push(/preload CSS|importing a module|dynamically imported module|module script|downloadable font/i)
  // 登入頁的程式慢慢來，保證離開時還沒下載完
  await page.route(/LoginView.*js/, async (route) => {
    await new Promise((r) => setTimeout(r, 1500))
    await route.continue().catch(() => {})
  })
  for (let i = 0; i < 4; i++) {
    const started = page.waitForRequest(/LoginView.*js/)
    await page.goto('/login', { waitUntil: 'commit' })
    await started
    await page.goto('/register')
    await page.waitForTimeout(500)
    expect(new URL(page.url()).pathname).toBe('/register')
  }
})

test('直接打開網址但程式下載失敗：說明一直留著，按再試一次就打開', async ({ page, allow }) => {
  allow.push(/./)
  await page.route(/BeansView.*js/, (route) => route.abort())
  await page.goto('/beans')
  await expect(page.getByRole('heading', { name: '這一頁沒有打開' })).toBeVisible()
  await page.waitForTimeout(9000) // 右下的提示 8 秒會消失，這個不行
  await expect(page.getByRole('heading', { name: '這一頁沒有打開' })).toBeVisible()
  await page.unroute(/BeansView.*js/)
  await page.getByRole('button', { name: '再試一次' }).click()
  await expect(names(page).first()).toBeVisible()
})

test('橫拿手機和小平板：摺冊的一摺不會比畫面大很多，也不會載入後把下面推開', async ({ page, isMobile }) => {
  test.skip(isMobile, '自己設定寬度')
  for (const width of [390, 480, 568, 639, 800]) {
    await page.setViewportSize({ width, height: 900 })
    let release
    const hold = new Promise((r) => (release = r))
    await page.route(/api\/products/, async (route) => (await hold, route.continue()))
    await page.goto('/')
    const fold = page.locator('#new ul')
    const height = () => fold.evaluate((el) => el.offsetHeight)
    await expect(page.locator('#new li[aria-hidden]').first()).toBeAttached()
    const before = await height()
    release()
    await expect(page.locator('#new li:not([aria-hidden])').first()).toBeAttached()
    await page.evaluate(() => document.fonts.ready)
    const after = await height()
    expect(after, `寬 ${width}`).toBeLessThan(800)
    expect(Math.abs(after - before), `寬 ${width} 載入前後高度差`).toBeLessThan(40)
    await page.unroute(/api\/products/)
  }
})

test('標點不會掉到行首', async ({ page, isMobile }) => {
  test.skip(isMobile, '自己設定寬度')
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/')
  await page.locator('#finder, section').getByText('粉紅波旁').first().click()
  const bad = await page.locator('article p').evaluateAll((all) => {
    const found = []
    for (const p of all) {
      const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
      let last
      while (walk.nextNode())
        for (let i = 0; i < walk.currentNode.length; i++) {
          const range = document.createRange()
          range.setStart(walk.currentNode, i)
          range.setEnd(walk.currentNode, i + 1)
          const box = range.getBoundingClientRect()
          if (!box.width) continue
          const char = range.toString()
          if (last && box.top > last + 8 && /[。，、]/.test(char)) found.push(p.innerText)
          last = box.top
        }
    }
    return found
  })
  expect(bad).toEqual([])
})

test('抽豆機：翻開後才能買，卡片上的豆子就是點進去的商品頁', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '抽一支豆子' }).click()
  const machine = page.getByRole('dialog', { name: '抽豆機' })
  const buy = machine.getByRole('link', { name: '去買這支' })
  await expect(buy).toBeVisible({ timeout: 15000 })
  const card = machine.locator('article h3 a')
  const [title, href] = [await card.getAttribute('aria-label'), await card.getAttribute('href')]
  await buy.click()
  await expect(page).toHaveURL(new RegExp(`${href}$`)) // 等換頁完成
  const name = title.split('｜')[0].split(' ').slice(1).join(' ') // 「產地 豆名｜烘焙度」
  await expect(page.locator('h1')).toContainText(name)
})

test('再抽一次和第一次一樣，從倒豆子開始演完整段', async ({ page }) => {
  await page.goto('/')
  const machine = page.getByRole('dialog', { name: '抽豆機' })
  const buy = machine.getByRole('link', { name: '去買這支' })
  const took = async (press) => {
    await press()
    await expect(buy).toBeHidden()
    const start = Date.now()
    await expect(buy).toBeVisible({ timeout: 20000 })
    return Date.now() - start
  }
  const first = await took(() => page.getByRole('button', { name: '抽一支豆子' }).click())
  await page.waitForTimeout(600) // 按鈕剛出現時先不收點擊
  const again = await took(() => machine.getByRole('button', { name: '再抽一次' }).click())
  expect(again).toBeGreaterThan(first * 0.9)
})
