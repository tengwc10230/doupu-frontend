<script setup>
import DataTable from '@/components/ui/DataTable.vue'
import BeanThumb from '@/components/bean/BeanThumb.vue'
import RoastMark from '@/components/bean/RoastMark.vue'
import { FLAVORS, PROCESSES, ROASTS } from '@/lib/labels'
import { price } from '@/lib/format'
import { variantOf } from '@/lib/beans'

/** 對照表：一列一支，方便比烘焙度、風味和兩種重量的價格。手機上風味併到烘焙度下面，其餘到商品頁看。 */
defineProps({ beans: { type: Array, required: true } })
const columns = [
  { key: 'name', label: '豆子', wide: true },
  { key: 'roast', label: '烘焙度' },
  { key: 'flavor', label: '風味', class: 'max-md:hidden' },
  { key: 'process', label: '處理法', class: 'max-lg:hidden' },
  { key: 'notes', label: '喝起來', class: 'max-md:hidden' },
  { key: 'half_pound', label: '半磅', align: 'right' },
  { key: 'one_pound', label: '1 磅', align: 'right' },
]
</script>

<template>
  <DataTable dense caption="咖啡豆對照表" :columns="columns" :rows="beans">
    <template #cell-name="{ row }">
      <RouterLink :to="`/beans/${row.id}`" class="group flex items-center gap-4">
        <BeanThumb :bean="row" :size="60" class="max-md:hidden" />
        <span class="leading-tight">
          <span class="block text-[15px]">{{ row.country }}</span>
          <strong class="bean-name text-[17px] group-hover:underline md:text-[20px]">{{ row.name }}</strong>
        </span>
      </RouterLink>
    </template>
    <template #cell-roast="{ row }">
      <span class="flex items-center gap-2 whitespace-nowrap"
        ><RoastMark :roast="row.roast" />{{ ROASTS[row.roast].label }}</span
      >
      <span class="block whitespace-nowrap md:hidden">{{ FLAVORS[row.flavor].label }}</span>
    </template>
    <template #cell-flavor="{ row }"
      ><span class="whitespace-nowrap">{{ FLAVORS[row.flavor].label }}</span></template
    >
    <template #cell-process="{ row }"
      ><span class="whitespace-nowrap">{{ PROCESSES[row.process].label }}</span></template
    >
    <template #cell-notes="{ row }"><span v-for="(note, i) in row.notes" :key="note" class="inline-block">{{ note }}{{ i < row.notes.length - 1 ? '、' : '' }}</span></template>
    <template v-for="w in ['half_pound', 'one_pound']" :key="w" #[`cell-${w}`]="{ row }">
      <span class="whitespace-nowrap" :class="{ 'text-mo-soft': !variantOf(row, w).stock }"
        >{{ price(variantOf(row, w).price)
        }}<template v-if="!variantOf(row, w).stock"
          ><span class="max-md:sr-only">，</span><span class="max-md:block">售完</span></template
        ></span
      >
    </template>
  </DataTable>
</template>
