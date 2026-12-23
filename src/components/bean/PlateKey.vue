<script setup>
import { useTemplateRef } from 'vue'
import { usePlate } from '@/composables/usePlate'

/** 凡例的小版，一次示範一層。kind: origin（value 是國名）｜roast｜process｜flavor */
const props = defineProps({
  kind: { type: String, required: true },
  value: { type: String, required: true },
  ratio: { type: String, default: '3 / 2' },
})
const canvas = useTemplateRef('canvas')
usePlate(canvas, () => ({ type: 'key', kind: props.kind, value: props.value }))
</script>

<template>
  <canvas ref="canvas" class="block w-full bg-paper-dim" :style="{ aspectRatio: ratio }" aria-hidden="true" />
</template>
