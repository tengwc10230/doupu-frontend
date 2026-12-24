<script setup>
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import ChoiceGroup from '@/components/ui/ChoiceGroup.vue'
import QuantityStepper from '@/components/ui/QuantityStepper.vue'
import { useSession } from '@/composables/useSession'
import { WEIGHTS, beanTitle } from '@/lib/labels'
import { price } from '@/lib/format'
import { saving, variantOf } from '@/lib/beans'

/**
 * 選重量、數量，加入購物車。每次加入後發出 added，讓頁面重讀庫存。
 * 頁內的按鈕不在畫面裡時，底部改放固定購買列，兩顆不會同時出現。
 */
const props = defineProps({ bean: { type: Object, required: true } })
const emit = defineEmits(['added'])
const MOST = 20 // 購物車同一規格的上限
const FEW = 5

const { addToCart } = useSession()
const weight = ref(null)
const quantity = ref(1)
const adding = ref(false)
const done = ref(false)
let touched = false // 客人動過重量或數量，或按過購買
let timer

const options = computed(() =>
  Object.entries(WEIGHTS).map(([value, w]) => {
    const v = variantOf(props.bean, value)
    return { value, ...w, price: v?.price, stock: v?.stock ?? 0, disabled: !v?.stock }
  }),
)
const variant = computed(() => (weight.value ? variantOf(props.bean, weight.value) : null))
const max = computed(() => Math.max(1, Math.min(MOST, variant.value?.stock ?? 1)))
const soldOut = computed(() => !variant.value?.stock)
const saves = computed(() => saving(props.bean))

// 換豆子，或客人還沒動手（先顯示的是上次看的庫存），就選第一個有貨的。選好的重量看到一半賣完，不自動換成另一種（價格不同），由客人自己改；全賣完才收起
watch(
  () => [props.bean.id, options.value.map((o) => o.stock).join()],
  ([id], old) => {
    if (id !== old?.[0]) {
      quantity.value = 1
      touched = false
    }
    if (!touched || !weight.value || options.value.every((o) => !o.stock))
      weight.value = options.value.find((o) => o.stock)?.value ?? null
  },
  { immediate: true },
)
watch(max, (m) => (quantity.value = Math.max(1, Math.min(quantity.value, m))))

async function submit() {
  if (soldOut.value || adding.value) return
  touched = true
  adding.value = true
  const label = `${beanTitle(props.bean)}，${WEIGHTS[weight.value].label}\u00a0${quantity.value}\u00a0包`
  const ok = await addToCart({
    variantId: variant.value.id,
    productId: props.bean.id,
    quantity: quantity.value,
    label,
  })
  adding.value = false
  emit('added')
  if (!ok) return
  done.value = true
  clearTimeout(timer)
  timer = setTimeout(() => (done.value = false), 1800)
}
onBeforeUnmount(() => clearTimeout(timer))

const spot = useTemplateRef('spot') // 頁內的購買按鈕，售完時是售完說明
const bar = useTemplateRef('bar')
const barShown = ref(false)
let observer
const root = document.documentElement.style
function observe() {
  observer?.disconnect()
  root.setProperty('--buy-bar', `${bar.value.offsetHeight}px`)
  // 扣掉固定列的高度：頁內按鈕從固定列後面露出來的那一刻才換手
  observer = new IntersectionObserver(([e]) => (barShown.value = !e.isIntersecting), {
    rootMargin: `0px 0px -${bar.value.offsetHeight}px`,
  })
  observer.observe(spot.value)
}
onMounted(() => {
  observe()
  addEventListener('resize', observe) // 轉向後安全區和固定列高度會變
})
watch(() => !weight.value, observe, { flush: 'post' })
onBeforeUnmount(() => {
  observer?.disconnect()
  root.removeProperty('--buy-bar')
  removeEventListener('resize', observe)
})
</script>

