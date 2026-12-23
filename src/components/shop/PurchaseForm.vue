<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import ChoiceGroup from '@/components/ui/ChoiceGroup.vue'
import QuantityStepper from '@/components/ui/QuantityStepper.vue'
import { useSession } from '@/composables/useSession'
import { WEIGHTS, beanTitle } from '@/lib/labels'
import { price } from '@/lib/format'
import { variantOf } from '@/lib/beans'

/** 選重量、數量，放進購物車。每次加入後發出 added，讓頁面重讀庫存。 */
const props = defineProps({ bean: { type: Object, required: true } })
const emit = defineEmits(['added'])
const MOST = 20 // 購物車同一規格的上限
const FEW = 5

const { addToCart } = useSession()
const weight = ref(null)
const quantity = ref(1)
const adding = ref(false)
const done = ref(false)
let timer

const options = computed(() =>
  Object.entries(WEIGHTS).map(([value, w]) => {
    const v = variantOf(props.bean, value)
    return { value, ...w, price: v?.price, stock: v?.stock ?? 0, disabled: !v?.stock }
  }),
)
const variant = computed(() => (weight.value ? variantOf(props.bean, weight.value) : null))
const max = computed(() => Math.min(MOST, variant.value?.stock ?? 1))

// 換豆子，或原本選的重量賣完了，就改選第一個有貨的
watch(
  () => [props.bean.id, options.value.map((o) => o.stock).join()],
  ([id], old) => {
    if (id !== old?.[0]) quantity.value = 1
    if (id !== old?.[0] || !variant.value?.stock)
      weight.value = options.value.find((o) => o.stock)?.value ?? null
  },
  { immediate: true },
)
watch(max, (m) => (quantity.value = Math.max(1, Math.min(quantity.value, m))))

async function submit() {
  if (!variant.value || adding.value) return
  adding.value = true
  const label = `${beanTitle(props.bean)}，${WEIGHTS[weight.value].label}${quantity.value > 1 ? ` ${quantity.value} 包` : ''}`
  const ok = await addToCart({ variantId: variant.value.id, quantity: quantity.value, label })
  adding.value = false
  emit('added')
  if (!ok) return
  done.value = true
  clearTimeout(timer)
  timer = setTimeout(() => (done.value = false), 1800)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <form v-if="weight" @submit.prevent="submit">
    <ChoiceGroup v-model="weight" legend="重量" hide-legend :options="options">
      <template #option="{ option }">
        <span class="py-1">
          <span class="font-display text-[20px] font-black">{{ option.label }}</span>
          <span class="ml-2 text-[16px]">{{ option.grams }}</span>
        </span>
        <span class="pb-1" :class="{ 'line-through': option.disabled }">{{ price(option.price) }}</span>
        <span v-if="option.disabled" class="pb-1">售完</span>
      </template>
    </ChoiceGroup>
    <div class="mt-3 flex flex-wrap items-start gap-3">
      <QuantityStepper v-model="quantity" :max="max" class="shrink-0" />
      <AppButton
        type="submit"
        :loading="adding"
        class="grow whitespace-nowrap max-lg:px-3"
        :class="{ stamped: done }"
      >
        <template v-if="done">已放進購物車</template>
        <template v-else
          >放進購物車<b class="whitespace-nowrap tabular-nums">{{
            price(variant.price * quantity)
          }}</b></template
        >
      </AppButton>
    </div>
    <p class="mt-2 min-h-[1.7em]">
      <span v-if="variant.stock <= FEW" class="text-zhu-deep">只剩 {{ variant.stock }} 包。</span>
      <template v-else-if="quantity >= MOST">一次最多買 {{ MOST }} 包。</template>
    </p>
  </form>
  <div v-else class="border-y-4 border-zhu py-5">
    <p class="font-display text-[24px] leading-snug font-black text-zhu-deep">這支豆子賣完了</p>
    <p>
      原價<template v-for="(o, i) in options" :key="o.value"
        >{{ i ? '，' : '' }}{{ o.label }} {{ price(o.price) }}</template
      >。<slot name="sold-out" />
    </p>
  </div>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .stamped {
    @apply border-zhu-field! bg-zhu-field! text-white!;
    animation: stamp 0.3s cubic-bezier(0.2, 0.9, 0.3, 1);
  }
  @keyframes stamp {
    from {
      transform: scale(1.06) rotate(-1.5deg);
    }
  }
}
</style>
