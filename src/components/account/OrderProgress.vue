<script setup>
import { computed } from 'vue'

/**
 * 訂單進度＝套色的印次：下單、付款、出貨、完成，一步印上一塊顏色。
 * compact 只有色塊，給列表用，旁邊要有狀態文字。
 */
const props = defineProps({ status: { type: String, required: true }, compact: Boolean })

const STEPS = [
  ['下單', 'bg-huang'],
  ['付款', 'bg-zhu'],
  ['出貨', 'bg-qing'],
  ['完成', 'bg-mo'],
]
const done = computed(() => ({ paid: 2, shipped: 3, completed: 4 })[props.status] ?? 1)
const dead = computed(() => props.status === 'cancelled')
</script>

<template>
  <span v-if="compact" class="grid w-24 grid-cols-4 border border-mo" aria-hidden="true">
    <span
      v-for="([name, ink], i) in STEPS"
      :key="name"
      class="h-2.5"
      :class="dead ? 'hatched' : i < done && ink"
    />
  </span>
  <ol v-else class="grid grid-cols-4" aria-label="訂單進度">
    <li
      v-for="([name, ink], i) in STEPS"
      :key="name"
      :aria-current="!dead && i === done - 1 ? 'step' : undefined"
    >
      <span
        class="block h-5 border-y border-mo md:h-7"
        :class="[dead ? 'hatched' : i < done && ink, i ? '' : 'border-l', i === 3 ? 'border-r' : '']"
      />
      <span class="mt-1 block" :class="dead || i >= done ? 'text-mo-soft' : 'font-display font-black'">
        {{ name
        }}<span class="sr-only">{{ dead ? '，訂單已取消' : i < done ? '，已完成' : '，還沒到' }}</span>
      </span>
    </li>
  </ol>
</template>
