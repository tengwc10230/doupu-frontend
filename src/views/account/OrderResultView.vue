<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import OrderNotice from '@/components/account/OrderNotice.vue'
import OrderPlates from '@/components/account/OrderPlates.vue'
import OrderSheet from '@/components/account/OrderSheet.vue'
import OrderStamp from '@/components/account/OrderStamp.vue'
import { describeOrder } from '@/components/account/orderStory'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import { usePaymentCheck } from '@/composables/usePaymentCheck'
import { address, price } from '@/lib/format'

/* 客人從綠界回來的第一站。結果只信後端；還沒收到就多查幾次，其餘和訂單頁一樣。 */
const { id } = useRoute().params
const { order, error, loading, load, check, ask, left } = usePaymentCheck(id, { again: 5 })
const story = computed(() => order.value && describeOrder(order.value, check.value))
load()
</script>

<template>
  <EmptyState v-if="error?.status === 404" title="找不到這張訂單" message="請確認登入的是下單時的帳號。">
    <AppButton to="/orders">看我的訂單</AppButton>
  </EmptyState>
  <ErrorState
    v-else-if="error && !order"
    title="還不知道付款結果"
    :message="error.message"
    :loading="loading"
    @retry="load"
  >
    <RouterLink :to="`/orders/${id}`" class="link">看訂單</RouterLink>
  </ErrorState>
  <LoadingState v-else-if="!order" label="正在讀取訂單" />

  <section v-else-if="story.happy" class="overflow-clip bg-huang" aria-labelledby="result">
    <div
      class="page grid items-center gap-x-[6vw] gap-y-12 py-10 md:min-h-[calc(100svh-60px)] md:grid-cols-2"
    >
      <div>
        <OrderStamp :status="order.status" class="ml-2.5 [--stamp:clamp(56px,7vw,96px)]" />
        <h1 id="result" class="headline mt-7">
          <span v-for="part in story.title.split('，')" :key="part" class="block">{{ part }}</span>
        </h1>
        <p class="mt-4 max-w-[30em]">{{ story.text }}</p>
        <dl class="mt-6 grid max-w-[30rem] grid-cols-[auto_1fr] gap-x-6 border-y border-mo py-3">
          <dt>訂單編號</dt>
          <dd class="font-display font-black">{{ order.number }}</dd>
          <dt>已付金額</dt>
          <dd class="font-display font-black">{{ price(order.total) }}</dd>
          <dt>寄給</dt>
          <dd class="[overflow-wrap:anywhere]">
            {{ order.recipient.name }}，{{ address(order.recipient.address) }}
          </dd>
        </dl>
        <div class="mt-7 flex flex-wrap items-center gap-5">
          <AppButton :to="`/orders/${order.id}`">看訂單明細</AppButton>
          <RouterLink to="/beans" class="link inline-flex min-h-11 items-center">繼續找豆子</RouterLink>
        </div>
      </div>
      <OrderPlates :items="order.items" class="max-md:pb-6" />
    </div>
  </section>

  <div v-else class="page pt-8 pb-20 md:pt-14">
    <OrderNotice :order="order" :check="check" heading="h1" @stale="load" @check="ask()">
      <p v-if="story.canCheck && left && check !== 'asking'" class="mt-3 text-mo-soft">
        這一頁開著，會自動再查幾次。
      </p>
    </OrderNotice>
    <h2 class="mt-12 border-b-4 border-mo pb-2 text-[1.5rem]">訂單 {{ order.number }}</h2>
    <OrderSheet :order="order" :check="check" />
  </div>
</template>
