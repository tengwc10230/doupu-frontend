<script setup>
import { onMounted, useTemplateRef } from 'vue'
import { PAPER } from '@/press/ink'
import { order } from '@/press/studio'

/** 只印了一色的試印：沒有內容的地方用它，表示這一頁還沒印完。純裝飾。 */
const INK = 2
const props = defineProps({
  /** 橫幅，給一塊內容用；預設是整頁用的大張 */
  strip: Boolean,
})
const [w, h, scale] = props.strip ? [688, 300, 2] : [688, 516, 2]
const bean = { id: 4, country: '瓜地馬拉', roast: 'medium', flavor: 'floral_fruity', process: 'washed' }
const canvas = useTemplateRef('canvas')

onMounted(async () => {
  const plates = await order({ type: 'bean', bean, w, h, scale, separate: true })
  const c = canvas.value?.getContext('2d')
  if (!c) return
  c.fillStyle = PAPER
  c.fillRect(0, 0, w * scale, h * scale)
  c.globalCompositeOperation = 'multiply'
  c.drawImage(plates[INK], 0, 0)
})
</script>

<template>
  <canvas
    ref="canvas"
    :width="w * scale"
    :height="h * scale"
    class="block w-full bg-paper-dim"
    aria-hidden="true"
  />
</template>
