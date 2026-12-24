<script setup>
import { computed, useId } from 'vue'

/**
 * 一排格子狀的選項，單選或複選（multiple，v-model 是陣列）。
 * options: [{ value, label, note?, disabled? }]。插槽 #option="{ option, checked }" 可換掉格子內容。
 */
const props = defineProps({
  legend: { type: String, required: true },
  options: { type: Array, required: true },
  multiple: Boolean,
  hideLegend: Boolean,
  error: { type: String, default: '' },
})
const model = defineModel({ type: [String, Number, Array], default: null })
const name = useId()
const isChecked = computed(() => (v) => (props.multiple ? model.value.includes(v) : model.value === v))
</script>

<template>
  <fieldset class="min-w-0" :aria-describedby="error ? `${name}-error` : undefined">
    <legend class="mb-1" :class="{ 'sr-only': hideLegend }">{{ legend }}</legend>
    <div class="flex border border-mo" :class="{ 'border-2 border-zhu-deep': error }">
      <label
        v-for="o in options"
        :key="o.value"
        class="cell"
        :class="{ checked: isChecked(o.value), off: o.disabled }"
      >
        <input
          v-model="model"
          :type="multiple ? 'checkbox' : 'radio'"
          :name="name"
          :value="o.value"
          :disabled="o.disabled"
          class="sr-only"
        />
        <slot name="option" :option="o" :checked="isChecked(o.value)">
          <span class="font-display font-black">{{ o.label }}</span>
          <span v-if="o.note" class="text-[0.9em] leading-snug">{{ o.note }}</span>
        </slot>
      </label>
    </div>
    <p v-if="error" :id="`${name}-error`" class="mt-1 text-zhu-deep">{{ error }}</p>
  </fieldset>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  .cell {
    @apply relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center px-2 py-2 text-center leading-tight transition-colors duration-150;
  }
  .cell + .cell {
    @apply border-l border-mo;
  }
  .cell:not(.checked, .off):hover {
    @apply bg-paper-dim;
  }
  /* 選到的是藤黃；墨色只留給主要按鈕，兩者不會看成同一種東西 */
  .checked {
    @apply bg-huang;
  }
  .off {
    @apply cursor-not-allowed text-mo-soft;
  }
  .cell:has(:focus-visible) {
    @apply z-10 outline-3 outline-offset-3 outline-mo;
  }
}
</style>
