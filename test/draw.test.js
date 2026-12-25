import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { pickNext } from '@/lib/beans'
import { layoutTitle, titleRegion } from '@/press/title'
import { blend, distance } from '@/press/morph'
import { json } from './helpers'
import { button, press, settle, text, visit } from './page'

/* 首頁的「抽」：大字從豆譜變成一支咖啡豆；最新上架是一張張翻開的卡片。 */

const bean = (id, name, more = {}) => ({
  id,
  country: '肯亞',
  name,
  roast: 'light',
  flavor: 'floral_fruity',
  process: 'washed',
  notes: ['莓果', '番茄'],
  description: '',
  minPrice: 450,
  variants: [{ id: id * 10, weight: 'half_pound', price: 450, stock: 8 }],
  ...more,
})
const soldOut = { variants: [{ id: 1, weight: 'half_pound', price: 1, stock: 0 }] }

describe('抽哪一支', () => {
  const list = [bean(1, '涅里'), bean(2, '薇拉'), bean(3, '胡耶山', soldOut), bean(4, '薇拉')]
  it('只抽有貨的，名字不和上一次一樣', () => {
    for (let r = 0; r < 1; r += 0.05) {
      expect(pickNext(list, null, () => r).id).not.toBe(3)
      expect(pickNext(list, list[1], () => r).name).toBe('涅里')
    }
  })
  it('每一支都抽得到', () => {
    const got = new Set([0, 0.4, 0.9].map((r) => pickNext(list, null, () => r).id))
    expect(got).toEqual(new Set([1, 2, 4]))
  })
  it('排不進畫面的長名字不抽；沒得抽就是 null', () => {
    expect(pickNext([bean(1, '一二三四五六七八九十甲')], null)).toBeNull()
    expect(pickNext([], null)).toBeNull()
  })
})

describe('大字的排法', () => {
  const sizes = [
    [1376, 760],
    [900, 540],
    [362, 560],
    [292, 420],
  ]
  const names = ['豆譜', '薇拉', '涅里 AA', '薇薇特南果', '聖塔安娜 帕卡瑪拉', '一 二 三']
  it.each(sizes)('%i×%i：每個名字都在大字的範圍內，字不重疊', (w, h) => {
    const [x0, y0, rw, rh] = titleRegion(w, h)
    for (const name of names) {
      const glyphs = layoutTitle(name, w, h)
      expect(glyphs.map((g) => g.ch).join('')).toBe(name.replace(/ /g, ''))
      for (const { x, y, size } of glyphs) {
        expect(x - size / 2).toBeGreaterThanOrEqual(x0)
        expect(x + size / 2).toBeLessThanOrEqual(x0 + rw)
        expect(y - size / 2).toBeGreaterThanOrEqual(y0 - 1)
        expect(y + size / 2).toBeLessThanOrEqual(y0 + rh + 1)
      }
      for (const a of glyphs)
        for (const b of glyphs)
          if (a !== b)
            expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThan(a.size * 0.9)
    }
  })
  it('直排由右往左：空格後面換到左邊一行', () => {
    const [ne, li, a] = layoutTitle('涅里 AA', 1376, 760)
    expect(li.x).toBe(ne.x)
    expect(li.y).toBeGreaterThan(ne.y)
    expect(a.x).toBeLessThan(ne.x)
  })
})

describe('字形變形', () => {
  const W = 24
  const square = (x0) =>
    Uint8ClampedArray.from({ length: W * W }, (_, i) => {
      const x = i % W
      const y = (i / W) | 0
      return x >= x0 && x < x0 + 8 && y >= 8 && y < 16 ? 255 : 0
    })
  const [a, b] = [distance(square(3), W, W, 6), distance(square(13), W, W, 6)]
  const frame = (k) => blend(a, b, W, k, new Uint8ClampedArray(W * W * 4)).filter((_, i) => i % 4 === 3)
  it('開頭就是舊字，結尾就是新字', () => {
    expect([...frame(0)]).toEqual([...square(3)])
    expect([...frame(1)]).toEqual([...square(13)])
  })
  it('中間不會整個消失', () => {
    for (const k of [0.2, 0.4, 0.5, 0.6, 0.8]) expect(Math.max(...frame(k))).toBe(255)
  })
})

