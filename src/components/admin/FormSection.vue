<script setup>
/** 表單的一段：左邊段名，右邊欄位 */
defineProps({ title: { type: String, required: true }, note: { type: String, default: '' } })
</script>

<template>
  <section class="grid gap-x-8 gap-y-4 border-b border-mo py-7 md:grid-cols-[8.5rem_minmax(0,1fr)]">
    <div>
      <h2 class="text-[1.5rem] leading-tight">{{ title }}</h2>
      <p v-if="note" class="mt-1 text-[0.92em] leading-snug text-mo-soft">{{ note }}</p>
    </div>
    <div class="grid min-w-0 content-start gap-5"><slot /></div>
  </section>
</template>
