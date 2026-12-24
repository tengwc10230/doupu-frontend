<script setup>
/* 開發用：列出共用元件和用法。只在 npm run dev 時有這條路徑，正式版不含。 */
import { computed, ref } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import ChoiceGroup from '@/components/ui/ChoiceGroup.vue'
import DataTable from '@/components/ui/DataTable.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import FormField from '@/components/ui/FormField.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import PageNav from '@/components/ui/PageNav.vue'
import QuantityStepper from '@/components/ui/QuantityStepper.vue'
import StatusTag from '@/components/ui/StatusTag.vue'
import BeanPlate from '@/components/bean/BeanPlate.vue'
import BeanThumb from '@/components/bean/BeanThumb.vue'
import RoastMark from '@/components/bean/RoastMark.vue'
import DemoBlock from './DemoBlock.vue'
import { useConfirm } from '@/composables/useConfirm'
import { useToastStore } from '@/stores/toast'
import { FLAVORS, ORDER_STATUS, PAYMENT_STATUS, PROCESSES, ROASTS, WEIGHTS, toOptions } from '@/lib/labels'
import { useRoute } from 'vue-router'

const toast = useToastStore()
const confirm = useConfirm()
const route = useRoute()

const text = ref('')
const roast = ref('light')
const flavor = ref('floral_fruity')
const process = ref('washed')
const country = ref('衣索比亞')
const weights = ref(['half_pound'])
const quantity = ref(2)
const spec = computed(() => ({
  country: country.value,
  name: '',
  roast: roast.value,
  flavor: flavor.value,
  process: process.value,
}))
const answer = ref('')
async function ask() {
  const yes = await confirm({
    title: '刪除這支豆子？',
    message: '刪掉就找不回來。只是暫停販售的話，請改用下架。',
    confirmLabel: '刪除',
    danger: true,
  })
  answer.value = yes ? '選了刪除' : '選了取消'
}
const columns = [
  { key: 'label', label: '狀態', wide: true },
  { key: 'value', label: '代碼' },
  { key: 'tone', label: '樣式', align: 'right' },
]
</script>

