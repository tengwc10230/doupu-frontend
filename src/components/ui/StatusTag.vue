<script setup>
/** 狀態標籤。用 labels.js 的 ORDER_STATUS 或 PAYMENT_STATUS：<StatusTag v-bind="ORDER_STATUS[order.status]" /> */
defineProps({ label: { type: String, required: true }, tone: { type: String, default: 'plain' } })
</script>

<template>
  <span
    class="inline-block border px-2 leading-[1.6] whitespace-nowrap"
    :class="
      {
        solid: 'border-mo bg-mo text-paper',
        accent: 'border-zhu-field bg-zhu-field text-white',
        plain: 'border-mo',
        muted: 'border-mo-soft text-mo-soft',
      }[tone]
    "
    >{{ label }}</span
  >
</template>
