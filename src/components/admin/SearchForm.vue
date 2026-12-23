<script setup>
import { ref, watch } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import FormField from '@/components/ui/FormField.vue'

/** 後台列表的搜尋列；送出或清空才搜尋 */
const model = defineModel({ type: String, default: '' })
defineProps({ hint: { type: String, default: '' } })
const text = ref(model.value)
watch(model, (v) => (text.value = v))
const search = () => (model.value = text.value.trim())
</script>

<template>
  <form role="search" class="flex items-end" @submit.prevent="search">
    <div class="min-w-0 flex-1">
      <FormField
        v-model="text"
        label="搜尋"
        type="search"
        enterkeyhint="search"
        maxlength="50"
        :placeholder="hint"
        @search="search"
      />
    </div>
    <AppButton type="submit" class="-ml-px px-5!">找</AppButton>
  </form>
</template>
