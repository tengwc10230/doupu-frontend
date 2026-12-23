<script setup>
import FormField from '@/components/ui/FormField.vue'

/** 收件資料的三個欄位；values 直接改 */
defineProps({ values: { type: Object, required: true }, errors: { type: Object, required: true } })
</script>

<template>
  <div class="grid gap-5">
    <div class="grid gap-5 sm:grid-cols-2">
      <FormField
        v-model="values.name"
        label="收件人"
        autocomplete="name"
        maxlength="50"
        :error="errors.name"
      />
      <FormField
        v-model="values.phone"
        label="手機"
        type="tel"
        inputmode="tel"
        autocomplete="tel-national"
        maxlength="16"
        placeholder="0912345678"
        :error="errors.phone"
      />
    </div>
    <FormField
      v-model="values.address"
      label="地址"
      autocomplete="street-address"
      maxlength="200"
      hint="縣市、路名、門牌和樓層"
      :error="errors.address"
    />
  </div>
</template>
