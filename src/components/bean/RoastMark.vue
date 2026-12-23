<script setup>
/** 烘焙度記號：三條線，烘得越深線越粗。旁邊要有文字，所以報讀時略過。 */
defineProps({ roast: { type: String, required: true } })
</script>

<template>
  <span
    class="inline-block h-[1.2em] w-[2.3em] shrink-0"
    :style="{
      '--w': { light: '1px', medium: '2.2px', dark: '4px' }[roast],
      background: 'repeating-linear-gradient(currentColor 0 var(--w), transparent var(--w) 0.3em)',
    }"
    aria-hidden="true"
  />
</template>
