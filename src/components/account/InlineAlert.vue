<script setup>
/** 留在原地的錯誤說明；給 message 才出現，報讀軟體會念出來 */
defineProps({ message: { type: String, default: '' } })
</script>

<template>
  <div role="alert">
    <div v-if="message || $slots.default" class="border-l-8 border-zhu bg-white px-4 py-3">
      <slot>{{ message }}</slot>
    </div>
  </div>
</template>
