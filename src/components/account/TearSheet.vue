<script setup>
/** 訂購單：左邊是內容，右邊是沿著齒孔撕下來的存根。購物車、結帳、訂單明細共用。 */
defineProps({ stubLabel: { type: String, required: true } })
</script>

<template>
  <div class="sheet">
    <div class="min-w-0"><slot /></div>
    <aside :aria-label="stubLabel" class="stub"><slot name="stub" /></aside>
  </div>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  .stub {
    --hole: radial-gradient(circle, var(--color-mo) 2px, transparent 2.6px);
    @apply pt-9 pb-6;
    background: var(--hole) center top / 12px 12px repeat-x;
  }
  @media (width >= 64rem) {
    .sheet {
      @apply grid grid-cols-[minmax(0,1fr)_23rem] gap-x-8;
    }
    .stub {
      @apply pt-6 pl-10;
      background: var(--hole) left top / 12px 12px repeat-y;
    }
  }
}
</style>
