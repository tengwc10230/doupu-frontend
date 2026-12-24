<script setup>
import { computed, watch } from 'vue'
import BeanGrid from '@/components/bean/BeanGrid.vue'
import BeanTable from '@/components/shop/BeanTable.vue'
import FilterTable from '@/components/shop/FilterTable.vue'
import NoResult from '@/components/shop/NoResult.vue'
import SearchBox from '@/components/shop/SearchBox.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import PageNav from '@/components/ui/PageNav.vue'
import { SORTS, useBeanFilters } from '@/composables/useBeanFilters'
import { useRequest } from '@/composables/useRequest'

const PAGE_SIZE = 12
const { filters, active, update, clear } = useBeanFilters()

const { data, error, loading, reload } = useRequest(() => {
  const { view, ...query } = filters.value
  return { path: '/products', query: { ...query, pageSize: PAGE_SIZE } }
})
const beans = computed(() => data.value?.items ?? [])
const info = computed(() => data.value?.pageInfo)

// 網址的頁碼超過最後一頁（例如篩選後變少、或舊連結）就退回最後一頁
watch(info, (i) => {
  if (i && i.totalPages > 0 && filters.value.page > i.totalPages)
    update({ page: i.totalPages }, { replace: true })
})

const bind = (key) => computed({ get: () => filters.value[key], set: (v) => update({ [key]: v }) })
const roast = bind('roast')
const flavor = bind('flavor')
const sort = bind('sort')
const q = bind('q')
const summary = computed(() => {
  if (!info.value) return loading.value ? '正在翻找' : ''
  return `${info.value.total} 支`
})
const paging = computed(() => {
  const { page, totalPages } = info.value ?? {}
  return totalPages > 1 ? `，第 ${page} 頁，共 ${totalPages} 頁` : ''
})
</script>

<template>
  <div class="page pb-20 md:pb-28">
    <header
      class="grid grid-cols-[minmax(0,1fr)] items-end gap-x-10 gap-y-4 pt-8 pb-6 md:grid-cols-[1fr_minmax(18rem,26rem)] md:pt-7 md:pb-5"
    >
      <h1 class="headline md:text-[3.25rem]">全部豆子</h1>
      <SearchBox v-model="q" />
    </header>

    <FilterTable v-model:roast="roast" v-model:flavor="flavor" :active="active" @clear="clear" />

    <div
      id="list"
      class="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 pb-4 md:gap-x-6 md:pt-2.5 md:pb-2.5"
    >
      <p role="status" class="mr-auto">
        {{ summary }}<span class="max-md:sr-only">{{ paging }}</span>
        <button v-if="active" type="button" class="link ml-3 min-h-11 max-md:hidden" @click="clear">
          清除條件
        </button>
      </p>
      <label class="relative">
        <span class="sr-only">排序</span>
        <select
          v-model="sort"
          class="min-h-11 cursor-pointer appearance-none border-b border-mo bg-transparent pr-6 pl-1"
        >
          <option v-for="s in SORTS" :key="s.value" :value="s.value">{{ s.label }}</option>
        </select>
        <svg
          viewBox="0 0 10 6"
          class="pointer-events-none absolute top-1/2 right-1 w-2.5 -translate-y-1/2"
          aria-hidden="true"
        >
          <path d="M0 0h10L5 6z" fill="currentColor" />
        </svg>
      </label>
      <div role="group" aria-label="顯示方式" class="flex border border-mo">
        <button
          v-for="v in [
            { value: 'plate', label: '圖版' },
            { value: 'table', label: '對照表' },
          ]"
          :key="v.value"
          type="button"
          class="min-h-11 px-3 md:px-4"
          :class="filters.view === v.value ? 'bg-huang' : 'hover:bg-paper-dim'"
          :aria-pressed="filters.view === v.value"
          @click="update({ view: v.value, page: filters.page }, { replace: true })"
        >
          {{ v.label }}
        </button>
      </div>
    </div>

    <ErrorState
      v-if="error"
      title="豆子沒有印出來"
      :message="error.message"
      :loading="loading"
      @retry="reload"
    />
    <NoResult v-else-if="info?.total === 0 && !loading" :filters="filters" @clear="clear" />
    <template v-else>
      <h2 class="sr-only">豆子清單</h2>
      <BeanTable
        v-if="filters.view === 'table' && beans.length"
        :beans="beans"
        class="transition-opacity"
        :class="{ 'opacity-40': loading }"
      />
      <BeanGrid v-else :beans="beans" :placeholders="PAGE_SIZE" :loading="loading" />
      <PageNav v-if="info" :page-info="info" class="mt-12" />
    </template>
  </div>
</template>
