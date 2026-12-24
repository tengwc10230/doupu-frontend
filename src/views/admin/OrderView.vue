<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import OrderProgress from '@/components/account/OrderProgress.vue'
import OrderSheet from '@/components/account/OrderSheet.vue'
import OrderActions from '@/components/admin/OrderActions.vue'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatusTag from '@/components/ui/StatusTag.vue'
import { useResource } from '@/composables/useResource'
import { ORDER_STATUS, PAYMENT_STATUS } from '@/lib/labels'

const { data: order, error, loading, load } = useResource(`/admin/orders/${useRoute().params.id}`)
load()
/** 取消了又沒收到錢，就沒有要追的事，不用紅底 */
const paymentTag = computed(() =>
  order.value.status === 'cancelled' && order.value.paymentStatus !== 'paid'
    ? { label: '沒有收到付款', tone: 'muted' }
    : PAYMENT_STATUS[order.value.paymentStatus],
)
</script>

<template>
  <div class="page pb-20">
    <PageHeader :title="order ? `訂單 ${order.number}` : '訂單明細'">
      <template v-if="order" #note>
        <span class="inline-flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
          <span>訂單 <StatusTag v-bind="ORDER_STATUS[order.status]" /></span>
          <span>付款 <StatusTag v-bind="paymentTag" /></span>
        </span>
      </template>
      <RouterLink to="/admin/orders" class="link inline-flex min-h-11 items-center">全部訂單</RouterLink>
    </PageHeader>
    <template v-if="order">
      <OrderProgress :status="order.status" class="mt-6" />
      <OrderActions :order="order" @updated="order = $event" @stale="load" />
      <div class="border-t-4 border-mo">
        <OrderSheet :order="order" :link-to="(id) => `/admin/products/${id}/edit`" />
      </div>
    </template>
    <EmptyState v-else-if="error?.status === 404" class="px-0!" title="找不到這張訂單">
      <AppButton to="/admin/orders">回訂單列表</AppButton>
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
