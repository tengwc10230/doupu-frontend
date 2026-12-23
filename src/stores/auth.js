import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { api, connectSession } from '@/lib/api'
import { local } from '@/lib/storage'

const KEY = 'doupu.token'

/**
 * 登入狀態。只把 token 存在 localStorage；會員資料每次都向後端要，角色也以後端為準。
 *
 * status：
 * - restoring 有 token，正在問後端是誰
 * - guest     沒登入
 * - member    已登入（user 有值，管理員也是）
 * - offline   有 token 但連不上後端，先不登出，等重試
 */
export const useAuthStore = defineStore('auth', () => {
  const token = ref(local.read(KEY))
  const user = ref(null)
  const status = ref(token.value ? 'restoring' : 'guest')
  /** 最近一次離開登入狀態是不是因為過期；登入頁可以用來說明 */
  const expired = ref(false)
  let restoring = null

  const isLoggedIn = computed(() => status.value === 'member')
  const isAdmin = computed(() => user.value?.role === 'admin')

  function setSession(session) {
    token.value = session.token
    user.value = session.user
    status.value = 'member'
    expired.value = false
    local.write(KEY, session.token)
  }

  function clear() {
    token.value = null
    user.value = null
    status.value = 'guest'
    local.write(KEY, null)
  }

  /** 用現有的 token 恢復登入。同時呼叫多次只會問一次。不會丟錯。 */
  function restore() {
    if (!token.value || status.value === 'member') return Promise.resolve()
    status.value = 'restoring'
    restoring ??= ask(token.value).finally(() => (restoring = null))
    return restoring
  }

  async function ask(asked) {
    try {
      const me = await api.get('/auth/me')
      if (token.value !== asked) return
      user.value = me
      status.value = 'member'
    } catch {
      // 401 已經由 onExpired 清掉；其他錯誤保留 token
      if (token.value === asked) status.value = 'offline'
    }
  }

  async function login(credentials) {
    setSession(await api.post('/auth/login', credentials, { auth: false }))
  }

  async function register(input) {
    setSession(await api.post('/auth/register', input, { auth: false }))
  }

  /** 後端沒有登出 API：丟掉 token、清空狀態就是登出 */
  function logout() {
    expired.value = false
    clear()
  }

  connectSession({
    getToken: () => token.value,
    onExpired: () => {
      expired.value = true
      clear()
    },
  })

  /** 另一個分頁登入、登出或換人時，這個分頁跟著換 */
  function followOtherTabs() {
    window.addEventListener('storage', (e) => {
      if (e.key !== KEY && e.key !== null) return
      const next = local.read(KEY)
      if (next === token.value) return
      expired.value = false
      token.value = next
      user.value = null
      status.value = next ? 'restoring' : 'guest'
      restoring = null
      restore()
    })
  }

  return {
    token,
    user,
    status,
    expired,
    isLoggedIn,
    isAdmin,
    login,
    register,
    logout,
    restore,
    followOtherTabs,
  }
})
