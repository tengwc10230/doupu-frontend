<script setup>
import { computed } from 'vue'
import BeanThumb from '@/components/bean/BeanThumb.vue'
import StatusTag from '@/components/ui/StatusTag.vue'
import BeanTitle from './BeanTitle.vue'
import OrderProgress from './OrderProgress.vue'
import { formatDate, price } from '@/lib/format'
import { ORDER_STATUS } from '@/lib/labels'
import { bagCount } from './orderStory'

const props = defineProps({ order: { type: Object, required: true } })
const kinds = computed(() => [...new Map(props.order.items.map((i) => [i.name + i.roast, i])).values()])
</script>

<template>
  <li class="row">
    <div class="flex">
      <BeanThumb
        v-for="(item, i) in kinds.slice(0, 3)"
        :key="i"
        :bean="item"
        :size="60"
        :class="{ '-ml-8': i }"
      />
    </div>
    <div class="min-w-0 leading-snug">
      <!-- 整列都點得到，但報讀只念編號 -->
      <RouterLink
        :to="`/orders/${order.id}`"
        class="font-display text-[1.15em] font-black after:absolute after:inset-0"
        >{{ order.number }}</RouterLink
      >
      <p class="text-mo-soft">{{ formatDate(order.createdAt) }}</p>
      <p class="mt-1 [overflow-wrap:anywhere]">
        <BeanTitle :name="kinds[0].name" :roast="kinds[0].roast" /><span v-if="kinds.length > 1"
          >，<span class="whitespace-nowrap">還有 {{ kinds.length - 1 }} 支</span></span
        >
      </p>
    </div>
    <div class="state">
      <OrderProgress compact :status="order.status" />
      <StatusTag v-bind="ORDER_STATUS[order.status]" />
      <StatusTag v-if="order.refundDue" :label="`待退 ${price(order.refundDue)}`" tone="accent" />
    </div>
    <p class="sum">
      <b class="text-[1.15em] tabular-nums">{{ price(order.total) }}</b><span class="md:block"
        >{{ bagCount(order) }} 包</span
      >
    </p>
  </li>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  .row {
    @apply relative grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 border-b border-mo py-5 transition-colors hover:bg-paper-dim;
  }
  .state {
    @apply col-span-2 flex flex-wrap items-center gap-3;
  }
  .sum {
    @apply col-span-2 flex items-baseline justify-between;
  }
  @media (width >= 48rem) {
    .row {
      @apply grid-cols-[7.5rem_1fr_auto_6.5rem] gap-x-6 px-2;
    }
    .state {
      @apply col-span-1 flex-col items-end gap-2;
    }
    .sum {
      @apply col-span-1 block text-right;
    }
  }
}
</style>
