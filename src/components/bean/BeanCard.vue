<script setup>
import { computed } from 'vue'
import BeanNotes from './BeanNotes.vue'
import BeanPlate from './BeanPlate.vue'
import RoastMark from './RoastMark.vue'
import { FLAVORS, PROCESSES, ROASTS, beanTitle } from '@/lib/labels'
import { price } from '@/lib/format'
import { inStock } from '@/lib/beans'

/** 圖鑑裡的一格：圖版、豆名、烘焙度、風味、價格，整格都能點 */
const props = defineProps({ bean: { type: Object, required: true } })
const soldOut = computed(() => !inStock(props.bean))
</script>

<template>
  <article class="card">
    <div class="relative">
      <BeanPlate :bean="bean" decorative />
      <span v-if="soldOut" class="stamp">售完</span>
    </div>
    <div class="caption">
      <h3 class="bean-name leading-tight">
        <RouterLink
          :to="`/beans/${bean.id}`"
          class="after:absolute after:inset-0"
          :aria-label="beanTitle(bean)"
        >
          <span class="block font-text text-[0.72em] leading-normal font-normal">{{ bean.country }}</span>
          {{ bean.name }}
        </RouterLink>
      </h3>
      <p class="roast"><RoastMark :roast="bean.roast" />{{ ROASTS[bean.roast].label }}</p>
      <p>
        {{ FLAVORS[bean.flavor].label
        }}<span class="max-md:hidden">，{{ PROCESSES[bean.process].label }}</span>
      </p>
      <p class="notes"><BeanNotes :notes="bean.notes" /></p>
      <p class="price">
        <b>{{ price(bean.minPrice) }}</b> 起
      </p>
    </div>
  </article>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .card {
    @apply relative flex h-full flex-col p-2 md:p-3;
  }
  .caption {
    @apply flex flex-1 flex-col px-1.5 pt-3 pb-2 text-[1rem] leading-relaxed md:px-2 md:text-[1.0625rem];
  }
  h3 {
    @apply mb-2 text-[1.25rem] md:text-[1.4375rem];
  }
  .roast {
    @apply flex items-center gap-2;
  }
  .notes {
    @apply mb-2;
  }
  .price {
    @apply mt-auto;
  }
  .price b {
    @apply text-[1.1875rem] tabular-nums;
  }
  /* 滑過或按下時框起整格，和首頁的卡片同一種黃框 */
  .card {
    transition:
      box-shadow 0.15s,
      background-color 0.15s;
  }
  .card:active {
    @apply bg-white;
    box-shadow: inset 0 0 0 5px var(--color-huang);
  }
  @media (hover: hover) {
    .card:hover {
      @apply bg-white;
      box-shadow: inset 0 0 0 5px var(--color-huang);
    }
  }
  .card:has(:focus-visible) {
    @apply z-10 outline-3 outline-offset-0 outline-mo;
  }
  .card a:focus-visible {
    outline: none;
  }
  /* 售完章 */
  .stamp {
    @apply absolute right-3 bottom-3 bg-zhu-field px-1.5 py-2.5 font-display text-[1.25rem] leading-none font-black tracking-widest text-white [writing-mode:vertical-rl];
    outline: 2px solid var(--color-zhu-field);
    outline-offset: 3px;
    transform: rotate(-4deg);
  }
}
</style>
