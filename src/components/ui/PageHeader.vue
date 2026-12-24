<script setup>
/** 安靜頁面（會員、結帳、後台）的標題列。預設插槽放右側的動作，#note 放標題下的說明。 */
defineProps({ title: { type: String, required: true } })
</script>

<template>
  <header
    class="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b-4 border-mo pt-8 pb-4 md:pt-12"
  >
    <div>
      <h1 class="text-[clamp(1.875rem,3.6vw,3.125rem)] leading-tight">{{ title }}</h1>
      <p v-if="$slots.note" class="mt-1"><slot name="note" /></p>
    </div>
    <div v-if="$slots.default" class="flex flex-wrap items-center gap-3"><slot /></div>
  </header>
</template>
