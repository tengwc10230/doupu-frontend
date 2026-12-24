import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import { api } from '@/lib/api'
import { useToastStore } from '@/stores/toast'
import { fakeServer, json } from './helpers'
import { settle, visit } from './page'

/* 真的 iPhone 不一定是最新版。這些功能舊版 iOS 沒有，用了要有替代方案。 */
afterEach(() => vi.unstubAllGlobals())

it('iOS 17.3 以前沒有 AbortSignal.any：照樣讀得到資料，也能取消', async () => {
  const server = fakeServer({ 'GET /products': () => json(200, { ok: 1 }) })
  const any = AbortSignal.any
  delete AbortSignal.any
  try {
    const leaving = new AbortController()
    expect(await api.get('/products', { signal: leaving.signal })).toEqual({ ok: 1 })
    server.routes['GET /products'] = () => new Promise(() => {})
    globalThis.fetch.mockImplementationOnce(
      (url, { signal }) =>
        new Promise((_, no) =>
          signal.addEventListener('abort', () => no(new DOMException('', 'AbortError'))),
        ),
    )
    const waiting = api.get('/products', { signal: leaving.signal })
    leaving.abort()
    await expect(waiting).rejects.toMatchObject({ name: 'AbortError' })
  } finally {
    AbortSignal.any = any
  }
})

it('iOS 16 沒有 popover：提示仍固定在畫面上', async () => {
  fakeServer({})
  await visit('/nope')
  expect(HTMLElement.prototype.showPopover).toBeUndefined() // jsdom 剛好也沒有
  useToastStore().show('看得到')
  await settle()
  const host = document.querySelector('[aria-label="提示訊息"]')
  expect(host.className).toContain('fixed')
})

it('不用舊版 iOS、Firefox 沒有的寫法：頁面會打不開或圖版空白', () => {
  const files = readdirSync('src', { recursive: true }).filter((f) => /\.(vue|js)$/.test(f))
  const bad = files.filter((f) =>
    /\(\?<[=!]|AbortSignal\.any|roundRect\(|\.filter\s*=|createConicGradient/.test(
      readFileSync(`src/${f}`, 'utf8'),
    ),
  )
  expect(bad).toEqual([])
})

it('雲在沒有 roundRect 的瀏覽器也畫得出來', async () => {
  const calls = []
  class OldPath {
    moveTo() {}
    lineTo() {}
    closePath() {}
    arc(...a) {
      calls.push(a)
    }
  }
  vi.stubGlobal('Path2D', OldPath)
  const { cloud } = await import('../src/press/scenery.js')
  const painted = []
  cloud({ stroke: () => painted.push('線'), fill: () => painted.push('面') }, 10, 10, 200, 1, 7)
  vi.unstubAllGlobals()
  expect(calls.length).toBeGreaterThanOrEqual(4)
  expect(calls.flat().every(Number.isFinite)).toBe(true)
  expect(painted).toEqual(['線', '面', '線'])
})

it('瀏覽器舊到樣式都讀不到：說清楚要更新，不要留一頁沒反應的按鈕；夠新的不打擾', () => {
  const script = readFileSync('index.html', 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]
  expect(script).not.toMatch(/=>|`|\b(const|let)\b|\?\.|\?\?/) // 給舊瀏覽器跑的，只能用舊寫法
  const run = () => {
    document.body.innerHTML = '<div id="app"></div>'
    new Function(script)()
    return document.body.textContent
  }
  vi.stubGlobal('CSSLayerBlockRule', undefined)
  delete window.CSSLayerBlockRule
  expect(run()).toContain('請更新')
  vi.stubGlobal('CSSLayerBlockRule', class {})
  expect(run()).toBe('')
})
