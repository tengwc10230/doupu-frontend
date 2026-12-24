import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { useToastStore } from '@/stores/toast'
import { safePath } from '@/lib/safePath'

let leaving = null // 正在離開登入頁

/** 登入、註冊、登出，以及它們之後該發生的事。頁面只要處理表單和錯誤。 */
export function useSession() {
  const route = useRoute()
  const router = useRouter()
  const auth = useAuthStore()
  const cart = useCartStore()
  const toast = useToastStore()

  /**
   * 加入購物車，沒登入也可以。
   * item：{ variantId, productId, quantity, label }，label 是給人看的品名，例如「衣索比亞 耶加雪菲｜淺焙，半磅」。
   * 回傳 true 已加入、false 沒加入（原因已用提示訊息說明，或登入過期、已轉去登入）。
   */
  async function addToCart(item) {
    const { variantId, productId, quantity, label } = item
    if (auth.status === 'restoring') await auth.restore()
    const wasMember = auth.status !== 'guest'
    const returnTo = route.fullPath
    const failed = (e) => {
      const had = cart.items.find((i) => i.variantId === variantId)?.quantity
      const retry = e.isNetwork && { label: '再試一次', run: () => addToCart(item) }
      const why = e.status === 409 && had ? `${e.message}（購物車裡已經有 ${had} 包）` : e.message
      toast.error(`沒有加入購物車：${why}`, retry ? { action: retry } : {})
      return false
    }
    try {
      await cart.add(variantId, quantity, productId)
      toast.success('已加入購物車', { detail: label, action: { label: '看購物車', to: '/cart' } })
      return true
    } catch (e) {
      if (wasMember && auth.status === 'guest') {
        if (!auth.expired) return false // 自己登出的
        // 送出時才發現登入過期：先放在訪客購物車，登入後就會合併
        await cart.add(variantId, quantity, productId).catch(failed)
        router.push({ name: 'login', query: { redirect: returnTo } })
        return false
      }
      // 加入是累加，不確定有沒有成功時不能直接請人重試
      if (!e.unsure) return failed(e)
      toast.error(`不確定有沒有加入：${e.message}請先看購物車。`, {
        detail: label,
        action: { label: '看購物車', to: '/cart' },
      })
      return false
    }
  }

  /** 自己送出表單和 App 發現「已登入還停在登入頁」都會叫它，同時叫只做一次 */
  function afterLogin() {
    return (leaving ??= leave().finally(() => (leaving = null)))
  }
  async function leave() {
    await cart.whenMerged()
    const home = auth.isAdmin ? '/admin/products' : '/'
    if (!route.meta.guest) return // 等的時候已經去別頁了，不把人拉走
    // 已經登入了；下一頁下載失敗由 router/recover 說明，不能讓表單以為登入失敗
    await router.replace(safePath(route.query.redirect) ?? home).catch(() => {})
  }

  /** 失敗時丟 ApiError，頁面自己顯示 message 和 fields */
  async function login(credentials) {
    await auth.login(credentials)
    await afterLogin()
  }
  async function register(input) {
    await auth.register(input)
    await afterLogin()
  }

  async function logout() {
    cart.forgetGuest()
    auth.logout()
    await router.push('/').catch(() => {})
    toast.show('已登出。')
  }

  return { login, register, logout, addToCart, afterLogin }
}
