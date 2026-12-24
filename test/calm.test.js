import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { json } from './helpers'
import { settle, text, visit } from './page'
import { Sheet, crossfade } from '@/press/sheet'
import { claimFirst } from '@/press/once'

/* 使用者的回饋：動畫來回刷太多下會焦躁、最新上架點了沒反應、有些字看不懂。 */

const bean = (id) => ({
  id,
  country: '肯亞',
  name: `涅里 ${id}`,
  roast: 'light',
  flavor: 'caramel_sweet',
  process: 'washed',
  notes: ['莓果'],
  description: '',
  minPrice: 450,
  variants: [{ id: id * 10, weight: 'half_pound', price: 450, stock: 8 }],
})

describe('印刷動畫', () => {
  let now, frames
  const W = 100
  /** 記下每一次 drawImage 的假畫布 */
  function fakeCanvas() {
    const calls = []
    const ctx = new Proxy(
      { drawImage: (...a) => calls.push(a), createLinearGradient: () => ({ addColorStop() {} }) },
      { get: (t, k) => t[k] ?? (() => {}), set: (t, k, v) => ((t[k] = v), true) },
    )
    return { width: W, height: 50, calls, ctx, getContext: () => ctx }
  }
  beforeEach(() => {
    now = 0
    frames = []
    vi.stubGlobal('performance', { now: () => now })
    vi.stubGlobal('requestAnimationFrame', (f) => frames.push(f))
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        constructor(w, h) {
          Object.assign(this, fakeCanvas(), { width: w, height: h })
        }
      },
    )
  })
  afterEach(() => vi.unstubAllGlobals())

  async function play(ms) {
    for (const end = now + ms; now < end;) {
      now += 20
      frames.splice(0).forEach((f) => f(now))
      await Promise.resolve()
      await Promise.resolve()
      await Promise.resolve()
    }
  }
  function sheetWith(canvas) {
    const plates = [0, 1, 2, 3].map((i) => ({ width: W, height: 50, i }))
    const sheet = new Sheet(canvas)
    sheet.load({ plates, scale: 1, inks: ['a', 'b', 'c', 'd'] })
    return { sheet, plates }
  }

  it('四色都由右往左，不掉頭', async () => {
    const canvas = fakeCanvas()
    const { sheet, plates } = sheetWith(canvas)
    sheet.print({ pass: 1500, gap: 900 })
    await play(4200)
    const partial = canvas.calls.filter((a) => plates.includes(a[0]) && a.length === 9)
    expect(new Set(partial.map((a) => a[0].i)).size).toBe(4)
    // 印到一半時，印好的部分都貼著右邊
    expect(partial.every(([, sx, , w]) => sx + w === W)).toBe(true)
  })

  it('可以指定先印哪一色：重印時舊圖跟著最先滾的那一色退場', async () => {
    const canvas = fakeCanvas()
    const { sheet, plates } = sheetWith(canvas)
    sheet.settle()
    canvas.calls.length = 0
    sheet.print({ pass: 1500, gap: 900, turns: [1, 0, 2, 3] })
    await play(750)
    expect(sheet.p[1]).toBeGreaterThan(0.4)
    expect(sheet.p[0]).toBe(0)
    const old = canvas.calls.filter((a) => !plates.includes(a[0])).at(-1)
    expect(old[3]).toBe(Math.round(W * (1 - sheet.p[1])))
  })

  it('間隔是 0 就四色一趟印完', async () => {
    const { sheet } = sheetWith(fakeCanvas())
    sheet.print({ pass: 1000, gap: 0 })
    await play(500)
    expect(new Set(sheet.p).size).toBe(1)
    expect(sheet.p[0]).toBeGreaterThan(0)
    await play(560)
    expect(sheet.p).toEqual([1, 1, 1, 1])
  })

  it('重印時舊圖留著給滾筒蓋過，不先閃成空白', async () => {
    const canvas = fakeCanvas()
    const { sheet, plates } = sheetWith(canvas)
    sheet.settle()
    canvas.calls.length = 0
    sheet.print({ pass: 1500, gap: 900 })
    await play(200)
    const old = canvas.calls.filter((a) => !plates.includes(a[0]))
    expect(old.length).toBeGreaterThan(0)
    expect(old.at(-1)[3]).toBeGreaterThan(W * 0.8) // 滾筒還沒到的地方都是舊圖
  })

  it('換豆子是淡化：第一格仍是舊圖，最後只有新圖', async () => {
    const el = fakeCanvas()
    const old = { old: true }
    crossfade(el, old, 350, () => true)
    expect(el.calls.at(-1)[0]).toBe(old)
    await play(400)
    expect(el.calls.at(-1)[0]).not.toBe(old)
    expect(el.ctx.globalAlpha).toBe(1)
  })

  it('同一張圖這次造訪只演一次', () => {
    expect(claimFirst('測試用的圖')).toBe(true)
    expect(claimFirst('測試用的圖')).toBe(false)
    expect(claimFirst('另一張')).toBe(true)
  })
})

