<script setup>
import EmptyState from '@/components/ui/EmptyState.vue'
import AppButton from '@/components/ui/AppButton.vue'
</script>

<template>
  <EmptyState heading="h1" title="圖鑑裡沒有這一頁" message="網址可能打錯了，或這一頁已經拿掉。">
    <AppButton to="/beans">看全部豆子</AppButton>
    <RouterLink to="/" class="link">回首頁</RouterLink>
  </EmptyState>
</template>
