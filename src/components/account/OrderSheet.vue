<script setup>
import { computed } from 'vue'
import BeanThumb from '@/components/bean/BeanThumb.vue'
import BeanTitle from './BeanTitle.vue'
import OrderStamp from './OrderStamp.vue'
import TearSheet from './TearSheet.vue'
import { address, formatDate, price } from '@/lib/format'
import { FLAVORS, WEIGHTS } from '@/lib/labels'
import { bagCount } from './orderStory'

/** 訂單明細：左邊品項，右邊收件資料和總計。會員和後台共用；linkTo 決定豆名連去哪裡。 */
const props = defineProps({
  order: { type: Object, required: true },
  /** 查付款的進度，見 usePaymentCheck */
  check: { type: String, default: '' },
  linkTo: { type: Function, default: (id) => `/beans/${id}` },
})
const unsure = computed(() => props.check !== '' && props.order.status === 'pending_payment')
const facts = computed(() => {
  const { recipient: r, createdAt, paidAt } = props.order
  const notPaid = unsure.value ? '確認中' : '還沒收到付款'
  return [
    ['收件人', r.name],
    ['手機', r.phone],
    ['地址', address(r.address)],
    ['下單時間', formatDate(createdAt)],
    ['付款時間', paidAt ? formatDate(paidAt) : notPaid],
  ]
})
</script>

<template>
  <TearSheet stub-label="收件資料和總計">
    <ul aria-label="訂購的豆子">
      <li
        v-for="(item, i) in order.items"
        :key="i"
        class="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 border-b border-mo py-4 last:max-lg:border-b-0 md:gap-x-6"
      >
        <BeanThumb :bean="item" :size="68" />
        <div class="min-w-0 leading-snug">
          <component
            :is="item.productId ? 'RouterLink' : 'span'"
            :to="item.productId ? linkTo(item.productId) : undefined"
            class="font-display text-[1.1em] font-black [overflow-wrap:anywhere]"
            :class="{ 'hover:underline': item.productId }"
            ><BeanTitle :name="item.name" :roast="item.roast"
          /></component>
          <p>{{ FLAVORS[item.flavor].label }}，{{ WEIGHTS[item.weight].label }}</p>
          <p class="tabular-nums">{{ price(item.unitPrice) }} × {{ item.quantity }} 包</p>
        </div>
        <p class="self-end font-display font-black whitespace-nowrap tabular-nums md:self-center">
          {{ price(item.subtotal) }}
        </p>
      </li>
    </ul>
    <template #stub>
      <div class="flex items-start justify-between gap-4">
        <p class="pt-1">
          共 {{ bagCount(order) }} 包<b class="block text-[2.125rem] leading-tight tabular-nums">{{
            price(order.total)
          }}</b>
        </p>
        <OrderStamp :key="order.status + unsure" :status="order.status" :unsure="unsure" />
      </div>
      <dl class="mt-5 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 border-t border-mo pt-4 leading-snug">
        <template v-for="[name, value] in facts" :key="name">
          <dt class="text-mo-soft">{{ name }}</dt>
          <dd class="[overflow-wrap:anywhere]">{{ value }}</dd>
        </template>
      </dl>
      <slot />
    </template>
  </TearSheet>
</template>
