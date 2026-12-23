<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'

/** 分頁。頁碼寫在網址的 ?page=，其他篩選條件會留著；只有一頁就不顯示。直接傳 API 的 pageInfo。 */
const props = defineProps({ pageInfo: { type: Object, required: true } })
const route = useRoute()

const pages = computed(() => {
  const { page, totalPages: n } = props.pageInfo
  const near = [1, page - 1, page, page + 1, n].filter((p) => p >= 1 && p <= n)
  const list = [...new Set(near)].sort((a, b) => a - b)
  // 只差一頁就補上，差更多才用刪節號
  return list.flatMap((p, i) => {
    const gap = i ? p - list[i - 1] : 1
    return gap === 2 ? [p - 1, p] : gap > 2 ? [`gap-${p}`, p] : [p]
  })
})
const to = (p) => ({ query: { ...route.query, page: p > 1 ? p : undefined } })
</script>

<template>
  <nav v-if="pageInfo.totalPages > 1" aria-label="分頁" class="flex items-stretch justify-center">
    <component
      :is="pageInfo.page > 1 ? 'RouterLink' : 'span'"
      :to="to(pageInfo.page - 1)"
      :aria-disabled="pageInfo.page <= 1 || undefined"
      class="cell"
      >上一頁</component
    >
    <template v-for="p in pages" :key="p">
      <span v-if="typeof p === 'string'" class="cell max-sm:hidden" aria-hidden="true">…</span>
      <RouterLink
        v-else
        :to="to(p)"
        class="cell num"
        :class="{ current: p === pageInfo.page, 'max-sm:hidden': Math.abs(p - pageInfo.page) > 1 }"
        :aria-label="`第 ${p} 頁`"
        :aria-current="p === pageInfo.page ? 'page' : undefined"
        >{{ p }}</RouterLink
      >
    </template>
    <component
      :is="pageInfo.page < pageInfo.totalPages ? 'RouterLink' : 'span'"
      :to="to(pageInfo.page + 1)"
      :aria-disabled="pageInfo.page >= pageInfo.totalPages || undefined"
      class="cell"
      >下一頁</component
    >
  </nav>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  .cell {
    @apply -ml-px inline-flex min-h-12 min-w-12 items-center justify-center border border-mo px-3;
  }
  a.cell:hover {
    @apply bg-mo text-paper;
  }
  .num {
    @apply font-display font-black;
  }
  .current {
    @apply bg-mo text-paper;
  }
  [aria-disabled] {
    @apply bg-paper-dim text-mo-soft;
  }
}
</style>
