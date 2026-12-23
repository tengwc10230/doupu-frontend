import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { fail, fakeServer, json, member } from './helpers'

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

describe('登入狀態', () => {
  it('沒有 token 就是訪客，不問後端', async () => {
    const { calls } = fakeServer({})
    const auth = useAuthStore()
    await auth.restore()
    expect(auth.status).toBe('guest')
    expect(calls).toHaveLength(0)
  })

  it('登入後存 token，重新整理後用它恢復', async () => {
    const s = fakeServer({
      'POST /auth/login': () => json(200, { token: 'T1', user: member }),
      'GET /auth/me': ({ token }) => (token === 'T1' ? json(200, member) : fail(401, 'UNAUTHORIZED')),
    })
    await useAuthStore().login({ email: 'a', password: 'b' })
    setActivePinia(createPinia())
    const auth = useAuthStore()
    expect(auth.status).toBe('restoring')
    await Promise.all([auth.restore(), auth.restore()])
    expect(auth.isLoggedIn).toBe(true)
    expect(auth.user).toEqual(member)
    expect(s.count('GET /auth/me')).toBe(1)
  })

  it('token 過期：清掉並標記過期', async () => {
    localStorage.setItem('doupu.token', 'OLD')
    fakeServer({ 'GET /auth/me': () => fail(401, 'UNAUTHORIZED') })
    const auth = useAuthStore()
    await auth.restore()
    expect(auth).toMatchObject({ status: 'guest', expired: true, token: null })
    expect(localStorage.getItem('doupu.token')).toBeNull()
  })

  it('連不上後端時不登出，可以再試', async () => {
    localStorage.setItem('doupu.token', 'T1')
    const s = fakeServer({ 'GET /auth/me': () => Promise.reject(new TypeError()) })
    const auth = useAuthStore()
    await auth.restore()
    expect(auth.status).toBe('offline')
    expect(localStorage.getItem('doupu.token')).toBe('T1')
    s.routes['GET /auth/me'] = () => json(200, member)
    await auth.restore()
    expect(auth.status).toBe('member')
  })

  it('登出清空，且不算過期', async () => {
    fakeServer({ 'POST /auth/login': () => json(200, { token: 'T1', user: member }) })
    const auth = useAuthStore()
    await auth.login({})
    auth.logout()
    expect(auth).toMatchObject({ status: 'guest', user: null, token: null, expired: false })
    expect(localStorage.getItem('doupu.token')).toBeNull()
  })

  it('另一個分頁登出，這個分頁也登出', async () => {
    fakeServer({ 'POST /auth/login': () => json(200, { token: 'T1', user: member }) })
    const auth = useAuthStore()
    auth.followOtherTabs()
    await auth.login({})
    localStorage.clear()
    window.dispatchEvent(new StorageEvent('storage', { key: 'doupu.token', newValue: null }))
    expect(auth.status).toBe('guest')
    expect(auth.user).toBeNull()
  })
})
