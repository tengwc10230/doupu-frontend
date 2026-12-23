<script setup>
import ExLibris from '@/components/account/ExLibris.vue'
import NewestBean from '@/components/account/NewestBean.vue'
import OrderRow from '@/components/account/OrderRow.vue'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import PageNav from '@/components/ui/PageNav.vue'
import { usePagedList } from '@/composables/usePagedList'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const { data, error, loading, load } = usePagedList('/orders')
</script>

<template>
  <div class="page pb-20">
    <PageHeader title="我的訂單">
      <template #note>{{
        data?.items.length ? `一共 ${data.pageInfo.total} 張，新的在前面` : '買過的豆子都記在這裡'
      }}</template>
    </PageHeader>

    <ErrorState
      v-if="error"
      class="px-0!"
      title="讀不到訂單"
      :message="error.message"
      :loading="loading"
      @retry="load"
    />
    <LoadingState v-else-if="!data" label="正在讀取訂單" />
    <EmptyState
      v-else-if="!data.items.length"
      class="px-0!"
      title="還沒有訂單"
      message="買了第一支豆子之後，進度會印在這裡。"
    >
      <AppButton to="/beans">找豆子</AppButton>
      <template #plate><NewestBean /></template>
    </EmptyState>
    <div v-else class="grid gap-x-12 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <ExLibris :name="auth.user.name" class="mt-6 self-start max-lg:hidden" />
      <div id="list" :aria-busy="loading" class="transition-opacity" :class="{ 'opacity-50': loading }">
        <ul aria-label="訂單">
          <OrderRow v-for="order in data.items" :key="order.id" :order="order" />
        </ul>
        <PageNav :page-info="data.pageInfo" class="mt-10" />
      </div>
    </div>
  </div>
</template>
