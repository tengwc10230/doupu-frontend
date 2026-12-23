<script setup>
import BeanText from '@/components/bean/BeanText.vue'
import { ROASTS } from '@/lib/labels'

/** 品名｜烘焙度，給只有「國家 豆名」和烘焙度的地方用。換行規則在 BeanText。 */
defineProps({
  name: { type: String, required: true },
  roast: { type: String, required: true },
})
</script>

<template>
  <span><BeanText :text="`${name}｜${ROASTS[roast].label}`" /></span>
</template>
