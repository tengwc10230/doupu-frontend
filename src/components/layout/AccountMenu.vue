<script setup>
import DropMenu from '@/components/ui/DropMenu.vue'
import { useAuthStore } from '@/stores/auth'
import { useSession } from '@/composables/useSession'

const auth = useAuthStore()
const { logout } = useSession()
</script>

<template>
  <!-- 名字放不下就縮短；不到 360 寬連兩個字都放不下，改寫「帳號」 -->
  <DropMenu :label="`${auth.user.name}，我的帳號`">
    <template #button>
      <span class="max-w-[7em] min-w-0 truncate max-md:max-w-[4em] max-[359px]:hidden">{{
        auth.user.name
      }}</span>
      <span class="min-[360px]:hidden">帳號</span>
      <svg viewBox="0 0 10 6" class="w-2.5 shrink-0" aria-hidden="true">
        <path d="M0 0h10L5 6z" fill="currentColor" />
      </svg>
    </template>
    <li v-if="auth.isAdmin"><RouterLink to="/admin/products">後台管理</RouterLink></li>
    <li><RouterLink to="/orders">我的訂單</RouterLink></li>
    <li><button type="button" @click="logout">登出</button></li>
  </DropMenu>
</template>
