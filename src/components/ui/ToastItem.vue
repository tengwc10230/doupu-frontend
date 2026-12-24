<script setup>
import { onBeforeUnmount, onMounted } from 'vue'
import BeanText from '@/components/bean/BeanText.vue'

const props = defineProps({ toast: { type: Object, required: true } })
const emit = defineEmits(['close'])

let timer
const start = () => (timer = setTimeout(() => emit('close'), props.toast.duration))
const hold = () => clearTimeout(timer)
onMounted(start)
onBeforeUnmount(hold)

function run() {
  emit('close')
  props.toast.action.run?.()
}
</script>

<template>
  <li
    class="flex items-stretch border-2 border-mo bg-paper leading-normal"
    @mouseenter="hold"
    @mouseleave="start"
    @focusin="hold"
    @focusout="start"
  >
    <span
      class="w-3 shrink-0"
      :class="{ success: 'bg-qing', error: 'bg-zhu', info: 'bg-huang' }[toast.tone]"
      aria-hidden="true"
    />
    <div class="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 px-3.5 py-3">
      <div class="flex-1 basis-40">
        <p :class="{ 'font-display text-[1.1875rem] font-black': toast.detail }">
          <BeanText :text="toast.message" />
        </p>
        <!-- keep-all：只在空格和標點換行，不會斷成「半／磅」 -->
        <p v-if="toast.detail" class="text-[1rem] wrap-anywhere break-keep">
          <!-- 逗號後面整段一起換行，「半磅 1 包」才不會拆開 -->
          <span v-for="part in toast.detail.match(/[^，]+，?/g)" :key="part" class="inline-block"
            ><BeanText :text="part"
          /></span>
        </p>
      </div>
      <component
        :is="toast.action.to ? 'RouterLink' : 'button'"
        v-if="toast.action"
        :to="toast.action.to"
        :class="toast.detail ? 'bg-mo px-4 text-paper hover:bg-deep' : 'link'"
        class="min-h-11 content-center whitespace-nowrap"
        @click="run"
        >{{ toast.action.label }}</component
      >
    </div>
    <button
      type="button"
      class="w-11 shrink-0 hover:bg-mo hover:text-paper"
      aria-label="關閉提示"
      @click="emit('close')"
    >
      <svg viewBox="0 0 12 12" class="mx-auto w-3 stroke-current stroke-2" aria-hidden="true">
        <path d="M1 1l10 10M11 1L1 11" />
      </svg>
    </button>
  </li>
</template>
