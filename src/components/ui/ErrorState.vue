<script setup>
import AppButton from './AppButton.vue'

/** 整塊內容讀不到。傳 ApiError 的 message；按重試會發出 retry。 */
defineProps({
  title: { type: String, default: '這一塊沒印出來' },
  message: { type: String, default: '伺服器出了問題，請稍後再試。' },
  loading: Boolean,
  /** 整頁只有它時用 h1 */
  heading: { type: String, default: 'h2' },
})
defineEmits(['retry'])
</script>

<template>
  <section role="alert" class="page py-14 md:py-20">
    <div class="grid max-w-3xl grid-cols-[auto_1fr] border-y-4 border-mo">
      <!-- 套歪的色版 -->
      <svg
        viewBox="0 0 60 100"
        class="h-full max-h-56 w-14 self-stretch md:w-24"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <g style="mix-blend-mode: multiply">
          <path d="M0 0h44v88H0z" fill="#f4b60d" />
          <path d="M8 7h44v88H8z" fill="#dd3a22" style="mix-blend-mode: multiply" />
          <path d="M14 0h40v100H20z" fill="#1d6c86" style="mix-blend-mode: multiply" />
        </g>
      </svg>
      <div class="py-8 pl-6">
        <component :is="heading" class="text-[clamp(1.625rem,3vw,2.375rem)] leading-snug">{{
          title
        }}</component>
        <p class="mt-2">{{ message }}</p>
        <div class="mt-6 flex flex-wrap items-center gap-4">
          <AppButton :loading="loading" @click="$emit('retry')">再試一次</AppButton>
          <slot />
        </div>
      </div>
    </div>
  </section>
</template>
