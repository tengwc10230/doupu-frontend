<script setup>
import { nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { pendingConfirm } from '@/composables/useConfirm'
import AppButton from './AppButton.vue'

const dialog = ref(null)
watch(pendingConfirm, async (ask) => {
  if (!ask) return
  await nextTick()
  if (!dialog.value.open) dialog.value.showModal()
})

function answer(value) {
  pendingConfirm.value?.resolve(value)
  pendingConfirm.value = null
  dialog.value.close()
}
// 問的是上一頁的事，換頁後就當作取消，不能在別頁按到「刪除」
const route = useRoute()
watch(
  () => route.path,
  () => pendingConfirm.value && answer(false),
)
</script>

<template>
  <!-- 按 Esc 或點外面都等於取消 -->
  <dialog
    ref="dialog"
    aria-labelledby="confirm-title"
    class="m-auto w-[min(28rem,calc(100vw-28px))] border-2 border-mo bg-paper p-0 text-mo backdrop:bg-mo/60"
    @cancel.prevent="answer(false)"
    @click.self="answer(false)"
  >
    <div
      v-if="pendingConfirm"
      class="border-t-8 p-6"
      :class="pendingConfirm.danger ? 'border-zhu' : 'border-huang'"
    >
      <h2 id="confirm-title" class="text-[1.5rem] leading-snug">{{ pendingConfirm.title }}</h2>
      <p v-if="pendingConfirm.message" class="mt-2">{{ pendingConfirm.message }}</p>
      <div class="mt-6 flex flex-wrap justify-end gap-3">
        <AppButton variant="line" autofocus @click="answer(false)">{{
          pendingConfirm.cancelLabel
        }}</AppButton>
        <AppButton :variant="pendingConfirm.danger ? 'danger' : 'ink'" @click="answer(true)">{{
          pendingConfirm.confirmLabel
        }}</AppButton>
      </div>
    </div>
  </dialog>
</template>