<template>
  <form v-if="weight" @submit.prevent="submit" @click="touched = true" @input="touched = true">
    <ChoiceGroup v-model="weight" legend="重量" hide-legend :options="options">
      <template #option="{ option }">
        <span class="py-1">
          <span class="font-display text-[1.25rem] font-black">{{ option.label }}</span>
          <span class="ml-2 text-[1rem]">{{ option.grams }}</span>
        </span>
        <span class="pb-1" :class="{ 'line-through': option.disabled }">{{ price(option.price) }}</span>
        <span v-if="option.disabled" class="pb-1">售完</span>
      </template>
    </ChoiceGroup>
    <div ref="spot" data-buy class="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
      <QuantityStepper v-model="quantity" :max="max" class="shrink-0" />
      <!-- 固定在數量右邊：金額變長也不換行，不然手指按下時按鈕會跑掉 -->
      <AppButton
        type="submit"
        :disabled="soldOut"
        :loading="adding"
        class="whitespace-nowrap max-lg:px-2"
        :class="{ stamped: done }"
      >
        <template v-if="done">已加入</template>
        <template v-else-if="soldOut">售完</template>
        <!-- 窄的時候放不下金額，改寫在下面那行 -->
        <template v-else
          >加入購物車<b class="tabular-nums max-lg:hidden">{{ price(variant.price * quantity) }}</b></template
        >
      </AppButton>
    </div>
    <p class="mt-2 min-h-[1.7em]">
      <span v-if="soldOut" class="text-zhu-deep">這個重量剛賣完，可以改選另一種。</span
      ><span v-else-if="variant.stock <= FEW" class="text-zhu-deep">只剩 {{ variant.stock }} 包。</span
      ><template v-else-if="quantity >= MOST">一次最多買 {{ MOST }} 包。</template
      ><span v-if="!soldOut && quantity > 1" class="lg:hidden"
        >{{ quantity }} 包共 {{ price(variant.price * quantity) }}。</span
      ><template v-if="saves">1 磅比兩包半磅省 {{ price(saves) }}。</template>賣的是整顆咖啡豆，沒有磨粉。
    </p>
  </form>
  <div v-else ref="spot" class="border-y-4 border-zhu py-5">
    <p class="font-display text-[1.5rem] leading-snug font-black text-zhu-deep">這支豆子賣完了</p>
    <p>
      原價<template v-for="(o, i) in options" :key="o.value"
        >{{ i ? '，' : '' }}{{ o.label }} {{ price(o.price) }}</template
      >。<slot name="sold-out" />
    </p>
  </div>

  <div ref="bar" data-bar :data-buy="barShown || null" class="bar" :class="{ shown: barShown }">
    <p class="min-w-0 truncate font-display text-[1.375rem] font-black max-md:sr-only">
      {{ beanTitle(bean) }}
    </p>
    <p class="min-w-0 flex-1 leading-tight md:text-right">
      <template v-if="variant">
        <span class="block text-[1rem]"
          >{{ WEIGHTS[weight].label }}<template v-if="quantity > 1">，{{ quantity }} 包</template></span
        >
        <b class="text-[1.3125rem] whitespace-nowrap tabular-nums">{{ price(variant.price * quantity) }}</b>
      </template>
      <template v-else>
        <span class="block text-[1rem]">{{ options[0].label }}</span>
        <b class="text-[1.3125rem] whitespace-nowrap text-mo-soft tabular-nums">{{
          price(options[0].price)
        }}</b>
      </template>
    </p>
    <AppButton
      :disabled="soldOut"
      :loading="adding"
      class="w-[60%] whitespace-nowrap md:w-72"
      :class="{ stamped: done }"
      @click="submit"
      >{{ soldOut ? '售完' : done ? '已加入' : '加入購物車' }}</AppButton
    >
  </div>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .bar {
    @apply invisible fixed inset-x-0 bottom-0 z-20 flex translate-y-full items-center gap-4 border-t-2 border-mo bg-paper px-gutter pt-2.5 md:gap-8;
    padding-bottom: calc(10px + env(safe-area-inset-bottom));
  }
  /* 只有出現時滑入；收起要立刻，才不會蓋到剛露出來的頁內按鈕 */
  .bar.shown {
    @apply visible translate-y-0;
    transition: translate 0.2s cubic-bezier(0.2, 0.9, 0.3, 1);
  }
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
