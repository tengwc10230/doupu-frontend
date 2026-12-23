<script setup>
import { computed, useTemplateRef } from 'vue'
import { usePlate } from '@/composables/usePlate'
import { plateFields } from '@/press/studio'
import { FLAVORS, PROCESSES, ROASTS } from '@/lib/labels'

/**
 * 一支豆子的圖版，由商品資料畫成，同一支永遠同一張。寬度跟著容器，ratio 決定高度。
 * print：看得到時四色套印（只用在選豆和商品頁首次出現），否則直接顯示成品。
 * 旁邊已經寫了豆名就加 decorative，報讀時略過。
 */
const props = defineProps({
  bean: { type: Object, required: true }, // 需要 id、country、name、roast、flavor、process
  ratio: { type: String, default: '34 / 40' },
  print: Boolean,
  decorative: Boolean,
})
const canvas = useTemplateRef('canvas')
usePlate(canvas, () => ({ type: 'bean', bean: plateFields(props.bean) }), { print: () => props.print })

const alt = computed(() => {
  const b = props.bean
  return `${b.country} ${b.name}的圖版：山是${b.country}，天色是${ROASTS[b.roast].label}，天空刻線是${PROCESSES[b.process].label}，枝頭是${FLAVORS[b.flavor].label}`
})
</script>

<template>
  <canvas
    ref="canvas"
    class="block w-full bg-paper-dim"
    :style="{ aspectRatio: ratio }"
    :role="decorative ? undefined : 'img'"
    :aria-label="decorative ? undefined : alt"
    :aria-hidden="decorative || undefined"
  />
</template>
