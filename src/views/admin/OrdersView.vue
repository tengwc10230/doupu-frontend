<script setup>
import { computed } from 'vue'
import OrderProgress from '@/components/account/OrderProgress.vue'
import { bagCount } from '@/components/account/orderStory'
import SearchForm from '@/components/admin/SearchForm.vue'
import AppButton from '@/components/ui/AppButton.vue'
import DataTable from '@/components/ui/DataTable.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import PageNav from '@/components/ui/PageNav.vue'
import StatusTag from '@/components/ui/StatusTag.vue'
import { usePagedList } from '@/composables/usePagedList'
import { formatDate, price } from '@/lib/format'
import { ORDER_STATUS, toOptions } from '@/lib/labels'

const { data, error, loading, filters, load, setQuery } = usePagedList(
  '/admin/orders',
  ['q', 'status', 'refundDue'],
  { status: Object.keys(ORDER_STATUS), refundDue: ['true'] },
)

const columns = [
  { key: 'number', label: '訂單', wide: true },
  { key: 'recipient', label: '收件人' },
  { key: 'items', label: '內容', class: 'md:max-lg:hidden!' },
  { key: 'total', label: '總額', align: 'right' },
  { key: 'status', label: '狀態', wide: true },
]
const statuses = [{ value: '', label: '全部狀態' }, ...toOptions(ORDER_STATUS)]
const query = (key) =>
  computed({ get: () => filters.value[key] ?? '', set: (v) => setQuery({ [key]: v || undefined }) })
const q = query('q')
const status = query('status')
const refundDue = computed({
  get: () => filters.value.refundDue === 'true',
  set: (on) => setQuery({ refundDue: on ? 'true' : undefined }),
})
const filtered = computed(() => Object.values(filters.value).some(Boolean))
const summary = ({ items }) => `${items[0].name}${items.length > 1 ? ` 等 ${items.length} 項` : ''}`
</script>

<template>
  <div class="page pb-20">
    <PageHeader title="訂單索引">
      <template #note>{{
        data ? `${filtered ? '符合條件的有' : '全部'} ${data.pageInfo.total} 張` : '所有訂單，新的在前面'
      }}</template>
      <AppButton
        v-if="status !== 'paid'"
        variant="line"
        @click="setQuery({ q: undefined, refundDue: undefined, status: 'paid' })"
        >看等著出貨的</AppButton
      >
    </PageHeader>

    <div class="grid items-end gap-4 py-6 md:grid-cols-[minmax(0,24rem)_12rem_auto]">
      <SearchForm v-model="q" hint="訂單編號或收件人" />
      <FormField v-model="status" label="狀態" as="select" :options="statuses" />
      <label class="inline-flex min-h-12 items-center gap-2">
        <input v-model="refundDue" type="checkbox" class="size-5 accent-mo" />只看需退款
      </label>
    </div>

    <ErrorState
      v-if="error"
      class="px-0! pt-4!"
      title="讀不到訂單"
      :message="error.message"
      :loading="loading"
      @retry="load"
    />
    <LoadingState v-else-if="!data" label="正在讀取訂單" />
    <EmptyState
      v-else-if="!data.items.length"
      class="px-0! pt-4!"
      :title="filtered ? '沒有符合的訂單' : '還沒有任何訂單'"
      :message="filtered ? '換個條件，或看全部訂單。' : '客人下單後會出現在這裡。'"
    >
      <AppButton
        v-if="filtered"
        variant="line"
        @click="setQuery({ q: undefined, status: undefined, refundDue: undefined })"
        >看全部訂單</AppButton
      >
    </EmptyState>
    <div v-else id="list" :aria-busy="loading" class="transition-opacity" :class="{ 'opacity-50': loading }">
      <DataTable caption="訂單" :columns="columns" :rows="data.items">
        <template #cell-number="{ row }">
          <RouterLink
            :to="`/admin/orders/${row.id}`"
            class="inline-flex min-h-11 items-center font-display text-[1.1em] font-black underline decoration-1 underline-offset-[0.3em] hover:decoration-2"
            >{{ row.number }}</RouterLink
          >
          <span class="block text-[0.92em] leading-snug whitespace-nowrap text-mo-soft">{{
            formatDate(row.createdAt)
          }}</span>
        </template>
        <template #cell-recipient="{ row }"
          ><span class="[overflow-wrap:anywhere]">{{ row.recipient.name }}</span></template
        >
        <template #cell-items="{ row }">
          <span>{{ summary(row) }}，共 {{ bagCount(row) }} 包</span>
        </template>
        <template #cell-total="{ row }"
          ><b class="whitespace-nowrap">{{ price(row.total) }}</b></template
        >
        <template #cell-status="{ row }">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2 max-md:pt-1">
            <OrderProgress compact :status="row.status" />
            <StatusTag v-bind="ORDER_STATUS[row.status]" />
            <StatusTag v-if="row.refundDue" :label="`需退款 ${price(row.refundDue)}`" tone="accent" />
          </div>
        </template>
      </DataTable>
      <PageNav :page-info="data.pageInfo" class="mt-10" />
    </div>
  </div>
</template>
