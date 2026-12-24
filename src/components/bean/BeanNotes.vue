<script setup>
/** 風味描述，用頓號隔開。只在頓號後面換行，不把「小番茄」拆成兩半 */
defineProps({ notes: { type: Array, required: true } })
</script>

<!-- prettier-ignore -->
<template>
  <span><span v-for="(note, i) in notes" :key="note" class="inline-block">{{ note }}{{ i < notes.length - 1 ? '、' : '' }}</span></span>
</template>
