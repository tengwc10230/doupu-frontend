<script setup>
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import { useRoute } from 'vue-router'
import InlineAlert from '@/components/account/InlineAlert.vue'
import OrderNotice from '@/components/account/OrderNotice.vue'
import OrderPlates from '@/components/account/OrderPlates.vue'
import OrderSheet from '@/components/account/OrderSheet.vue'
import OrderStamp from '@/components/account/OrderStamp.vue'
import { describeOrder } from '@/components/account/orderStory'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import { api } from '@/lib/api'
import { price } from '@/lib/format'

const EVERY = 11_000 // 後端 10 秒內不會重查，多留一秒
const TIMES = 5

const { id } = useRoute().params
const order = shallowRef(null)
const error = ref(null)
const checking = ref(false)
const left = ref(TIMES) // 還會自動查幾次
let timer
const leaving = new AbortController()

/** 結果只信後端：請它向綠界確認，拿最新的訂單回來 */
async function check() {
  clearTimeout(timer)
  checking.value = true
  try {
    order.value = await api.post(`/orders/${id}/payments/refresh`, undefined, { signal: leaving.signal })
    error.value = null
  } catch (e) {
    if (leaving.signal.aborted) return
    error.value = e
    // 查不到綠界，至少把訂單現況拿出來
    if (e.code === 'PAYMENT_PROVIDER_UNAVAILABLE') {
      order.value = await api.get(`/orders/${id}`, { signal: leaving.signal }).catch(() => order.value)
    }
  } finally {
    checking.value = false
  }
  if (leaving.signal.aborted || !unsettled.value || !left.value) return
  timer = setTimeout(() => {
    left.value--
    check()
  }, EVERY)
}
onBeforeUnmount(() => {
  leaving.abort()
  clearTimeout(timer)
})

const unsettled = computed(
  () => order.value?.status === 'pending_payment' && order.value.paymentStatus === 'pending',
)
const story = computed(() => order.value && describeOrder(order.value))
check()
</script>

<template>
  <EmptyState v-if="error?.status === 404" title="找不到這張訂單" message="請確認登入的是下單時的帳號。">
    <AppButton to="/orders">看我的訂單</AppButton>
  </EmptyState>
  <ErrorState
    v-else-if="error && !order"
    title="還不知道付款結果"
    :message="error.message"
    :loading="checking"
    @retry="check"
  >
    <RouterLink :to="`/orders/${id}`" class="link">看訂單</RouterLink>
  </ErrorState>
  <LoadingState v-else-if="!order" label="正在向綠界確認付款" />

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
          <dd class="[overflow-wrap:anywhere]">{{ order.recipient.name }}，{{ order.recipient.address }}</dd>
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
    <OrderNotice :order="order" heading="h1" @stale="check">
      <InlineAlert v-if="error" :message="error.message" class="mt-5" />
      <div
        v-if="unsettled"
        role="status"
        class="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-mo py-4"
      >
        <p class="flex-1 basis-60">
          {{
            checking
              ? '正在向綠界確認。'
              : left
                ? '每 11 秒會自動再查一次，這一頁可以開著等。'
                : '自動查了幾次都還沒有結果，可以過一會兒再按。'
          }}
        </p>
        <AppButton :loading="checking" @click="check">{{ checking ? '確認中' : '再查一次' }}</AppButton>
      </div>
    </OrderNotice>
    <h2 class="mt-12 border-b-4 border-mo pb-2 text-[24px]">訂單 {{ order.number }}</h2>
    <OrderSheet :order="order" />
  </div>
</template>