describe('首頁', () => {
  const beans = [bean(1, '涅里'), bean(2, '薇拉', { country: '哥倫比亞' })]
  let motion
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    motion = false
    vi.stubGlobal('matchMedia', () => ({ matches: !motion, addEventListener() {} }))
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(200, { items: beans, pageInfo: { totalPages: 1 } })),
    )
  })
  afterEach(() => vi.unstubAllGlobals())

  const machine = () => document.querySelector('dialog[aria-label="抽豆機"]')
  const strip = () => document.querySelector('.strip')
  const got = () => beans.find((b) => machine().querySelector('article').textContent.includes(b.name))

  it('按「抽」：機器掉出一張卡片，可以直接去買；再抽會換另一支', async () => {
    const router = await visit('/')
    expect(machine()).toBeNull()
    await press('抽一支豆子')
    const first = got()
    await press('再抽一次', machine())
    const second = got()
    expect(second).not.toBe(first)
    expect(machine().querySelector('article a').getAttribute('href')).toBe(`/beans/${second.id}`)
    button('去買這支', machine()).click()
    await settle()
    expect(router.currentRoute.value.path).toBe(`/beans/${second.id}`)
    expect(machine()).toBeNull()
  })

  it('關掉機器後，首頁留著抽到的那一支', async () => {
    await visit('/')
    await press('抽一支豆子')
    const bean = got()
    await press('關閉', machine())
    expect(machine()).toBeNull()
    expect(strip().querySelector('[aria-live]').textContent).toContain(`${bean.country} ${bean.name}`)
    expect(button('看這支豆子', strip()).getAttribute('href')).toBe(`/beans/${bean.id}`)
  })

  it('翻開前沒有買的按鈕，卡片也點不到；按「跳過」馬上翻開、可以買', async () => {
    motion = true
    await visit('/')
    await press('抽一支豆子')
    expect(machine().querySelector('article').className).toContain('down')
    expect(machine().textContent).not.toMatch(/去買這支|再抽一次/)
    const asleep = () => machine().querySelector('article').parentElement.getAttribute('inert')
    expect(asleep()).toBe('true')
    await press('跳過', machine())
    expect(asleep()).toBe('false')
    expect(machine().textContent).not.toContain('跳過')
    expect(machine().querySelector('article').className).not.toContain('down')
    expect(machine().textContent).toContain('去買這支')
  })

  it('用滑鼠或手指打開，按鈕沒有焦點外框；用鍵盤才有', async () => {
    motion = true
    await visit('/')
    const open = (detail) =>
      button('抽一支豆子').dispatchEvent(new MouseEvent('click', { bubbles: true, detail }))
    open(1)
    await settle()
    expect(machine().classList).not.toContain('keys')
    dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }))
    await settle()
    expect(machine().classList).toContain('keys')
    await press('關閉', machine())
    open(0) // 鍵盤的 Enter 和螢幕報讀的點擊
    await settle()
    expect(machine().classList).toContain('keys')
  })

  it('最新上架的卡片先蓋著、進到畫面才翻開；不要動畫的人直接看到正面', async () => {
    await visit('/')
    expect(document.querySelectorAll('#new .down')).toHaveLength(0)
    motion = true
    await visit('/')
    expect(document.querySelectorAll('#new .down')).toHaveLength(2)
    expect(document.querySelector('#new .back').getAttribute('aria-hidden')).toBe('true')
  })

  it('全站沒有「怎麼看圖」和「凡例」', async () => {
    await visit('/')
    expect(document.body.textContent).not.toMatch(/怎麼看圖|凡例/)
    expect(document.querySelector('a[href*="legend"]')).toBeNull()
    const files = readdirSync('src', { recursive: true }).filter((f) => /\.(vue|js)$/.test(f))
    for (const f of files) expect(readFileSync(`src/${f}`, 'utf8'), f).not.toMatch(/怎麼看圖|凡例|怎麼讀/)
    expect(text()).toContain('最新上架')
  })
})
