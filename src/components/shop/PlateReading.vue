<script setup>
import { computed } from 'vue'
import PlateKey from '@/components/bean/PlateKey.vue'
import { FLAVORS, PROCESSES, ROASTS } from '@/lib/labels'
import { pickMotifs } from '@/press/flavors'

/** 這張圖版怎麼讀：前景畫了什麼味道，再把後面四層拆開，各說一件事 */
const props = defineProps({ bean: { type: Object, required: true } })
const front = computed(() => pickMotifs(props.bean.notes).map((m) => m.note))
const layers = computed(() => {
  const { country, roast, process, flavor } = props.bean
  return [
    { kind: 'origin', value: country, name: '山', title: country, say: '產地。每個國家有自己的山形。' },
    {
      kind: 'roast',
      value: roast,
      name: '天色',
      title: ROASTS[roast].label,
      say: `烘焙度。${ROASTS[roast].say}。`,
    },
    {
      kind: 'process',
      value: process,
      name: '刻線',
      title: PROCESSES[process].label,
      say: `處理法。${PROCESSES[process].say}。`,
    },
    {
      kind: 'flavor',
      value: flavor,
      name: '枝頭',
      title: FLAVORS[flavor].label,
      say: `風味。${FLAVORS[flavor].say}。`,
    },
  ]
})
</script>

<template>
  <section aria-labelledby="reading-title">
    <h2 id="reading-title" class="text-[clamp(1.625rem,3vw,2.5rem)] leading-tight">這張圖版怎麼讀</h2>
    <p v-if="front.length" class="mt-3 md:mt-4">
      <span class="inline-block">最前面畫的是{{ front.join('和') }}，</span
      ><span class="inline-block">這支豆子喝起來的味道。</span>
    </p>
    <dl class="mt-5 grid grid-cols-2 border-t-4 border-b border-mo md:mt-7 lg:grid-cols-4">
      <div v-for="l in layers" :key="l.kind" class="layer">
        <PlateKey :kind="l.kind" :value="l.value" ratio="3 / 2" />
        <dt class="mt-3 text-[1rem]">{{ l.name }}</dt>
        <dd>
          <strong class="block text-[clamp(1.3125rem,2vw,1.75rem)] leading-snug">{{ l.title }}</strong>
          <span class="mt-1 block text-[1rem] leading-relaxed md:text-[1.0625rem]">{{ l.say }}</span>
        </dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .layer {
    @apply border-mo p-2 pb-5 md:p-3 md:pb-7;
  }
  .layer:nth-child(even) {
    @apply border-l;
  }
  .layer:nth-child(n + 3) {
    @apply border-t lg:border-t-0;
  }
  .layer:nth-child(3) {
    @apply lg:border-l;
  }
}
</style>
