<script setup>
/** 沒有東西可看。預設插槽放下一步可以做什麼。 */
defineProps({
  title: { type: String, required: true },
  message: { type: String, default: '' },
  /** 整頁只有它時用 h1 */
  heading: { type: String, default: 'h2' },
})
</script>

<template>
  <section class="page py-14 md:py-20">
    <div class="max-w-3xl border-y-4 border-mo py-8">
      <component :is="heading" class="text-[clamp(26px,3vw,38px)] leading-snug">{{ title }}</component>
      <p v-if="message" class="mt-2 max-w-[34em]">{{ message }}</p>
      <div v-if="$slots.default" class="mt-6 flex flex-wrap items-center gap-4"><slot /></div>
    </div>
  </section>
</template>