<template>
  <div class="page pb-24">
    <PageHeader title="共用元件">
      <template #note>只在開發時看得到。每塊下方是用法，參數寫在各元件檔案開頭。</template>
      <AppButton variant="line">右側動作</AppButton>
    </PageHeader>

    <DemoBlock
      name="AppButton"
      code='<AppButton variant="ink|line|danger" :loading="saving" to="/beans" type="submit" block>'
    >
      <div class="flex flex-wrap gap-3">
        <AppButton>主要</AppButton><AppButton variant="line">次要</AppButton
        ><AppButton variant="danger">刪除</AppButton> <AppButton loading>送出中</AppButton
        ><AppButton disabled>不能按</AppButton><AppButton to="/beans">連結</AppButton>
      </div>
    </DemoBlock>

    <DemoBlock
      name="FormField"
      code='<FormField v-model="form.email" label="電子郵件" type="email" :error="errors.email" hint="……" autocomplete="email" required />'
    >
      <div class="grid gap-5 md:grid-cols-2">
        <FormField v-model="text" label="一般" hint="這裡是說明" />
        <FormField v-model="text" label="有錯" error="請填寫這一格" />
        <FormField v-model="roast" label="下拉" as="select" :options="toOptions(ROASTS)" />
        <FormField v-model="text" label="多行" as="textarea" rows="3" />
      </div>
    </DemoBlock>

    <DemoBlock
      name="ChoiceGroup"
      code='<ChoiceGroup v-model="roast" legend="烘焙度" :options="toOptions(ROASTS)" multiple />'
    >
      <div class="grid gap-5 md:grid-cols-2">
        <ChoiceGroup v-model="roast" legend="單選" :options="toOptions(ROASTS)" />
        <ChoiceGroup
          v-model="weights"
          legend="複選，含說明與停用"
          multiple
          :options="[
            ...toOptions(WEIGHTS).map((w) => ({ ...w, note: w.grams })),
            { value: 'x', label: '停用', disabled: true },
          ]"
        />
      </div>
    </DemoBlock>

    <DemoBlock
      name="QuantityStepper"
      code='<QuantityStepper v-model="n" :max="stock" label="衣索比亞 耶加雪菲的數量" />'
    >
      <div class="flex gap-4">
        <QuantityStepper v-model="quantity" :max="5" /><QuantityStepper v-model="quantity" disabled />
      </div>
    </DemoBlock>

    <DemoBlock
      name="DataTable、StatusTag、RoastMark"
      code='<DataTable caption="訂單" :columns="columns" :rows="orders"><template #cell-status="{ row }"><StatusTag v-bind="ORDER_STATUS[row.status]" /></template></DataTable>'
    >
      <DataTable
        caption="訂單狀態與付款狀態"
        :columns="columns"
        :rows="[...toOptions(ORDER_STATUS), ...toOptions(PAYMENT_STATUS)]"
        row-key="label"
      >
        <template #cell-label="{ row }"><StatusTag v-bind="{ label: row.label, tone: row.tone }" /></template>
      </DataTable>
      <p class="mt-4 flex items-center gap-4">
        <template v-for="(r, key) in ROASTS" :key="key"><RoastMark :roast="key" />{{ r.label }}</template>
      </p>
    </DemoBlock>

    <DemoBlock name="PageNav" code='<PageNav :page-info="data.pageInfo" />（頁碼在網址 ?page=）'>
      <PageNav :page-info="{ page: Number(route.query.page) || 1, totalPages: 9 }" />
    </DemoBlock>

    <DemoBlock
      name="提示訊息、確認視窗"
      code="toast.success('已儲存。', { action: { label: '看購物車', to: '/cart' } })　if (await confirm({ title, message, confirmLabel, danger })) …"
    >
      <div class="flex flex-wrap items-center gap-3">
        <AppButton
          variant="line"
          @click="
            toast.success('已加入購物車', {
              detail: '肯亞 涅里｜淺焙，半磅 1 包',
              action: { label: '看購物車', to: '/cart' },
            })
          "
          >成功</AppButton
        >
        <AppButton variant="line" @click="toast.error('連不上伺服器，請檢查網路後再試一次。')"
          >錯誤</AppButton
        >
        <AppButton variant="line" @click="toast.show('已登出。')">一般</AppButton>
        <AppButton variant="danger" @click="ask">確認視窗</AppButton>{{ answer }}
      </div>
    </DemoBlock>

    <DemoBlock
      name="BeanPlate、BeanThumb"
      code='<BeanPlate :bean="product" print />　<BeanThumb :bean="item.product" :size="72" />'
    >
      <div class="mb-5 grid gap-4 md:grid-cols-4">
        <FormField v-model="country" label="產地（可以亂打）" />
        <FormField v-model="roast" label="烘焙度" as="select" :options="toOptions(ROASTS)" />
        <FormField v-model="process" label="處理法" as="select" :options="toOptions(PROCESSES)" />
        <FormField v-model="flavor" label="風味" as="select" :options="toOptions(FLAVORS)" />
      </div>
      <p class="mb-2">同樣條件、商品編號 1 到 10：</p>
      <div class="grid grid-cols-2 gap-3 md:grid-cols-5">
        <BeanPlate v-for="id in 10" :key="id" :bean="{ id, ...spec }" />
      </div>
      <div class="mt-4 flex flex-wrap gap-3">
        <BeanThumb v-for="id in 10" :key="id" :bean="{ id, ...spec }" :size="id > 5 ? 56 : 72" />
      </div>
    </DemoBlock>

    <DemoBlock name="LoadingState" code='<LoadingState label="正在讀取訂單" />'><LoadingState /></DemoBlock>
    <DemoBlock name="EmptyState" code='<EmptyState title="購物車是空的" message="……">下一步</EmptyState>'>
      <EmptyState title="購物車是空的" message="先挑一支今天想沖的。"
        ><AppButton to="/beans">找豆子</AppButton></EmptyState
      >
    </DemoBlock>
    <DemoBlock
      name="ErrorState"
      code='<ErrorState :message="error.message" :loading="loading" @retry="load" />'
    >
      <ErrorState message="連不上伺服器，請檢查網路後再試一次。" />
    </DemoBlock>
  </div>
</template>
