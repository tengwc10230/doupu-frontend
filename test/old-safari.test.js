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
    /\(\?<[=!]|AbortSignal\.any|roundRect\(/.test(readFileSync(`src/${f}`, 'utf8')),
  )
  expect(bad).toEqual([])
})
