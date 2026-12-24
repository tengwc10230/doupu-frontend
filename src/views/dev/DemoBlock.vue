<script setup>
defineProps({ name: { type: String, required: true }, code: { type: String, required: true } })
</script>

<template>
  <section class="border-b border-mo py-8">
    <h2 class="text-[1.375rem]">{{ name }}</h2>
    <code class="mb-5 block font-text text-[0.9375rem] break-words text-mo-soft">{{ code }}</code>
    <slot />
  </section>
</template>
