<script setup>
import { useRoute } from 'vue-router'
import OrderNotice from '@/components/account/OrderNotice.vue'
import OrderProgress from '@/components/account/OrderProgress.vue'
import OrderSheet from '@/components/account/OrderSheet.vue'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useResource } from '@/composables/useResource'
import { formatDate } from '@/lib/format'

const { data: order, error, loading, load } = useResource(`/orders/${useRoute().params.id}`)
load()
</script>

<template>
  <div class="page pb-20">
    <PageHeader :title="order ? `訂單 ${order.number}` : '訂單明細'">
      <template v-if="order" #note>{{ formatDate(order.createdAt) }} 下單</template>
      <RouterLink to="/orders" class="link inline-flex min-h-11 items-center">全部訂單</RouterLink>
    </PageHeader>
    <template v-if="order">
      <OrderProgress :status="order.status" class="mt-6" />
      <OrderNotice :order="order" class="py-8" @stale="load">
        <AppButton
          v-if="order.status === 'pending_payment' && order.paymentStatus === 'pending'"
          :to="`/orders/${order.id}/result`"
          class="mt-5"
          >查付款結果</AppButton
        >
      </OrderNotice>
      <div class="border-t-4 border-mo"><OrderSheet :order="order" /></div>
    </template>
    <EmptyState
      v-else-if="error?.status === 404"
      class="px-0!"
      title="找不到這張訂單"
      message="請確認登入的是下單時的帳號。"
    >
      <AppButton to="/orders">看我的訂單</AppButton>
    </EmptyState>
    <ErrorState
      v-else-if="error"
      class="px-0!"
      title="讀不到這張訂單"
      :message="error.message"
      :loading="loading"
      @retry="load"
    />
    <LoadingState v-else label="正在讀取訂單" />
  </div>
</template>
