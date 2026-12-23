<script setup>
defineProps({ name: { type: String, required: true }, code: { type: String, required: true } })
</script>

<template>
  <section class="border-b border-mo py-8">
    <h2 class="text-[22px]">{{ name }}</h2>
    <code class="mb-5 block font-text text-[15px] break-words text-mo-soft">{{ code }}</code>
    <slot />
  </section>
</template>
