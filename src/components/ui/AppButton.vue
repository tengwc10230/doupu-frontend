<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

/** 按鈕。給 to 就是站內連結，其餘是 button。loading 時保持寬度、不能再按。 */
const props = defineProps({
  variant: { type: String, default: 'ink' }, // ink 主要｜line 次要｜danger 刪除、取消這類動作
  to: { type: [String, Object], default: null },
  type: { type: String, default: 'button' },
  loading: Boolean,
  disabled: Boolean,
  block: Boolean,
})
const tag = computed(() => (props.to ? RouterLink : 'button'))
const attrs = computed(() =>
  props.to
    ? { to: props.to }
    : {
        type: props.type,
        disabled: props.disabled || props.loading,
        'aria-busy': props.loading || undefined,
      },
)
</script>

<template>
  <component :is="tag" v-bind="attrs" class="button" :class="[variant, { 'w-full': block, loading }]">
    <!-- 文字不接點擊：按下時文字剛好更新（例如金額），Safari 會漏掉那一次 -->
    <span class="pointer-events-none inline-flex items-center gap-2"><slot /></span>
    <span v-if="loading" class="roller" aria-hidden="true" />
  </component>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  .button {
    @apply relative inline-flex min-h-12 items-center justify-center overflow-hidden border-2 border-mo px-6 py-2 text-center leading-tight transition-colors duration-150;
  }
  .ink {
    @apply bg-mo text-paper hover:border-zhu-field hover:bg-zhu-field hover:text-white;
  }
  .line {
    @apply hover:bg-mo hover:text-paper;
  }
  .danger {
    @apply border-zhu-deep text-zhu-deep hover:bg-zhu-deep hover:text-white;
  }
  .button:disabled:not(.loading) {
    @apply cursor-not-allowed border-mo-soft bg-paper-dim text-mo-soft;
  }
  .loading {
    @apply cursor-progress;
  }
  /* 送出中：一支墨輥來回滾過底邊 */
  .roller {
    @apply absolute bottom-0 left-0 h-1.5 w-1/3 bg-huang;
    animation: roll 0.9s ease-in-out infinite alternate;
  }
  @keyframes roll {
    to {
      transform: translateX(200%);
    }
  }
}
</style>
