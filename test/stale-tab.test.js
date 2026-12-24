import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

/* 手機還原很久以前的分頁時，會用存著的舊首頁去要早就不在的檔案。
   vercel.json 把不存在的 /assets/*.js 導到 stale.js，由它換成新版。 */
const run = (window) =>
  new Function('window', 'sessionStorage', 'location', readFileSync('public/stale.js', 'utf8'))(
    window,
    sessionStorage,
    window.location,
  )
const tab = (extra) => ({ location: { reload: vi.fn() }, ...extra })
beforeEach(() => sessionStorage.clear())
afterEach(() => vi.useRealTimers())

it('舊分頁打不開：重新載入一次，還是不行就停，不會一直重來；之後再遇到仍會處理', () => {
  vi.useFakeTimers()
  const w = tab()
  run(w)
  run(w)
  expect(w.location.reload).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(60_000)
  run(w)
  expect(w.location.reload).toHaveBeenCalledTimes(2)
})

it('頁面已經開著、只是換頁時檔案不在：交給 recover.js 打開要去的那頁，這裡不搶', () => {
  const w = tab({ doupuOpen: true })
  run(w)
  expect(w.location.reload).not.toHaveBeenCalled()
})

it('不存在的 js 和 css 都有導向，css 也要，不然 js 不會被執行；存在的檔案不受影響', () => {
  const { rewrites } = JSON.parse(readFileSync('vercel.json', 'utf8'))
  expect(rewrites).toContainEqual({ source: '/assets/(.*)\\.js', destination: '/stale.js' })
  expect(rewrites).toContainEqual({ source: '/assets/(.*)\\.css', destination: '/stale.css' })
  expect(readFileSync('src/main.js', 'utf8')).toContain('doupuOpen = true')
})
