<script setup>
import { computed, ref, watch } from 'vue'

/** 數量調整：按加減或直接輸入，永遠落在 min–max。label 給報讀用，例如「衣索比亞 耶加雪菲的數量」。 */
const props = defineProps({
  label: { type: String, default: '數量' },
  min: { type: Number, default: 1 },
  max: { type: Number, default: 20 },
  disabled: Boolean,
})
const model = defineModel({ type: Number, required: true })
const text = ref(String(model.value))
watch(model, (v) => (text.value = String(v)))

const atMin = computed(() => model.value <= props.min)
const atMax = computed(() => model.value >= props.max)
function set(n) {
  const next = Number.isFinite(n) ? Math.min(props.max, Math.max(props.min, Math.round(n))) : model.value
  model.value = next
  text.value = String(next)
}
const typed = () => set(text.value.trim() === '' ? NaN : Number(text.value))
</script>

<template>
  <div
    role="group"
    :aria-label="label"
    class="inline-flex border border-mo bg-white"
    :class="{ 'opacity-60': disabled }"
  >
    <button type="button" aria-label="減少一包" :disabled="disabled || atMin" @click="set(model - 1)">
      <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 6h10" /></svg>
    </button>
    <input
      v-model="text"
      inputmode="numeric"
      :aria-label="label"
      :disabled="disabled"
      @change="typed"
      @keydown.up.prevent="set(model + 1)"
      @keydown.down.prevent="set(model - 1)"
      @focus="$event.target.select()"
    />
    <button type="button" aria-label="增加一包" :disabled="disabled || atMax" @click="set(model + 1)">
      <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 6h10M6 1v10" /></svg>
    </button>
  </div>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  button {
    @apply grid h-11.5 w-12 place-items-center hover:not-disabled:bg-mo hover:not-disabled:text-paper disabled:cursor-not-allowed disabled:text-mo/30;
  }
  svg {
    @apply w-3 fill-none stroke-current stroke-2;
  }
  input {
    @apply h-11.5 w-12 border-x border-mo text-center font-display text-[20px] font-black tabular-nums;
  }
}
</style>