describe('首頁', () => {
  beforeEach(async () => {
    localStorage.clear()
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {} }))
    const items = [1, 2, 3].map(bean)
    server(items)
  })
  afterEach(() => vi.unstubAllGlobals())
  const server = (items) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url) =>
        /\/products\/\d+$/.test(url)
          ? json(200, items[0])
          : json(200, { items, pageInfo: { totalPages: 1 } }),
      ),
    )

  it('最新上架：一張卡片就是一個連結，蓋滿整張', async () => {
    const router = await visit('/')
    const cards = [...document.querySelectorAll('#new li')]
    expect(cards.length).toBe(3)
    for (const card of cards) {
      expect(card.querySelectorAll('a').length).toBe(1)
      expect(card.querySelector('a').className).toContain('after:inset-0')
    }
    cards[0].querySelector('a').click()
    await settle()
    expect(router.currentRoute.value.path).toBe('/beans/1')
  })

  it('選單寫「怎麼看圖」；凡例那一區有白話說明', async () => {
    await visit('/')
    const links = [...document.querySelectorAll('a[href="/#legend"]')]
    expect(links.length).toBe(3) // 頁首、手機選單、頁尾
    expect(links.map((a) => a.textContent.trim())).toEqual(['怎麼看圖', '怎麼看圖', '怎麼看圖'])
    expect(document.querySelector('#legend').textContent).toContain('各代表一件事')
  })

  it('凡例的說明也不會斷在詞中間', async () => {
    await visit('/')
    const parts = (q) => [...document.querySelectorAll(q)].map((e) => e.textContent.trim())
    expect(parts('#legend header p span').at(-1)).toBe('後面四樣各代表一件事。')
  })

  it('開頭那句只在詞組之間換行', async () => {
    await visit('/')
    const parts = [...document.querySelectorAll('.strip p span')].map((s) => s.textContent.trim())
    expect(parts).toEqual([
      '一支豆子，一張圖版。',
      '先看烘到幾分、',
      '喝起來像什麼，',
      '再決定今天沖哪一支。',
    ])
  })
})

it('商品頁：風味表格是純文字，連結放在口味相近旁邊並寫清楚', async () => {
  localStorage.clear()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url) =>
      /\/products\/\d+$/.test(url)
        ? json(200, bean(1))
        : json(200, { items: [1, 2, 3].map(bean), pageInfo: { totalPages: 1 } }),
    ),
  )
  await visit('/beans/1')
  expect(text()).toContain('口味相近的豆子')
  expect(document.querySelector('.facts a')).toBeNull()
  const link = document.querySelector('a[href="/beans?flavor=caramel_sweet"]')
  expect(link.textContent.trim()).toMatch(/^看全部.+/)
  vi.unstubAllGlobals()
})

it('加入購物車後，同一件事只說一次：按鈕寫「已加入」，通知分成標題和品名', async () => {
  localStorage.clear()
  const { cartOf, member } = await import('./helpers')
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url) =>
      /auth\/me/.test(url)
        ? json(200, { user: member })
        : /cart/.test(url)
          ? json(200, cartOf([1, 1]))
          : /\/products\/\d+$/.test(url)
            ? json(200, bean(1))
            : json(200, { items: [], pageInfo: { totalPages: 1 } }),
    ),
  )
  await visit('/beans/1', { token: 'T' })
  const buy = document.querySelector('form button[type=submit]')
  expect(buy.textContent).toContain('加入購物車')
  buy.click()
  await settle()
  expect(buy.textContent.trim()).toBe('已加入')
  const [title, detail] = [...document.querySelectorAll('[popover] li p')].map((e) => e.textContent.trim())
  expect(title).toBe('已加入購物車')
  expect(detail).toBe('肯亞 涅里 1｜淺焙，半磅\u00a01\u00a0包') // 重量和包數不拆成兩行
  expect(document.querySelector('[aria-live]').textContent).toContain('涅里 1')
  vi.unstubAllGlobals()
})
