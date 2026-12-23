<script setup>
import { useRoute } from 'vue-router'
import ProductEditor from '@/components/admin/ProductEditor.vue'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useResource } from '@/composables/useResource'

const { id } = useRoute().params
const { data: product, error, loading, load } = useResource(`/admin/products/${id}`)
if (id) load()
</script>

<template>
  <div class="page pb-20">
    <PageHeader :title="id ? '編輯商品' : '新增商品'">
      <template #note>{{
        id ? '改完先看校樣，再存檔。' : '選好欄位，圖版就印好了，不用上傳照片。'
      }}</template>
    </PageHeader>
    <EmptyState
      v-if="error?.status === 404"
      class="px-0!"
      title="找不到這支豆子"
      message="可能已經被刪除了。"
    >
      <AppButton to="/admin/products">回商品列表</AppButton>
    </EmptyState>
    <ErrorState
      v-else-if="error"
      class="px-0!"
      title="讀不到這支豆子"
      :message="error.message"
      :loading="loading"
      @retry="load"
    />
    <LoadingState v-else-if="id && !product" label="正在讀取商品" />
    <ProductEditor v-else :product="product" />
  </div>
</template>
