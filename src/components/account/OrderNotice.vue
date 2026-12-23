<script setup>
import { computed, ref } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import InlineAlert from './InlineAlert.vue'
import PaymentNote from './PaymentNote.vue'
import { usePayment } from '@/composables/usePayment'
import { describeOrder } from './orderStory'

/** 訂單現在怎麼了、接下來能做什麼。付不了時發出 stale，請外面重讀訂單。 */
const props = defineProps({
  order: { type: Object, required: true },
  heading: { type: String, default: 'h2' },
})
const emit = defineEmits(['stale'])

const story = computed(() => describeOrder(props.order))
const { starting, pay } = usePayment()
const error = ref('')
const limited = ref(false) // 這張訂單開過太多次付款，再按也沒用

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
    <component :is="heading" class="text-[clamp(28px,3.2vw,42px)] leading-tight text-balance text-balance">{{
      story.title
    }}</component>
    <p class="mt-2">{{ story.text }}</p>
    <InlineAlert :message="error" class="mt-4 empty:hidden" />
    <!-- 確認中時，先等結果才是主要動作，放在付款前面 -->
    <slot />
    <div v-if="story.canPay && !limited" class="mt-5 grid justify-items-start gap-4">
      <AppButton
        :variant="order.paymentStatus === 'pending' ? 'line' : 'ink'"
        :loading="starting"
        class="max-sm:w-full"
        @click="start"
        >{{ starting ? '正在前往綠界' : story.payLabel }}</AppButton
      >
      <PaymentNote class="w-full max-w-[30rem]" />
    </div>
  </section>
</template>
