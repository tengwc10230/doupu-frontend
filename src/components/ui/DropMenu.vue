<script setup>
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'

/** 頁首的下拉選單：換頁、按 Esc、焦點離開就收起。#button 是按鈕內容，預設插槽放 <li>。 */
defineProps({ label: { type: String, default: undefined }, side: { type: String, default: 'right' } })
const route = useRoute()
const menu = ref(null)

const close = () => menu.value && (menu.value.open = false)
watch(() => route.fullPath, close)

function onEscape() {
  if (!menu.value.open) return
  close()
  menu.value.querySelector('summary').focus()
}
const onFocusOut = (e) => menu.value?.contains(e.relatedTarget) || close() // 登出時選單先消失，才輪到失去焦點
</script>

<template>
  <details ref="menu" class="relative min-w-0" @keydown.esc="onEscape" @focusout="onFocusOut">
    <summary
      class="flex min-h-11 list-none items-center gap-1.5 whitespace-nowrap max-[359px]:gap-1 [&::-webkit-details-marker]:hidden"
      :aria-label="label"
    >
      <slot name="button" />
    </summary>
    <!-- tabindex 讓滑鼠點選單空白處時不會被當成離開 -->
    <ul
      tabindex="-1"
      class="absolute z-30 mt-1 w-44 border-2 border-mo bg-paper outline-none"
      :class="side === 'left' ? 'left-0' : 'right-0'"
      @click="$event.target.closest('a') && close()"
    >
      <slot />
    </ul>
  </details>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  :slotted(li) > * {
    @apply flex min-h-12 w-full items-center px-4 hover:bg-mo hover:text-paper;
  }
  :slotted(li + li) {
    @apply border-t border-mo;
  }
}
</style>
