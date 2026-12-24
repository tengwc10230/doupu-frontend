<script setup>
import { computed, ref } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import InlineAlert from './InlineAlert.vue'
import PaymentNote from './PaymentNote.vue'
import { usePayment } from '@/composables/usePayment'
import { describeOrder } from './orderStory'

/**
 * 訂單現在怎麼了、接下來能做什麼。check 是查付款的進度（見 usePaymentCheck）。
 * 按「再查一次」發出 check；付不了時發出 stale，請外面重讀訂單。預設插槽放在按鈕下面。
 */
const props = defineProps({
  order: { type: Object, required: true },
  check: { type: String, default: '' },
  heading: { type: String, default: 'h2' },
})
const emit = defineEmits(['stale', 'check'])

const story = computed(() => describeOrder(props.order, props.check))
const { starting, pay } = usePayment()
const error = ref('')
const limited = ref(false) // 這張訂單開過太多次付款，再按也沒用
const canPay = computed(() => story.value.canPay && !limited.value)
const checkFirst = computed(() => story.value.checkFirst || !canPay.value)

async function start() {
  error.value = ''
  try {
    await pay(props.order.id)
  } catch (e) {
    error.value = `沒有開始付款：${e.message}`
    limited.value = e.code === 'PAYMENT_LIMIT'
    if (e.code === 'ORDER_NOT_PAYABLE') emit('stale')
  }
}
</script>

<template>
  <section class="max-w-[44rem]">
    <div aria-live="polite">
      <component :is="heading" class="text-[clamp(1.75rem,3.2vw,2.625rem)] leading-tight text-balance">{{
        story.title
      }}</component>
      <p class="mt-2">{{ story.text }}</p>
    </div>
    <InlineAlert :message="error" class="mt-4 empty:hidden" />
    <div v-if="canPay || story.canCheck" class="actions">
      <AppButton v-if="canPay" :variant="checkFirst ? 'line' : 'ink'" :loading="starting" @click="start">{{
        starting ? '正在前往綠界' : story.payLabel
      }}</AppButton>
      <AppButton
        v-if="story.canCheck"
        :variant="checkFirst ? 'ink' : 'line'"
        :loading="check === 'asking'"
        :class="{ '-order-1': checkFirst }"
        @click="emit('check')"
        >{{ check === 'asking' ? '查詢中' : '再查一次' }}</AppButton
      >
    </div>
    <p v-if="canPay && story.note" class="mt-3">{{ story.note }}</p>
    <slot />
    <PaymentNote v-if="canPay" class="mt-4 max-w-[30rem]" />
  </section>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  /* 手機上下排、桌機並排，兩顆一樣寬 */
  .actions {
    @apply mt-5 grid max-w-[30rem] auto-cols-fr gap-3 sm:grid-flow-col;
  }
}
</style>
