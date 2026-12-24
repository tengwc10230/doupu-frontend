<script setup>
import BeanNotes from '@/components/bean/BeanNotes.vue'
import { computed, reactive } from 'vue'
import BeanTitle from '@/components/account/BeanTitle.vue'
import SearchForm from '@/components/admin/SearchForm.vue'
import BeanThumb from '@/components/bean/BeanThumb.vue'
import AppButton from '@/components/ui/AppButton.vue'
import ChoiceGroup from '@/components/ui/ChoiceGroup.vue'
import DataTable from '@/components/ui/DataTable.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import PageNav from '@/components/ui/PageNav.vue'
import StatusTag from '@/components/ui/StatusTag.vue'
import { useConfirm } from '@/composables/useConfirm'
import { usePagedList } from '@/composables/usePagedList'
import { api } from '@/lib/api'
import { price } from '@/lib/format'
import { FLAVORS, PROCESSES, WEIGHTS, beanTitle } from '@/lib/labels'
import { useToastStore } from '@/stores/toast'

const LOW = 5
const toast = useToastStore()
const confirm = useConfirm()
const { data, error, loading, filters, load, setQuery, patchItem } = usePagedList(
  '/admin/products',
  ['q', 'active'],
  { active: ['true', 'false'] },
)

const columns = [
  { key: 'title', label: '豆子', wide: true, class: 'md:min-w-44 lg:min-w-60' },
  { key: 'taste', label: '風味、處理法', class: 'max-lg:hidden!' },
  { key: 'half_pound', label: WEIGHTS.half_pound.label, align: 'right' },
  { key: 'one_pound', label: WEIGHTS.one_pound.label, align: 'right' },
  { key: 'active', label: '狀態' },
  { key: 'actions', label: '動作', wide: true },
]
const q = computed({ get: () => filters.value.q ?? '', set: (v) => setQuery({ q: v || undefined }) })
const active = computed({
  get: () => filters.value.active ?? '',
  set: (v) => setQuery({ active: v || undefined }),
})
const filtered = computed(() => Boolean(filters.value.q || filters.value.active))
const variant = (product, weight) => product.variants.find((v) => v.weight === weight)

const busy = reactive(new Set())
/** 同一支豆子一次只做一件事；失敗時畫面不動，說明原因 */
async function act(product, work, failed) {
  if (busy.has(product.id)) return
  busy.add(product.id)
  try {
    await work()
  } catch (e) {
    // 沒收到回應時後端可能已經做完了，重讀列表讓店主看到現在的狀態
    const unsure = e.isNetwork || e.status >= 500 || e.status < 300
    toast.error(
      unsure
        ? `${beanTitle(product)}，不確定有沒有完成：${e.message}請看列表上現在的狀態。`
        : `${beanTitle(product)}${failed}：${e.message}`,
    )
    if (unsure) await load()
  } finally {
    busy.delete(product.id)
  }
}

const setActive = (product, on) =>
  act(
    product,
    async () => {
      patchItem(await api.put(`/admin/products/${product.id}/active`, { active: on }))
      toast.success(`${beanTitle(product)}，${on ? '已上架，客人看得到了' : '已下架，客人看不到了'}。`, {
        action: { label: '復原', run: () => setActive(product, !on) },
      })
    },
    on ? '沒有上架' : '沒有下架',
  )

async function remove(product) {
  const yes = await confirm({
    title: `永久刪除 ${beanTitle(product)}？`,
    message: '刪掉就找不回來，客人購物車裡的也會消失。以前的訂單不受影響。只是暫停販售的話，請改用下架。',
    confirmLabel: '永久刪除',
    danger: true,
  })
  if (!yes) return
  act(
    product,
    async () => {
      await api.delete(`/admin/products/${product.id}`)
      toast.success(`已刪除 ${beanTitle(product)}。`)
      await load()
    },
    '沒有刪除',
  )
}
</script>

