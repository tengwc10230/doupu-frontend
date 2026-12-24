<script setup>
import { computed, ref, useId, watch } from 'vue'

/**
 * 數量調整：按加減或直接輸入，永遠落在 min–max。label 給報讀用，例如「衣索比亞 耶加雪菲的數量」。
 * 輸入被改掉時，下面會說明原因，下一次有效輸入就消失。
 */
const props = defineProps({
  label: { type: String, default: '數量' },
  min: { type: Number, default: 1 },
  max: { type: Number, default: 20 },
  disabled: Boolean,
})
const model = defineModel({ type: Number, required: true })
const text = ref(String(model.value))
const note = ref('')
const noteId = useId()
let last = model.value // 上一次由這裡送出的值
watch(model, (v) => {
  text.value = String(v)
  if (v !== last) note.value = '' // 外面改的，舊說明不再適用
  last = v
})
watch(
  () => props.max,
  () => (note.value = ''),
)

const atMin = computed(() => model.value <= props.min)
const atMax = computed(() => model.value >= props.max)
function why(n) {
  if (Number.isNaN(n)) return '請輸入數字'
  if (n > props.max) return `目前最多 ${props.max} 包`
  if (n < props.min) return `至少 ${props.min} 包`
  return Number.isInteger(n) ? '' : '只能是整數'
}
function set(n) {
  note.value = why(n)
  last = Number.isNaN(n) ? model.value : Math.min(props.max, Math.max(props.min, Math.round(n)))
  text.value = String(last)
  model.value = last
}
// 中文輸入法常打出全形數字，先轉成半形
const typed = () => set(Number(text.value.normalize('NFKC').trim() || NaN))
function onFocus({ target }) {
  target.select()
  // Safari 用 Tab 移到這裡時不理會 scroll-padding，會被手機購買列蓋住
  target.scrollIntoView?.({ block: 'nearest' })
}
</script>

<template>
  <div class="inline-block">
    <div
      role="group"
      :aria-label="label"
      class="flex w-fit border border-mo bg-white"
      :class="{ 'opacity-60': disabled }"
    >
      <button type="button" aria-label="減少一包" :disabled="disabled || atMin" @click="set(model - 1)">
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 6h10" /></svg>
      </button>
      <input
        v-model="text"
        inputmode="numeric"
        :aria-label="label"
        :aria-describedby="noteId"
        :disabled="disabled"
        @change="typed"
        @keydown.up.prevent="set(model + 1)"
        @keydown.down.prevent="set(model - 1)"
        @focus="onFocus"
      />
      <button type="button" aria-label="增加一包" :disabled="disabled || atMax" @click="set(model + 1)">
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 6h10M6 1v10" /></svg>
      </button>
    </div>
    <!-- 一直留著，內容改變時才會報讀 -->
    <span :id="noteId" role="status" class="note">{{ note }}</span>
  </div>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  button {
    @apply grid h-11.5 w-12 place-items-center hover:not-disabled:bg-mo hover:not-disabled:text-paper disabled:cursor-not-allowed disabled:text-mo/30;
  }
  .note {
    @apply mt-1 block text-[1rem] leading-snug whitespace-nowrap text-zhu-deep empty:mt-0;
  }
  svg {
    @apply w-3 fill-none stroke-current stroke-2;
  }
  input {
    @apply h-11.5 w-12 border-x border-mo text-center font-display text-[1.25rem] font-black tabular-nums;
  }
}
</style>
