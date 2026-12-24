<script setup>
import FirstPull from './FirstPull.vue'

/**
 * 沒有東西可看：左邊說明和下一步，右邊一張圖版。
 * 預設插槽放下一步可以做什麼；#plate 可換掉圖版，預設是只印了一色的試印。
 */
defineProps({
  title: { type: String, required: true },
  message: { type: String, default: '' },
  /** 整頁只有它時用 h1 */
  heading: { type: String, default: 'h2' },
})
</script>

<template>
  <section class="page">
    <div class="grid border-b-4 border-mo md:grid-cols-2">
      <div class="py-10 md:self-center md:py-16 md:pr-12">
        <component :is="heading" class="text-[clamp(1.75rem,3.4vw,2.875rem)] leading-snug text-balance">{{
          title
        }}</component>
        <p v-if="message" class="mt-3 max-w-[28em]">{{ message }}</p>
        <div v-if="$slots.default" class="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3"><slot /></div>
      </div>
      <div class="grid content-center border-mo py-5 max-md:border-t md:border-l md:pl-5">
        <slot name="plate"><FirstPull :strip="heading !== 'h1'" /></slot>
      </div>
    </div>
  </section>
</template>
