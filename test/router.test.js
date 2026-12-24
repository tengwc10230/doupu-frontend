import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fakeServer, json } from './helpers'
import { settle, visit } from './page'
import { reload } from '@/lib/reload'

vi.mock('@/lib/reload', () => ({ reload: vi.fn() }))

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  reload.mockClear()
  fakeServer({
    'GET /products': () =>
      json(200, { items: [], pageInfo: { page: 1, pageSize: 12, total: 0, totalPages: 0 } }),
  })
})
afterEach(() => vi.restoreAllMocks())

const broken = async () => {
  const router = await visit('/nope')
  router.addRoute({
    path: '/broken',
    component: () => Promise.reject(new TypeError('Failed to fetch dynamically imported module')),
  })
  await router.push('/broken').catch(() => {})
  await settle()
}

it('頁面程式下載失敗：直接重新載入那一頁', async () => {
  await broken()
  expect(reload).toHaveBeenCalledWith('/broken')
})

it('剛重新載入過還是失敗，就不再重來，改用文字說明', async () => {
  await broken()
  await broken()
  expect(reload).toHaveBeenCalledTimes(1)
  expect(document.body.textContent).toContain('這一頁沒有載入成功')
})

it('斷線時不重新載入，免得變成瀏覽器的錯誤頁', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  await broken()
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
