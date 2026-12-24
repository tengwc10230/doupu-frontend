<script setup>
import { computed, ref } from 'vue'
import InlineAlert from '@/components/account/InlineAlert.vue'
import AppButton from '@/components/ui/AppButton.vue'
import { useConfirm } from '@/composables/useConfirm'
import { api } from '@/lib/api'
import { formatDate, price } from '@/lib/format'
import { useToastStore } from '@/stores/toast'

/** 店主對一張訂單能做的事：推進狀態、處理退款。成功發出 updated（新的訂單），狀態衝突發出 stale。 */
const props = defineProps({ order: { type: Object, required: true } })
const emit = defineEmits(['updated', 'stale'])
const confirm = useConfirm()
const toast = useToastStore()

const NEXT = {
  pending_payment: {
    status: 'cancelled',
    label: '取消這張訂單',
    danger: true,
    done: '訂單已取消，庫存已放回',
    ask: {
      title: '取消這張訂單？',
      message: '豆子會放回庫存，客人不能再付款。取消後不能恢復。',
      confirmLabel: '取消訂單',
      cancelLabel: '先不要',
      danger: true,
    },
  },
  paid: {
    status: 'shipped',
    label: '標記為已出貨',
    done: '已標記為已出貨',
    ask: {
      title: '豆子已經寄出了？',
      message: '客人會看到「已出貨」。標記後不能改回來。',
      confirmLabel: '已出貨',
      cancelLabel: '還沒',
    },
  },
  shipped: {
    status: 'completed',
    label: '標記為已完成',
    done: '已標記為已完成',
    ask: {
      title: '這張訂單完成了？',
      message: '完成後就不能再改狀態。',
      confirmLabel: '已完成',
      cancelLabel: '還沒',
    },
  },
}
const next = computed(() => NEXT[props.order.status])
const situation = computed(() => {
  const { status, paymentStatus, expiresAt } = props.order
  return {
    pending_payment: `等客人付款，期限是 ${formatDate(expiresAt)}，過了會自動取消。${paymentStatus === 'pending' ? '客人去過綠界，還沒收到付款。' : ''}${paymentStatus === 'failed' ? '上一次付款沒有成功。' : ''}`,
    paid: '已收到付款，可以出貨了。付款後這裡不能取消；客人要退的話，請先不要出貨，到綠界後台退款。',
    shipped: '已寄出，等客人收到。',
    completed: '這張訂單已經結束。',
    cancelled: '這張訂單不用出貨。',
  }[status]
})

const working = ref('') // 正在做哪一件
const error = ref('')
async function act(name, ask, send, done) {
  if (working.value || !(await confirm(ask))) return
  working.value = name
  error.value = ''
  try {
    emit('updated', await send())
    toast.success(`${done}。`)
  } catch (e) {
    error.value = `沒有改到：${e.message}`
    if (e.status === 409 || e.isNetwork) emit('stale')
  } finally {
    working.value = ''
  }
}
const advance = () => {
  const { status, ask, done } = next.value
  act('advance', ask, () => api.patch(`/admin/orders/${props.order.id}`, { status }), done)
}
const refund = () =>
  act(
    'refund',
    {
      title: `${price(props.order.refundDue)} 已經退給客人了？`,
      message: '這裡只做記錄，不會真的退款。請先在綠界後台退好再標記。',
      confirmLabel: '已經退好了',
      cancelLabel: '還沒',
    },
    () => api.post(`/admin/orders/${props.order.id}/refund`),
    '退款已標記完成',
  )
</script>

<template>
  <section aria-label="處理訂單" class="grid gap-5 py-7">
    <div
      v-if="order.refundDue"
      class="flex flex-wrap items-center gap-x-8 gap-y-3 border-l-8 border-zhu bg-white px-5 py-4"
    >
      <div class="flex-1 basis-72">
        <h2 class="text-[1.5rem] leading-tight text-zhu-deep">需退款 {{ price(order.refundDue) }}</h2>
        <p class="mt-1 leading-snug">
          {{ order.status === 'cancelled' ? '付款到的時候訂單已經取消。' : '客人重複付款，訂單只收一次。' }}
        </p>
      </div>
      <AppButton variant="line" :loading="working === 'refund'" @click="refund">標記已退款</AppButton>
    </div>
    <InlineAlert :message="error" class="empty:hidden" />
    <div class="flex flex-wrap items-center gap-x-8 gap-y-3">
      <p class="flex-1 basis-72">{{ situation }}</p>
      <AppButton
        v-if="next"
        :variant="next.danger ? 'danger' : 'ink'"
        :loading="working === 'advance'"
        class="max-sm:w-full"
        @click="advance"
        >{{ next.label }}</AppButton
      >
    </div>
  </section>
</template>
