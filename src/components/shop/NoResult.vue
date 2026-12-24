<script setup>
import BeanNotes from '@/components/bean/BeanNotes.vue'
import { computed } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import BeanPlate from '@/components/bean/BeanPlate.vue'
import { useCatalog } from '@/composables/useCatalog'
import { nearest } from '@/lib/beans'
import { FLAVORS, ROASTS } from '@/lib/labels'
import { price } from '@/lib/format'

/** 查無結果：說清楚少了什麼，再給一支有貨的鄰近選項 */
const props = defineProps({ filters: { type: Object, required: true } })
defineEmits(['clear'])
const { beans } = useCatalog()

const asked = computed(() => {
  const { q, roast, flavor } = props.filters
  const kind = [roast.map((r) => ROASTS[r].label), flavor.map((f) => FLAVORS[f].label)]
    .filter((l) => l.length)
    .map((l) => l.join('或'))
    .join('、')
  if (q && kind) return `沒有「${q}」的${kind}豆子`
  return q ? `沒有找到「${q}」` : `目前沒有${kind}的豆子`
})
const near = computed(() => nearest(beans.value, props.filters))
const same = computed(() => {
  if (!near.value) return null
  const { roast, flavor } = near.value
  const count = beans.value.filter((b) => b.roast === roast && b.flavor === flavor).length
  return {
    count,
    name: `${ROASTS[roast].label}、${FLAVORS[flavor].label}`,
    to: { path: '/beans', query: { roast, flavor } },
  }
})
</script>

<template>
  <section class="grid border-b-4 border-mo md:grid-cols-2">
    <div class="py-10 md:py-16 md:pr-12">
      <h2 class="text-[clamp(28px,3.4vw,46px)] leading-snug">{{ asked }}</h2>
      <p class="mt-3 max-w-[28em]">
        <template v-if="filters.q">可以換個說法，例如產地「衣索比亞」、味道「焦糖」或「淺焙」。</template>
        <template v-else>這個組合少見，不是你找錯。烘焙度往旁邊移一格，味道通常還很接近。</template>
      </p>
      <div class="mt-7 flex flex-wrap gap-3">
        <AppButton v-if="same" :to="same.to">改看{{ same.name }}（{{ same.count }} 支）</AppButton>
        <AppButton variant="line" @click="$emit('clear')">清除條件，看全部</AppButton>
      </div>
    </div>
    <RouterLink
      v-if="near"
      :to="`/beans/${near.id}`"
      class="group grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-5 border-mo py-5 max-md:border-t md:border-l md:pl-5"
    >
      <BeanPlate :bean="near" decorative />
      <span>
        <span class="block">{{
          filters.roast.length || filters.flavor.length
            ? '最接近、現在有貨的是'
            : '還沒想好的話，可以先看這支'
        }}</span>
        <strong class="bean-name mt-1 block text-[clamp(22px,2.2vw,32px)] leading-tight group-hover:underline"
          >{{ near.country }} {{ near.name }}</strong
        >
        <span class="mt-2 block">{{ ROASTS[near.roast].label }}，{{ FLAVORS[near.flavor].label }}</span>
        <span class="block"><BeanNotes :notes="near.notes" /></span>
        <span class="block">{{ price(near.minPrice) }}起</span>
      </span>
    </RouterLink>
  </section>
</template>
