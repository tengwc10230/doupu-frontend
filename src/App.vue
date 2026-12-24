<script setup>
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SiteHeader from '@/components/layout/SiteHeader.vue'
import SiteFooter from '@/components/layout/SiteFooter.vue'
import AdminNav from '@/components/layout/AdminNav.vue'
import ToastHost from '@/components/ui/ToastHost.vue'
import ConfirmHost from '@/components/ui/ConfirmHost.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import { useFreshCart } from '@/composables/useFreshCart'
import { useSession } from '@/composables/useSession'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import { FAILED, failedPage, openAgain } from '@/router/recover'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const toast = useToastStore()
const { afterLogin } = useSession()

// 別的分頁改了購物車，頁首的包數要跟著變；結帳頁自己會讀
useFreshCart(
  () => {},
  () => route.name === 'checkout',
)

/** 這一頁現在能不能看。路由守衛只擋訪客，其餘在這裡，登入狀態中途改變也會跟著變。 */
const gate = computed(() => {
  const { guest, member, either } = route.meta
  if ((guest || either) && auth.status === 'restoring') return 'restoring'
  if ((member || either) && auth.status === 'offline') return 'offline'
  if (!member) return 'open'
  if (!auth.isLoggedIn) return 'restoring' // 訪客馬上會被下面帶走，不能說成沒有權限
  return route.meta.admin && !auth.isAdmin ? 'forbidden' : 'open'
})

// 登入過期，或在別的分頁登出
watch(
  () => auth.status,
  (status, before) => {
    if (status !== 'guest' || before === 'guest' || !auth.expired) return
    toast.show('登入已過期，請重新登入。')
    // 會員的豆子要登入才看得到，不能讓人以為購物車空了
    if (route.meta.either) router.replace({ name: 'login', query: { redirect: route.fullPath } })
  },
)
// 下面兩個看的是「人停在不該停的頁」這個結果，不是變化的那一刻：換頁途中才變的，換完頁也要帶走
watch(
  () => Boolean(route.meta.guest) && auth.isLoggedIn,
  (done) => done && afterLogin(),
)
watch(
  () => Boolean(route.meta.member) && auth.status === 'guest',
  (stranded) => {
    if (!stranded) return
    router.replace(auth.expired ? { name: 'login', query: { redirect: route.fullPath } } : '/')
  },
)
</script>

<template>
  <a
    href="#main"
    class="z-50 bg-mo px-4 py-2 text-paper not-focus:sr-only focus:fixed focus:top-3 focus:left-3"
    @click.prevent="$refs.main.focus()"
    >跳到主要內容</a
  >
  <div class="flex min-h-svh flex-col">
    <SiteHeader />
    <!-- 至少一個畫面高：頁面還在載入時，頁尾不會先露出來又被推走 -->
    <main id="main" ref="main" tabindex="-1" class="min-h-[calc(100svh-60px)] flex-1 outline-none">
      <ErrorState
        v-if="failedPage"
        heading="h1"
        title="這一頁沒有打開"
        :message="FAILED"
        @retry="openAgain(router, failedPage)"
      />
      <AdminNav v-if="route.meta.admin && gate === 'open'" />
      <!-- 換人登入時整頁重建，不留前一人的資料 -->
      <RouterView
        v-if="gate === 'open'"
        :key="route.meta.member || route.meta.either ? (auth.user?.id ?? 'guest') : 'public'"
      />
      <LoadingState v-else-if="gate === 'restoring'" label="正在確認登入狀態" />
      <ErrorState
        v-else-if="gate === 'offline'"
        heading="h1"
        title="還不能確認你的登入狀態"
        message="連不上伺服器。你沒有被登出，連線恢復後按一下重試。"
        @retry="auth.restore()"
      />
      <EmptyState v-else heading="h1" title="這一頁只有店主能看" message="你登入的帳號沒有管理權限。">
        <RouterLink to="/" class="link">回首頁</RouterLink>
      </EmptyState>
    </main>
    <SiteFooter />
  </div>
  <ToastHost />
  <ConfirmHost />
</template>
