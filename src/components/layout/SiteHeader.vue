<script setup>
import { useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import DropMenu from '@/components/ui/DropMenu.vue'
import { useAwayBar } from '@/composables/useAwayBar'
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
const bar = useTemplateRef('bar')
const { away, over } = useAwayBar(bar, () => !bar.value.querySelector('details[open]'))
const PLACES = [
  { to: '/beans', label: '找豆子' },
  { to: '/#new', label: '最新上架' },
  { to: '/#legend', label: '怎麼看圖' },
]
</script>

<template>
  <!-- 後台有自己的固定列，頁首就不跟著捲 -->
  <header
    ref="bar"
    data-top-bar
    :data-away="away"
    class="bar bg-paper"
    :class="{ 'sticky top-0 z-30': !route.meta.admin, stuck: !route.meta.admin, over }"
  >
    <nav
      aria-label="主選單"
      class="flex min-h-14 flex-wrap items-center gap-x-4 px-gutter max-[359px]:gap-x-2.5 md:min-h-15 md:gap-x-9"
    >
      <RouterLink to="/" class="font-display text-[1.625rem] leading-none font-black" aria-label="豆譜首頁"
        >豆譜</RouterLink
      >
      <DropMenu label="選單" side="left" class="md:hidden">
        <template #button>
          <svg viewBox="0 0 20 14" class="w-5.5 stroke-current stroke-2" aria-hidden="true">
            <path d="M0 1h20M0 7h20M0 13h20" />
          </svg>
          <span class="max-[389px]:sr-only">選單</span>
        </template>
        <li v-for="p in PLACES" :key="p.to">
          <RouterLink :to="p.to">{{ p.label }}</RouterLink>
        </li>
      </DropMenu>
      <RouterLink v-for="p in PLACES" :key="p.to" :to="p.to" class="item max-md:hidden">{{
        p.label
      }}</RouterLink>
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
  .stuck {
    transition: transform 0.28s cubic-bezier(0.2, 0.7, 0.2, 1);
  }
  .stuck.over {
    box-shadow: 0 2px 0 var(--color-mo);
  }
  .stuck[data-away='true']:not(:focus-within) {
    transform: translateY(-100%);
  }
  nav > a {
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
