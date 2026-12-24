<script setup>
import BeanNotes from '@/components/bean/BeanNotes.vue'
import { computed } from 'vue'
import BeanPlate from '@/components/bean/BeanPlate.vue'
import { useCatalog } from '@/composables/useCatalog'
import { inStock } from '@/lib/beans'
import { price } from '@/lib/format'
import { FLAVORS, ROASTS } from '@/lib/labels'

/** 還沒買過東西的人，先給一支最新、有貨的。版面和豆單「沒有結果」那頁相同。 */
const { beans } = useCatalog()
const bean = computed(() => beans.value.find(inStock))
</script>

<template>
  <RouterLink
    v-if="bean"
    :to="`/beans/${bean.id}`"
    class="group grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-5"
  >
    <BeanPlate :bean="bean" decorative />
    <span>
      <span class="block">最新上架</span>
      <strong
        class="bean-name mt-1 block text-[clamp(1.375rem,2.2vw,2rem)] leading-tight group-hover:underline"
        >{{ bean.country }} {{ bean.name }}</strong
      >
      <span class="mt-2 block">{{ ROASTS[bean.roast].label }}，{{ FLAVORS[bean.flavor].label }}</span>
      <span class="block"><BeanNotes :notes="bean.notes" /></span>
      <span class="block">{{ price(bean.minPrice) }}起</span>
    </span>
  </RouterLink>
  <!-- 豆單還沒讀到時先占住高度，版面才不會跳 -->
  <div v-else class="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
    <div class="aspect-34/40 bg-paper-dim" />
  </div>
</template>