<template>
  <div class="page pb-20">
    <PageHeader title="商品索引">
      <template #note>{{
        data
          ? `${filtered ? '符合條件的有' : '全部'} ${data.pageInfo.total} 支`
          : '所有豆子的價格、庫存和上架狀態'
      }}</template>
      <AppButton to="/admin/products/new">新增商品</AppButton>
    </PageHeader>

    <div class="grid items-end gap-4 py-6 md:grid-cols-[minmax(0,26rem)_minmax(0,22rem)] md:justify-between">
      <SearchForm v-model="q" hint="產地、豆名、風味" />
      <ChoiceGroup
        v-model="active"
        legend="狀態"
        class="[&_label]:min-h-11.5"
        :options="[
          { value: '', label: '全部' },
          { value: 'true', label: '上架中' },
          { value: 'false', label: '已下架' },
        ]"
      />
    </div>

    <ErrorState
      v-if="error"
      class="px-0! pt-4!"
      title="讀不到商品"
      :message="error.message"
      :loading="loading"
      @retry="load"
    />
    <LoadingState v-else-if="!data" label="正在讀取商品" />
    <EmptyState
      v-else-if="!data.items.length"
      class="px-0! pt-4!"
      :title="filtered ? '沒有符合的豆子' : '還沒有任何豆子'"
      :message="filtered ? '換個關鍵字，或看看全部狀態。' : '新增第一支，圖版會自動畫好。'"
    >
      <AppButton v-if="filtered" variant="line" @click="setQuery({ q: undefined, active: undefined })"
        >看全部豆子</AppButton
      >
      <AppButton v-else to="/admin/products/new">新增商品</AppButton>
    </EmptyState>
    <div v-else id="list" :aria-busy="loading" class="transition-opacity" :class="{ 'opacity-50': loading }">
      <DataTable caption="商品" :columns="columns" :rows="data.items">
        <template #cell-title="{ row }">
          <div class="flex items-center gap-4">
            <BeanThumb :bean="row" :size="56" :class="{ 'opacity-50': !row.active }" />
            <div class="min-w-0">
              <RouterLink
                :to="`/admin/products/${row.id}/edit`"
                class="font-display text-[1.1em] leading-snug font-black [overflow-wrap:anywhere] hover:underline"
                ><BeanTitle :name="`${row.country} ${row.name}`" :roast="row.roast"
              /></RouterLink>
              <p class="text-[0.92em] leading-snug text-mo-soft">
                <span class="lg:hidden"
                  >{{ FLAVORS[row.flavor].label }}，{{ PROCESSES[row.process].label
                  }}<span class="md:hidden">。</span></span
                ><span class="md:max-lg:hidden"><BeanNotes :notes="row.notes" /></span>
              </p>
            </div>
          </div>
        </template>
        <template #cell-taste="{ row }">
          <span class="whitespace-nowrap"
            >{{ FLAVORS[row.flavor].label }}，{{ PROCESSES[row.process].label }}</span
          >
        </template>
        <template v-for="w in ['half_pound', 'one_pound']" :key="w" #[`cell-${w}`]="{ row }">
          <div class="max-md:flex max-md:gap-4">
            <span class="whitespace-nowrap md:block">{{ price(variant(row, w).price) }}</span>
            <span
              class="whitespace-nowrap max-md:w-24 md:block"
              :class="variant(row, w).stock <= LOW ? 'text-zhu-deep' : 'text-mo-soft'"
              >{{ variant(row, w).stock ? `庫存 ${variant(row, w).stock}` : '已售完' }}</span
            >
          </div>
        </template>
        <template #cell-active="{ row }">
          <StatusTag
            v-bind="row.active ? { label: '上架中', tone: 'plain' } : { label: '已下架', tone: 'solid' }"
          />
        </template>
        <template #cell-actions="{ row }">
          <div class="flex gap-8 md:gap-4" role="group" :aria-label="beanTitle(row)">
            <RouterLink :to="`/admin/products/${row.id}/edit`" class="act">編輯</RouterLink>
            <button
              type="button"
              class="act"
              :disabled="busy.has(row.id)"
              @click="setActive(row, !row.active)"
            >
              {{ row.active ? '下架' : '上架' }}
            </button>
            <button
              type="button"
              class="act ml-auto text-zhu-deep md:ml-3"
              :disabled="busy.has(row.id)"
              @click="remove(row)"
            >
              刪除
            </button>
          </div>
        </template>
      </DataTable>
      <PageNav :page-info="data.pageInfo" class="mt-10" />
    </div>
  </div>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  .act {
    @apply link inline-flex min-h-11 items-center whitespace-nowrap disabled:cursor-progress disabled:opacity-50;
  }
}
</style>
