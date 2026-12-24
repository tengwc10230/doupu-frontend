import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { json } from './helpers'
import { press, settle, visit } from './page'

/* 沒看過任何說明的人給的建議：選取和主要按鈕要分得開、手機選單要完整、版面不要跳。 */

const bean = {
  id: 1,
  country: '肯亞',
  name: '涅里',
  roast: 'light',
  flavor: 'floral_fruity',
  process: 'washed',
  notes: ['莓果'],
  description: '',
  minPrice: 450,
  variants: [{ id: 10, weight: 'half_pound', price: 450, stock: 8 }],
}
beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {} }))
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url) =>
      /\/products\/\d+$/.test(url)
        ? json(200, bean)
        : json(200, { items: [bean], pageInfo: { page: 1, pageSize: 12, total: 1, totalPages: 1 } }),
    ),
  )
})
afterEach(() => vi.unstubAllGlobals())

const header = () => document.querySelector('header[data-top-bar]')
function scrollTo(y) {
  vi.stubGlobal('scrollY', y)
  window.dispatchEvent(new Event('scroll'))
  return settle()
}

describe('頁首', () => {
  it('手機選單裡有全部的去處', async () => {
    await visit('/beans')
    const links = [...header().querySelectorAll('details a')].map((a) => a.textContent.trim())
    expect(links).toEqual(['找豆子', '最新上架', '怎麼看圖'])
  })

  it('往下捲收起來，往上捲就回來；在最上面一定看得到', async () => {
    await visit('/beans')
    await scrollTo(600)
    expect(header().dataset.away).toBe('true')
    await scrollTo(560)
    expect(header().dataset.away).toBe('false')
    expect(header().className).toContain('over') // 蓋在內容上，要有底線
    await scrollTo(900)
    expect(header().dataset.away).toBe('true')
    await scrollTo(0)
    expect(header().dataset.away).toBe('false')
  })

  it('後台有自己的固定列，頁首不跟著捲', async () => {
    await visit('/beans')
    expect(header().className).toContain('sticky')
  })
})

describe('篩選', () => {
  it('手機說明固定佔一行：沒選時是提示，選了換成最後選的那一格', async () => {
    await visit('/beans')
    const hint = document.querySelector('[data-hint]')
    expect(hint.textContent).toContain('可以複選')
    const [light, medium] = document.querySelectorAll('fieldset input')
    light.click()
    await settle()
    medium.click()
    await settle()
    expect(hint.textContent).toContain('中焙：')
    expect(hint.textContent).not.toContain('淺焙：')
    await press('清除條件', hint)
    expect(hint.textContent).toContain('可以複選')
  })
})

it('商品頁的固定購買列寫出是哪一支豆子', async () => {
  await visit('/beans/1')
  expect(document.querySelector('[data-bar]').textContent).toContain('涅里')
})

it('重新整理後，看過的圖不再重演', async () => {
  const first = await import('@/press/once')
  expect(first.claimFirst('開場')).toBe(true)
  vi.resetModules()
  const reloaded = await import('@/press/once')
  expect(reloaded.claimFirst('開場')).toBe(false)
  expect(reloaded.claimFirst('別張')).toBe(true)
})

it('選取的格子用藤黃底，墨色只留給主要按鈕', () => {
  for (const f of ['ui/ChoiceGroup', 'shop/FilterTable']) {
    const css = readFileSync(`src/components/${f}.vue`, 'utf8')
    expect(css.match(/\.(checked|on) \{[^}]*\}/)[0]).toContain('bg-huang')
  }
})
