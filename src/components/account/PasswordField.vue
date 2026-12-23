<script setup>
import { ref } from 'vue'
import FormField from '@/components/ui/FormField.vue'

defineOptions({ inheritAttrs: false })
const model = defineModel({ type: String, default: '' })
const visible = ref(false)
</script>

<template>
  <div>
    <FormField v-model="model" v-bind="$attrs" label="密碼" :type="visible ? 'text' : 'password'" />
    <label class="mt-1 inline-flex min-h-11 items-center gap-2">
      <input v-model="visible" type="checkbox" class="size-5 accent-mo" />顯示密碼
    </label>
  </div>
</template>
