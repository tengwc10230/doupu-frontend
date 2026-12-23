<script setup>
import { computed } from 'vue'

/** 蓋在單子上的朱砂印。旁邊已有文字說明狀態，所以報讀時略過。 */
const props = defineProps({
  status: { type: String, required: true },
  /** 還分不清有沒有付款，先不說待付 */
  unsure: Boolean,
})
const words = computed(
  () =>
    (props.unsure && '待查') ||
    { pending_payment: '待付', paid: '付訖', shipped: '寄出', completed: '完成', cancelled: '作廢' }[
      props.status
    ],
)
</script>

<template>
  <span
    class="stamp"
    :class="{ hollow: ['cancelled', 'pending_payment'].includes(status) }"
    aria-hidden="true"
    >{{ words }}</span
  >
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  .stamp {
    @apply inline-block border-4 border-zhu-field bg-zhu-field p-[0.12em] font-display leading-none font-black text-paper [writing-mode:vertical-rl];
    font-size: var(--stamp, 40px);
    letter-spacing: 0.04em;
    rotate: -5deg;
    animation: stamp 0.32s cubic-bezier(0.2, 0.9, 0.3, 1) both;
  }
  .hollow {
    @apply bg-transparent text-zhu-field;
  }
  @keyframes stamp {
    from {
      transform: scale(1.7);
      opacity: 0;
    }
  }
}
</style>
