<script setup>
/** 整塊內容載入中：四支色輥依序滾過 */
defineProps({ label: { type: String, default: '載入中' } })
</script>

<template>
  <div role="status" class="page flex flex-col items-center gap-5 py-24">
    <div class="grid w-52 gap-1.5" aria-hidden="true">
      <span v-for="ink in ['bg-huang', 'bg-zhu', 'bg-qing', 'bg-mo']" :key="ink" class="h-2.5" :class="ink" />
    </div>
    <p>{{ label }}</p>
  </div>
</template>

<style scoped>
@layer components {
  span {
    transform-origin: left;
    animation: ink 1.8s cubic-bezier(0.6, 0, 0.3, 1) infinite;
  }
  span:nth-child(2) {
    animation-delay: 0.14s;
  }
  span:nth-child(3) {
    animation-delay: 0.28s;
  }
  span:nth-child(4) {
    animation-delay: 0.42s;
  }
  @keyframes ink {
    0% {
      transform: scaleX(0);
    }
    45%,
    60% {
      transform: scaleX(1);
      transform-origin: left;
    }
    61% {
      transform-origin: right;
    }
    100% {
      transform: scaleX(0);
      transform-origin: right;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    span {
      animation: none;
    }
  }
}
</style>
