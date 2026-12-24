import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fakeServer, json } from './helpers'
import { settle, visit } from './page'
import { isOutdated, reload } from '@/lib/reload'

vi.mock('@/lib/reload', () => ({ reload: vi.fn(), isOutdated: vi.fn() }))

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  reload.mockClear()
  isOutdated.mockResolvedValue(false)
  fakeServer({
    'GET /products': () =>
      json(200, { items: [], pageInfo: { page: 1, pageSize: 12, total: 0, totalPages: 0 } }),
  })
})
afterEach(() => vi.restoreAllMocks())

const broken = async (message = 'Failed to fetch dynamically imported module') => {
  const router = await visit('/nope')
  router.addRoute({
    path: '/broken',
    component: () => Promise.reject(new TypeError(message)),
  })
  await router.push('/broken').catch(() => {})
  await settle()
}

const button = (label) =>
  [...document.querySelectorAll('button')].find((el) => el.textContent.trim() === label)

// 使用者正要離開時，瀏覽器也會取消下載而出現同樣的錯誤；自己重整會把人拉回來
it('頁面程式下載失敗：說明並給重新載入的按鈕，不自己重整', async () => {
  await broken()
  expect(reload).not.toHaveBeenCalled()
  expect(document.body.textContent).toContain('這一頁沒有載入成功')
  button('重新載入').click()
  expect(reload).toHaveBeenCalledWith('/broken')
})

it('網站更新過、手機上還開著舊分頁：直接用新版打開要去的那一頁', async () => {
  isOutdated.mockResolvedValue(true)
  await broken()
  expect(reload).toHaveBeenCalledWith('/broken')
})

it('瀏覽器看不懂那一頁的程式：一樣要說明，不能按了沒反應', async () => {
  await broken('Invalid regular expression: invalid group specifier name')
  expect(document.body.textContent).toContain('這一頁沒有載入成功')
})

it('直接打開網址就下載失敗：整塊說明一直留著，不會剩下空白頁', async () => {
  await visit('/broken', {
    prepare: (router) =>
      router.addRoute({
        path: '/broken',
        component: () => Promise.reject(new TypeError('Importing a module script failed.')),
      }),
  })
  expect(document.querySelector('#main [role=alert]').textContent).toContain('這一頁沒有載入成功')
  button('再試一次').click()
  expect(reload).toHaveBeenCalledWith('/broken')
})

it('斷線時按下去不重新載入，免得變成瀏覽器的錯誤頁', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  await broken()
  button('重新載入').click()
  await settle()
  expect(reload).not.toHaveBeenCalled()
  expect(document.body.textContent).toContain('這一頁沒有載入成功')
})

it('換頁直接到頂端，不慢慢滑', async () => {
  const router = await visit('/nope')
  const scroll = vi.fn()
  vi.stubGlobal('scrollTo', scroll)
  await router.push('/beans')
  await settle()
  expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 0, behavior: 'instant' }))
})
