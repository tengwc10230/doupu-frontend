<script setup>
import { computed } from 'vue'
import { ROASTS } from '@/lib/labels'

/**
 * 品名｜烘焙度。最後一個詞和「｜淺焙」綁在一起換行，烘焙度才不會斷開或落單在行首。
 * 詞太長就只綁最後一個字，免得窄欄放不下。
 */
const props = defineProps({
  name: { type: String, required: true },
  roast: { type: String, required: true },
})
const LONGEST = 5
const cut = computed(() => {
  const chars = [...props.name]
  const word = chars.length - 1 - chars.lastIndexOf(' ')
  const at = chars.length - (word <= LONGEST ? word : 1)
  return [chars.slice(0, at).join(''), chars.slice(at).join('')]
})
</script>

<template>
  <span
    >{{ cut[0] }}<span class="whitespace-nowrap">{{ cut[1] }}｜{{ ROASTS[roast].label }}</span></span
  >
</template>
