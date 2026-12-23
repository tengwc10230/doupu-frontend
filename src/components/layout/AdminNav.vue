<template>
  <nav aria-label="後台" class="on-ink bg-mo text-paper">
    <div class="flex min-h-12 items-center gap-6 px-gutter">
      <span class="font-display font-black">後台</span>
      <RouterLink to="/admin/products">商品</RouterLink>
      <RouterLink to="/admin/orders">訂單</RouterLink>
    </div>
  </nav>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  a {
    @apply inline-flex min-h-12 items-center border-y-3 border-transparent px-2 hover:underline;
  }
  .router-link-active {
    @apply border-b-huang;
  }
}
</style>
