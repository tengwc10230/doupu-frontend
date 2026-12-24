<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useToastStore } from '@/stores/toast'
import ToastItem from './ToastItem.vue'

const toast = useToastStore()
const host = ref(null)

// 已經到了提示要帶去的那一頁，就不必再擋著畫面
const route = useRoute()
watch(
  () => route.path,
  (path) => toast.list.filter((t) => t.action?.to === path).forEach((t) => toast.dismiss(t.id)),
)

// 用 popover 放到最上層，開著對話框時也看得到；每次有新訊息就重新疊到最上面
watch(
  () => toast.list.at(-1)?.id,
  async () => {
    await nextTick()
    if (!host.value) return
    // iOS 17 以前沒有 popover，就只靠下面的 fixed 和 z-index
    if (host.value.showPopover) {
      if (host.value.matches(':popover-open')) host.value.hidePopover()
      if (toast.list.length) host.value.showPopover()
    }
    place()
  },
)

/** 手機放頁首下方，其他放右下角；會蓋到購買按鈕（標了 data-buy 的）就換到另一邊。帳號選單打開時讓到下面。 */
const atTop = ref(false)
const top = ref(0)
function place() {
  if (!toast.list.length) return
  const box = host.value.getBoundingClientRect()
  // 後台的「商品／訂單」導覽也要讓開
  const bars = [...document.querySelectorAll('[data-top-bar]')]
  top.value = Math.max(0, ...bars.map((el) => el.getBoundingClientRect().bottom))
  const buys = [...document.querySelectorAll('[data-buy]')].map((el) => el.getBoundingClientRect())
  const covers = (y) =>
    buys.some(
      (b) => b.height && b.right > box.left && b.left < box.right && b.bottom > y && b.top < y + box.height,
    )
  const topCovers = covers(top.value)
  const bottomCovers = covers(innerHeight - box.height)
  const menuOpen = document.querySelector('header details[open]')
  atTop.value = innerWidth < 640 ? !menuOpen && (!topCovers || bottomCovers) : bottomCovers && !topCovers
}
const events = ['scroll', 'resize', 'toggle'] // toggle 不冒泡，所以用 capture 收
onMounted(() => events.forEach((e) => addEventListener(e, place, { passive: true, capture: true })))
onBeforeUnmount(() => events.forEach((e) => removeEventListener(e, place, { capture: true })))
</script>

<template>
  <div
    ref="host"
    popover="manual"
    role="region"
    aria-label="提示訊息"
    :style="atTop ? { top: `${top}px`, bottom: 'auto', '--from': '-100%' } : {}"
    class="pointer-events-none fixed z-50 *:pointer-events-auto inset-x-0 top-auto bottom-0 m-0 w-full max-w-none overflow-visible bg-transparent p-3 text-mo sm:right-0 sm:left-auto sm:w-[27rem] sm:p-5 pb-[calc(12px+env(safe-area-inset-bottom))]"
  >
    <TransitionGroup tag="ul" name="toast" class="grid gap-2">
      <ToastItem v-for="t in toast.list" :key="t.id" :toast="t" @close="toast.dismiss(t.id)" />
    </TransitionGroup>
  </div>
  <!-- 報讀用：popover 關著時不在無障礙樹裡，所以另外放一份常駐的 -->
  <div class="sr-only" aria-live="polite">
    {{ toast.list.at(-1)?.message }} {{ toast.list.at(-1)?.detail }}
  </div>
</template>

<style scoped>
@layer components {
  .toast-enter-from {
    transform: translateY(var(--from, 100%));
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
