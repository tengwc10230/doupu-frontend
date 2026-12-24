<script setup>
import { computed, useTemplateRef } from 'vue'
import { usePlate } from '@/composables/usePlate'
import { skyOf } from '@/press/sky'

/**
 * 小縮圖（48–96px），簡化畫法。旁邊一定要有豆名，所以報讀時略過。
 * 訂單明細沒有獨立的國家欄位，只有「國家 豆名」：直接傳 item，會從名稱取國家。
 */
const props = defineProps({
  bean: { type: Object, required: true },
  size: { type: Number, default: 72 },
})
const canvas = useTemplateRef('canvas')
const drawn = computed(() => {
  const b = props.bean
  return {
    id: b.id ?? b.productId ?? 0,
    country: b.country ?? String(b.name).split(' ')[0],
    roast: b.roast,
    flavor: b.flavor,
    process: b.process ?? 'washed',
    notes: b.notes,
  }
})
usePlate(canvas, () => ({ type: 'thumb', bean: drawn.value }))
</script>

<template>
  <canvas
    ref="canvas"
    class="block shrink-0 border border-mo bg-paper-dim"
    :style="{ width: `${size}px`, height: `${Math.round(size * 1.15)}px`, background: skyOf(bean) }"
    aria-hidden="true"
  />
</template>
