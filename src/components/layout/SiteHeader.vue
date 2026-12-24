<script setup>
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import AccountMenu from './AccountMenu.vue'

const route = useRoute()
const auth = useAuthStore()
const cart = useCartStore()
const loginLink = () => ({
  name: 'login',
  query: route.meta.guest ? route.query : route.path === '/' ? {} : { redirect: route.fullPath },
})
</script>

<template>
  <header data-top-bar>
    <nav
      aria-label="主選單"
      class="flex min-h-14 flex-wrap items-center gap-x-4 px-gutter max-[359px]:gap-x-2.5 md:min-h-15 md:gap-x-9"
    >
      <RouterLink to="/" class="font-display text-[1.625rem] leading-none font-black" aria-label="豆譜首頁"
        >豆譜</RouterLink
      >
      <RouterLink to="/beans" class="item">找豆子</RouterLink>
      <RouterLink to="/#new" class="item max-md:hidden">最新上架</RouterLink>
      <RouterLink to="/#legend" class="item max-md:hidden">怎麼看圖</RouterLink>
      <span class="flex-1" />
      <AccountMenu v-if="auth.isLoggedIn" />
      <RouterLink v-else-if="auth.status === 'guest'" :to="loginLink()" class="item">登入</RouterLink>
      <RouterLink to="/cart" class="item cart" :aria-label="`購物車，${cart.count} 包`">
        <span>購物車</span>
        <b :key="cart.count" class="count" :class="cart.count ? 'bg-zhu-field text-white' : 'bg-paper-dim'">{{
          cart.count
        }}</b>
      </RouterLink>
    </nav>
  </header>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  a {
    @apply inline-flex min-h-11 shrink-0 items-center whitespace-nowrap;
  }
  /* 購物車只有字畫底線，數量不畫 */
  .item:not(.cart),
  .cart > span {
    @apply decoration-2 underline-offset-[6px];
  }
  .item:not(.cart):hover,
  .cart:hover > span,
  .router-link-exact-active.item:not(.cart, [href*='#']),
  .router-link-exact-active.cart > span {
    @apply underline;
  }
  .count {
    @apply ml-2 min-w-6.5 px-1.5 max-[359px]:ml-1 text-center text-[1.0625rem] leading-6.5;
    animation: stamp 0.28s cubic-bezier(0.2, 0.9, 0.3, 1);
  }
  @keyframes stamp {
    from {
      transform: scale(1.5) rotate(-8deg);
    }
  }
}
</style>
