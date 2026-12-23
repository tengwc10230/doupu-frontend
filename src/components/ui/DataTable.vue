<script setup>
/**
 * 表格。手機上每一列變成一張「欄名：內容」的紀錄，不必橫向捲動。
 * columns: [{ key, label, align?: 'right', wide?: true（手機上獨占一行、不顯示欄名）, class? }]
 * 每格可用插槽 #cell-<key>="{ row, value }" 自訂。
 */
defineProps({
  caption: { type: String, required: true },
  columns: { type: Array, required: true },
  rows: { type: Array, required: true },
  rowKey: { type: String, default: 'id' },
})
</script>

<template>
  <!-- 手機上改了 display，role 要補回來，報讀軟體才認得是表格 -->
  <table role="table">
    <caption class="sr-only">
      {{
        caption
      }}
    </caption>
    <thead role="rowgroup">
      <tr role="row">
        <th
          v-for="c in columns"
          :key="c.key"
          role="columnheader"
          scope="col"
          :class="[c.class, { right: c.align === 'right' }]"
        >
          {{ c.label }}
        </th>
      </tr>
    </thead>
    <tbody role="rowgroup">
      <tr v-for="row in rows" :key="row[rowKey]" role="row">
        <td
          v-for="c in columns"
          :key="c.key"
          role="cell"
          :data-label="c.label"
          :class="[c.class, { right: c.align === 'right', wide: c.wide }]"
        >
          <slot :name="`cell-${c.key}`" :row="row" :value="row[c.key]">{{ row[c.key] }}</slot>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  table {
    @apply w-full border-collapse border-y-4 border-mo;
  }
  @media (width >= 48rem) {
    th {
      @apply border-b border-mo px-3 py-2 text-left font-display font-black whitespace-nowrap;
    }
    td {
      @apply border-b border-mo/35 px-3 py-3 align-middle;
    }
    tr:last-child td {
      @apply border-b-0;
    }
    tbody tr:hover {
      @apply bg-paper-dim;
    }
    .right {
      @apply text-right tabular-nums;
    }
  }
  @media (width < 48rem) {
    table,
    tbody,
    tr {
      @apply block;
    }
    thead {
      @apply sr-only;
    }
    tr {
      @apply py-3;
    }
    tr + tr {
      @apply border-t border-mo;
    }
    td {
      @apply flex items-center justify-between gap-6 py-1 text-right;
    }
    td::before {
      content: attr(data-label);
      @apply shrink-0 text-mo-soft;
    }
    td.wide {
      @apply block text-left;
    }
    td.wide::before {
      content: none;
    }
  }
}
</style>
