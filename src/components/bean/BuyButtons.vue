<script setup>
import { ref } from 'vue'
import { useSession } from '@/composables/useSession'
import { WEIGHTS, beanTitle } from '@/lib/labels'
import { price } from '@/lib/format'

/** 兩種重量各一顆按鈕，按一下加入一包。成功後發出 added。 */
const props = defineProps({ bean: { type: Object, required: true } })
const emit = defineEmits(['added'])
const { addToCart } = useSession()
const busy = ref(null)
const done = ref(null)

async function buy(v) {
  if (busy.value) return
  busy.value = v.id
  const ok = await addToCart({
    variantId: v.id,
    productId: props.bean.id,
    quantity: 1,
    label: `${beanTitle(props.bean)}，${WEIGHTS[v.weight].label}\u00a01\u00a0包`,
  })
  busy.value = null
  if (!ok) return
  emit('added')
  done.value = v.id
  setTimeout(() => (done.value = null), 1400)
}
</script>

<template>
  <div data-buy class="flex gap-2.5">
    <button
      v-for="v in bean.variants"
      :key="v.id"
      type="button"
      class="buy"
      :class="{ done: done === v.id }"
      :disabled="!v.stock"
      :aria-busy="busy === v.id"
      :aria-label="`${beanTitle(bean)}，${WEIGHTS[v.weight].label}，${v.stock ? `${price(v.price)}，加入購物車` : '售完'}`"
      @click="buy(v)"
    >
      <template v-if="done === v.id">已加入</template>
      <template v-else>
        <span class="block"
          >{{ WEIGHTS[v.weight].label }} <b>{{ v.stock ? price(v.price) : '售完' }}</b></span
        >
        <span v-if="v.stock" class="mt-1 block">加入購物車</span>
      </template>
    </button>
  </div>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .buy {
    @apply min-h-17 flex-1 basis-0 border-2 border-mo px-2 leading-tight whitespace-nowrap transition-colors duration-150 hover:bg-mo hover:text-paper;
  }
  .buy[aria-busy='true'] {
    @apply cursor-progress bg-paper-dim text-mo;
  }
  .buy:disabled {
    @apply cursor-not-allowed border-mo-soft bg-transparent text-mo-soft;
  }
  .done,
  .done:hover {
    @apply border-zhu-field bg-zhu-field text-white;
  }
}
</style>
