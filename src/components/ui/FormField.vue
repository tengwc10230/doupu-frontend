<script setup>
import { computed, useId } from 'vue'

/**
 * 一個表單欄位：標籤、輸入框、說明、錯誤。
 * as="input|textarea|select"；select 用 options: [{ value, label }]。
 * 其他屬性（type、autocomplete、maxlength、required……）直接傳給輸入框；type="number" 會得到數字。
 */
defineOptions({ inheritAttrs: false })
const props = defineProps({
  label: { type: String, required: true },
  as: { type: String, default: 'input' },
  type: { type: String, default: 'text' },
  options: { type: Array, default: () => [] },
  error: { type: String, default: '' },
  hint: { type: String, default: '' },
  hideLabel: Boolean,
})
const model = defineModel({ type: [String, Number], default: '' })
const id = useId()
const describedBy = computed(
  () => [props.error && `${id}-error`, props.hint && `${id}-hint`].filter(Boolean).join(' ') || undefined,
)
const shared = computed(() => ({
  id,
  'aria-invalid': props.error ? 'true' : undefined,
  'aria-describedby': describedBy.value,
}))
</script>

<template>
  <div class="min-w-0">
    <label :for="id" class="mb-1 block" :class="{ 'sr-only': hideLabel }">{{ label }}</label>
    <textarea
      v-if="as === 'textarea'"
      v-model="model"
      rows="5"
      v-bind="{ ...$attrs, ...shared }"
      class="control"
    />
    <select
      v-else-if="as === 'select'"
      v-model="model"
      v-bind="{ ...$attrs, ...shared }"
      class="control select"
    >
      <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
    <input v-else v-model="model" :type="type" v-bind="{ ...$attrs, ...shared }" class="control" />
    <p v-if="error" :id="`${id}-error`" class="mt-1 text-zhu-deep">{{ error }}</p>
    <p v-if="hint" :id="`${id}-hint`" class="mt-1 text-[0.9em] text-mo-soft">{{ hint }}</p>
  </div>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  .control {
    @apply block min-h-12 w-full appearance-none border border-mo bg-white px-3 py-2 leading-normal;
  }
  .control:focus {
    @apply outline-3 outline-offset-0 outline-mo;
  }
  .control[aria-invalid] {
    @apply border-2 border-zhu-deep;
  }
  .control:disabled {
    @apply bg-paper-dim text-mo-soft;
  }
  .select {
    padding-right: 2.25rem;
    background-image:
      linear-gradient(45deg, transparent 50%, #17191d 50%),
      linear-gradient(-45deg, transparent 50%, #17191d 50%);
    background-size: 6px 6px;
    background-position:
      right 18px center,
      right 12px center;
    background-repeat: no-repeat;
  }
}
</style>
