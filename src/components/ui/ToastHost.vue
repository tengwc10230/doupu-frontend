<script setup>
import { nextTick, ref, watch } from 'vue'
import { useToastStore } from '@/stores/toast'
import ToastItem from './ToastItem.vue'

const toast = useToastStore()
const host = ref(null)

// 用 popover 放到最上層，開著對話框時也看得到；每次有新訊息就重新疊到最上面
watch(
  () => toast.list.at(-1)?.id,
  async () => {
    await nextTick()
    if (!host.value?.showPopover) return
    if (host.value.matches(':popover-open')) host.value.hidePopover()
    if (toast.list.length) host.value.showPopover()
  },
)
</script>

<template>
  <div
    ref="host"
    popover="manual"
    role="region"
    aria-label="提示訊息"
    class="inset-x-0 top-auto bottom-0 m-0 w-full max-w-none overflow-visible bg-transparent p-3 text-mo sm:right-0 sm:left-auto sm:w-[27rem] sm:p-5"
  >
    <TransitionGroup tag="ul" name="toast" class="grid gap-2">
      <ToastItem v-for="t in toast.list" :key="t.id" :toast="t" @close="toast.dismiss(t.id)" />
    </TransitionGroup>
  </div>
  <!-- 報讀用：popover 關著時不在無障礙樹裡，所以另外放一份常駐的 -->
  <div class="sr-only" aria-live="polite">{{ toast.list.at(-1)?.message }}</div>
</template>

<style scoped>
@layer components {
  .toast-enter-from {
    transform: translateY(100%);
  }
  .toast-leave-to {
    opacity: 0;
  }
  .toast-enter-active,
  .toast-leave-active {
    transition:
      transform 0.25s cubic-bezier(0.2, 0.9, 0.3, 1),
      opacity 0.15s;
  }
}
</style>
