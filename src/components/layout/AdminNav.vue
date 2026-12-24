<script setup>
import { useRoute } from 'vue-router'

const route = useRoute()
const links = [
  { to: '/admin/products', label: '商品' },
  { to: '/admin/orders', label: '訂單' },
]
// 新增、編輯、明細不是巢狀路由，RouterLink 不會自己亮，所以比對開頭
const isCurrent = (to) => route.path.startsWith(to)
</script>

<template>
  <nav data-under-header aria-label="後台" class="on-ink bg-mo text-paper">
    <div class="flex min-h-12 items-center gap-6 px-gutter">
      <span class="font-display font-black">後台</span>
      <RouterLink v-for="l in links" :key="l.to" :to="l.to" :class="{ current: isCurrent(l.to) }">{{
        l.label
      }}</RouterLink>
    </div>
  </nav>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  a {
    @apply inline-flex min-h-12 items-center border-y-3 border-transparent px-2 hover:underline;
  }
  .current {
    @apply border-b-huang;
  }
}
</style>
