<script setup>
import { computed, ref } from 'vue'
import BeanThumb from '@/components/bean/BeanThumb.vue'
import QuantityStepper from '@/components/ui/QuantityStepper.vue'
import BeanTitle from './BeanTitle.vue'
import InlineAlert from './InlineAlert.vue'
import { price } from '@/lib/format'
import { FLAVORS, PROCESSES, WEIGHTS, beanTitle } from '@/lib/labels'

const props = defineProps({
  item: { type: Object, required: true },
  error: { type: String, default: '' },
})
defineEmits(['quantity', 'remove'])

/** 正在打字時先不換數量，免得別處的更新蓋掉打到一半的字 */
const typing = ref(null)
const shown = computed(() => typing.value ?? props.item.quantity)
/** 切換分頁也會觸發 focusout，但游標還在那一格，回來會接著打 */
const leave = (e) => document.activeElement !== e.target && (typing.value = null)

const title = computed(() => beanTitle(props.item.product))
const max = computed(() => Math.min(20, props.item.stock))
/** 庫存夠卻買不到，就是下架了 */
const problem = computed(() => {
  const { available, stock, quantity } = props.item
  if (available) return null
  if (stock === 0) return { text: '已售完，請先移除。' }
  if (stock >= quantity) return { text: '這支豆子暫停販售，請先移除。', off: true }
  return { text: `現在只剩 ${stock} 包。`, fix: max.value }
})
</script>

<template>
  <li class="line" :aria-busy="item.busy || undefined">
    <BeanThumb :bean="item.product" :size="84" :class="{ 'opacity-45': problem }" />
    <div class="what">
      <RouterLink
        :to="`/beans/${item.product.id}`"
        class="font-display text-[1.15em] leading-snug font-black [overflow-wrap:anywhere] hover:underline"
        ><BeanTitle :name="`${item.product.country} ${item.product.name}`" :roast="item.product.roast"
      /></RouterLink>
      <p class="leading-snug">
        {{ FLAVORS[item.product.flavor].label }}，{{ PROCESSES[item.product.process].label }}
      </p>
      <p class="leading-snug">
        {{ WEIGHTS[item.weight].label
        }}<template v-if="item.price !== null">，一包 {{ price(item.price) }}</template>
      </p>
      <p v-if="!problem && item.stock <= 5" class="text-zhu-deep">只剩 {{ item.stock }} 包</p>
    </div>
    <div class="row">
      <QuantityStepper
        class="count"
        :model-value="shown"
        :max="max"
        :disabled="problem && !problem.fix"
        :label="`${title}，${WEIGHTS[item.weight].label}的數量`"
        @input="typing ??= item.quantity"
        @change="typing = null"
        @focusout="leave"
        @update:model-value="$emit('quantity', $event)"
      />
      <p class="sum" :class="{ 'text-mo-soft line-through': problem }">
        {{ item.price === null ? '' : price(item.subtotal) }}
      </p>
      <button
        type="button"
        class="drop link"
        :aria-label="`移除 ${title}，${WEIGHTS[item.weight].label}`"
        @click="$emit('remove', $event)"
      >
        移除
      </button>
    </div>
    <div class="note">
      <p v-if="problem" class="flex flex-wrap items-center gap-x-4 text-zhu-deep">
        {{ problem.text
        }}<button
          v-if="problem.fix"
          type="button"
          class="link min-h-11"
          @click="$emit('quantity', problem.fix)"
        >
          改成 {{ problem.fix }} 包
        </button>
      </p>
      <InlineAlert :message="error" />
    </div>
  </li>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  .line {
    @apply grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 border-b border-mo py-5;
  }
  /* 下面接著打孔線，不用再畫一條 */
  .line:last-child {
    @apply max-lg:border-b-0;
  }
  .what {
    @apply min-w-0 self-start;
  }
  .row {
    @apply col-span-2 flex flex-wrap items-center gap-x-4;
  }
  .sum {
    @apply flex-1 text-right font-display text-[1.15em] font-black whitespace-nowrap tabular-nums;
  }
  .drop {
    @apply min-h-11 whitespace-nowrap;
  }
  .note {
    @apply col-span-2;
  }
  .note:not(:has(p, div > div)) {
    @apply hidden;
  }
  @media (width < 48rem) {
    .sum {
      @apply order-last;
    }
  }
  @media (width >= 48rem) {
    .line {
      @apply grid-cols-[auto_1fr_auto_7.5rem_auto] gap-x-6;
    }
    .row {
      @apply contents;
    }
    .note {
      @apply col-start-2 col-end-6;
    }
  }
}
</style>
