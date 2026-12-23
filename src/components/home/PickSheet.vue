<script setup>
import { nextTick, useTemplateRef, watch } from 'vue'
import PickCard from './PickCard.vue'

/** 手機用：選豆後從底部升起，圖版和購買按鈕立刻看得到 */
const bean = defineModel({ type: Object, default: null })
const dialog = useTemplateRef('dialog')
watch(bean, async (b) => {
  await nextTick()
  if (b && !dialog.value.open) dialog.value.showModal()
  if (!b && dialog.value?.open) dialog.value.close()
})
</script>

<template>
  <dialog
    ref="dialog"
    :aria-label="bean ? `${bean.country} ${bean.name}` : '選中的豆子'"
    @close="bean = null"
    @click.self="bean = null"
  >
    <div v-if="bean" class="relative">
      <PickCard :bean="bean" ratio="34 / 32" @added="bean = null" />
      <button type="button" class="close" aria-label="關閉" @click="bean = null">
        <svg viewBox="0 0 12 12" class="w-4 stroke-current stroke-2" aria-hidden="true">
          <path d="M1 1l10 10M11 1L1 11" />
        </svg>
      </button>
    </div>
  </dialog>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  dialog {
    @apply mx-auto mt-auto mb-0 max-h-[94svh] w-full max-w-md overscroll-contain border-t-4 border-mo bg-paper p-0 pb-[env(safe-area-inset-bottom)] text-mo backdrop:bg-mo/60;
  }
  dialog[open] {
    animation: rise 0.28s cubic-bezier(0.2, 0.9, 0.3, 1);
  }
  @keyframes rise {
    from {
      transform: translateY(100%);
    }
  }
  .close {
    @apply absolute top-3.5 right-3.5 grid size-12 place-items-center bg-paper;
  }
}
</style>
