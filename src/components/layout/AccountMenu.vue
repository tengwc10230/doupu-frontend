<script setup>
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useSession } from '@/composables/useSession'

const auth = useAuthStore()
const { logout } = useSession()
const route = useRoute()
const menu = ref(null)

const close = () => menu.value && (menu.value.open = false)
watch(() => route.fullPath, close)

function onEscape() {
  if (!menu.value.open) return
  close()
  menu.value.querySelector('summary').focus()
}
const onFocusOut = (e) => menu.value?.contains(e.relatedTarget) || close() // 登出時選單先消失，才輪到失去焦點
</script>

<template>
  <!-- 名字放不下就縮短；不到 360 寬連兩個字都放不下，改寫「帳號」 -->
  <details ref="menu" class="relative min-w-0" @keydown.esc="onEscape" @focusout="onFocusOut">
    <summary
      class="flex min-h-11 list-none items-center gap-1.5 whitespace-nowrap max-[359px]:gap-1 [&::-webkit-details-marker]:hidden"
      :aria-label="`${auth.user.name}，我的帳號`"
    >
      <span class="max-w-[7em] min-w-0 truncate max-md:max-w-[4em] max-[359px]:hidden">{{
        auth.user.name
      }}</span>
      <span class="min-[360px]:hidden">帳號</span>
      <svg viewBox="0 0 10 6" class="w-2.5 shrink-0" aria-hidden="true">
        <path d="M0 0h10L5 6z" fill="currentColor" />
      </svg>
    </summary>
    <!-- tabindex 讓滑鼠點選單空白處時不會被當成離開 -->
    <ul tabindex="-1" class="absolute right-0 z-30 mt-1 w-44 border-2 border-mo bg-paper outline-none">
      <li v-if="auth.isAdmin"><RouterLink to="/admin/products" class="row">後台管理</RouterLink></li>
      <li><RouterLink to="/orders" class="row">我的訂單</RouterLink></li>
      <li><button type="button" class="row" @click="logout">登出</button></li>
    </ul>
  </details>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  .row {
    @apply flex min-h-12 w-full items-center px-4 hover:bg-mo hover:text-paper;
  }
  li + li {
    @apply border-t border-mo;
  }
}
</style>
