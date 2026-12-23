<script setup>
import BeanCard from './BeanCard.vue'

/** 圖鑑格線。beans 是空的又在載入時，先排好空白的格子。 */
defineProps({
  beans: { type: Array, default: () => [] },
  placeholders: { type: Number, default: 0 },
  loading: Boolean,
})
</script>

<template>
  <ul class="grid grid-cols-2 border-t border-l border-mo lg:grid-cols-3 xl:grid-cols-4" :aria-busy="loading">
    <li
      v-for="b in beans"
      :key="b.id"
      class="border-r border-b border-mo transition-opacity"
      :class="{ 'opacity-40': loading }"
    >
      <BeanCard :bean="b" />
    </li>
    <template v-if="!beans.length">
      <li
        v-for="i in placeholders"
        :key="i"
        class="border-r border-b border-mo p-2 md:p-3"
        aria-hidden="true"
      >
        <div class="blank aspect-[34/40]"><i :style="{ animationDelay: `${(i % 4) * 0.12}s` }" /></div>
        <div class="mt-4 h-5 w-2/3 bg-paper-dim" />
        <div class="mt-3 mb-16 h-4 w-1/2 bg-paper-dim" />
      </li>
    </template>
  </ul>
</template>

<style scoped>
@layer components {
  .blank {
    position: relative;
    overflow: hidden;
    background: var(--color-paper-dim);
  }
  /* 等版的時候，墨輥先空滾 */
  .blank i {
    position: absolute;
    inset-block: 0;
    left: 0;
    width: 14%;
    background: linear-gradient(90deg, #17191d14, #17191d38 40%, #17191d14);
    animation: roll 1.5s ease-in-out infinite alternate;
  }
  @keyframes roll {
    to {
      transform: translateX(615%);
    }
  }
}
</style>
