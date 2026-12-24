<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import ChoiceGroup from '@/components/ui/ChoiceGroup.vue'
import { useSession } from '@/composables/useSession'
import { WEIGHTS, beanTitle } from '@/lib/labels'
import { inStock } from '@/lib/beans'
import { price } from '@/lib/format'

/** 小卡片用的購買：選重量，按一下加入一包。成功後發出 added。 */
const props = defineProps({ bean: { type: Object, required: true } })
const emit = defineEmits(['added'])
const { addToCart } = useSession()
const weight = ref(null)
const busy = ref(false)
const done = ref(false)
let timer

const options = computed(() =>
  props.bean.variants.map((v) => ({
    value: v.weight,
    label: WEIGHTS[v.weight].label,
    note: v.stock ? price(v.price) : '售完',
    disabled: !v.stock,
  })),
)
watch(
  () => props.bean.id,
  () => {
    weight.value = options.value.find((o) => !o.disabled)?.value ?? null
    done.value = false
  },
  { immediate: true },
)

async function buy() {
  if (busy.value) return
  busy.value = true
  const v = props.bean.variants.find((o) => o.weight === weight.value)
  const ok = await addToCart({
    variantId: v.id,
    productId: props.bean.id,
    quantity: 1,
    label: `${beanTitle(props.bean)}，${WEIGHTS[v.weight].label}\u00a01\u00a0包`,
  })
  busy.value = false
  if (!ok) return
  emit('added')
  done.value = true
  clearTimeout(timer)
  timer = setTimeout(() => (done.value = false), 1800)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div data-buy>
    <ChoiceGroup v-model="weight" legend="重量" hide-legend :options="options" />
    <AppButton
      block
      class="mt-2.5"
      :class="{ 'border-zhu-field! bg-zhu-field! text-white!': done }"
      :disabled="!inStock(bean)"
      :loading="busy"
      @click="buy"
      >{{ !inStock(bean) ? '售完' : done ? '已加入' : '加入購物車' }}</AppButton
    >
  </div>
</template>
