<script setup>
import { computed } from 'vue'
import { ROASTS } from '@/lib/labels'

/** 含品名的一段字：「｜淺焙」和前面那個詞不拆開，「｜」也就不會落在行首。 */
const props = defineProps({ text: { type: String, required: true } })
// 詞太長時只留最後 6 個字在一起，窄畫面才放得下
const roasts = Object.values(ROASTS).map((r) => r.label)
const KEEP = new RegExp(`([^\\s｜]{1,6}｜(?:${roasts.join('|')}))`)
const parts = computed(() => props.text.split(KEEP)) // 單數位是要留在一起的
</script>

<template>
  <template v-for="(part, i) in parts" :key="i"
    ><span v-if="i % 2" class="whitespace-nowrap">{{ part }}</span
    ><template v-else>{{ part }}</template></template
  >
</template>
