<script setup>
import { computed, useTemplateRef } from 'vue'
import BeanNotes from './BeanNotes.vue'
import BeanPlate from './BeanPlate.vue'
import BeanText from './BeanText.vue'
import RoastMark from './RoastMark.vue'
import { useCardTilt } from '@/composables/useCardTilt'
import { FLAVORS, PROCESSES, ROASTS, beanTitle } from '@/lib/labels'
import { price } from '@/lib/format'
import { inStock } from '@/lib/beans'

/**
 * 一支豆子的卡片：厚紙、圓角、白邊，框的顏色是風味。整張都能點。
 * 先看豆名和烘焙度，再看喝起來像什麼、多少錢，分類最淡。
 * deal：第一次看到時先蓋著，進到畫面才翻開（只用在首頁，列表要能馬上比較）
 * held：由外面決定蓋著還是翻開（抽豆機用）
 */
const props = defineProps({
  bean: { type: Object, required: true },
  deal: Boolean,
  held: { type: Boolean, default: undefined },
})
const slot = useTemplateRef('slot')
const { down: waiting, tilt, level } = useCardTilt(slot, { deal: props.deal, key: `card-${props.bean.id}` })
const down = computed(() => props.held ?? waiting.value)
const hasBack = computed(() => props.deal || props.held !== undefined)
const soldOut = computed(() => !inStock(props.bean))
</script>

<template>
  <!-- 空的 touchstart：iPhone 要有它，按下的樣子（:active）才會出現 -->
  <article
    ref="slot"
    class="slot"
    :class="[bean.flavor, { down, deal: hasBack }]"
    @pointermove="tilt"
    @pointerleave="level"
    @touchstart.passive="() => {}"
  >
    <div class="card">
      <div class="face">
        <div class="print">
          <div class="art">
            <BeanPlate :bean="bean" decorative />
            <span v-if="soldOut" class="stamp">售完</span>
          </div>
          <div class="caption">
            <h3 class="bean-name">
              <!-- 拖曳時，瀏覽器不要把連結當成可拖的東西 -->
              <RouterLink
                :to="`/beans/${bean.id}`"
                draggable="false"
                class="after:absolute after:inset-0"
                :aria-label="beanTitle(bean)"
              >
                <span class="band">{{ bean.country }}<RoastMark :roast="bean.roast" /></span>
                <BeanText :text="`${bean.name}｜${ROASTS[bean.roast].label}`" />
              </RouterLink>
            </h3>
            <p class="notes"><BeanNotes :notes="bean.notes" /></p>
            <p class="kind">{{ FLAVORS[bean.flavor].label }}，{{ PROCESSES[bean.process].label }}</p>
            <p class="price">
              <b>{{ price(bean.minPrice) }}</b> 起
            </p>
          </div>
        </div>
        <i class="foil" aria-hidden="true" />
      </div>
      <div v-if="hasBack" class="back" aria-hidden="true"><span>豆譜</span></div>
    </div>
  </article>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .slot {
    @apply relative h-full text-mo select-none;
    perspective: 1100px;
    --lift: 0px;
    --size: 1;
    --edge: 6px;
    --round: 12px;
  }
  .floral_fruity {
    --frame: var(--color-zhu-field);
    --on-frame: var(--color-white);
  }
  .caramel_sweet {
    --frame: var(--color-huang);
    --on-frame: var(--color-mo);
  }
  .nutty_cocoa {
    --frame: var(--color-qing);
    --on-frame: var(--color-white);
  }
  @media (width >= 48rem) {
    .slot {
      --edge: 9px;
      --round: 16px;
    }
  }
  .card {
    @apply relative h-full;
    transform: translateY(var(--lift)) scale(var(--size)) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
    transform-style: preserve-3d;
    transition: transform 0.35s cubic-bezier(0.2, 0.7, 0.2, 1);
  }
  /* 翻面：前後慢、中間快，轉到一半剛好是側面，正反面在那一刻交換。
     不靠 backface-visibility，Safari 對它時好時壞 */
  .deal .card {
    transition: transform 0.9s cubic-bezier(0.45, 0, 0.55, 1);
  }
  .deal .face,
  .back {
    transition:
      box-shadow 0.35s,
      opacity 0s 0.45s;
  }
  .down .face,
  .deal:not(.down) .back {
    opacity: 0; /* 不用 visibility：蓋著時鍵盤也要選得到 */
  }
  .down .card {
    transform: rotateY(180deg);
  }
  .face,
  .back {
    border-radius: var(--round);
    /* 前三層是紙的厚度，後兩層才是影子 */
    box-shadow:
      0 1px 0 #dcd8ca,
      0 2px 0 #c6c1b0,
      0 3px 0 #a9a392,
      0 5px 8px var(--near, #17191d33),
      0 14px 26px var(--far, #17191d2e);
  }
  .face {
    @apply relative flex h-full flex-col overflow-hidden bg-white;
    padding: var(--edge);
  }
  .print {
    @apply relative flex flex-1 flex-col;
    border-radius: calc(var(--round) - var(--edge) * 0.6);
    border: 3px solid var(--frame);
    border-top-width: 0;
    background: var(--color-paper);
    padding-top: 2.125rem;
  }
  .band {
    @apply absolute inset-x-[-3px] top-0 flex h-8.5 items-center justify-between gap-2 px-2.5 max-[359px]:px-2 font-text whitespace-nowrap text-[1rem] leading-none font-normal;
    border-radius: calc(var(--round) - var(--edge) * 0.6) calc(var(--round) - var(--edge) * 0.6) 0 0;
    background: var(--frame);
    color: var(--on-frame);
  }
  .art {
    @apply relative;
    border-bottom: 3px solid var(--frame);
  }
  .caption {
    @apply flex flex-1 flex-col px-2 max-[359px]:px-1.5 pt-2.5 pb-2 text-[1rem] leading-relaxed md:px-3 md:text-[1.0625rem];
  }
  h3 {
    @apply mb-1 text-[1.1875rem] leading-tight max-[359px]:text-[1rem] md:text-[1.375rem];
  }
  .notes {
    @apply text-[1.0625rem] leading-snug md:text-[1.125rem];
  }
  .kind {
    @apply mt-1 mb-2 text-[0.9375rem] leading-snug text-mo-soft;
  }
  .price {
    @apply mt-auto;
  }
  .price b {
    @apply text-[1.1875rem] tabular-nums;
  }

  /* 反光：平常看不到，翻開時掃過一次，滑鼠移動時跟著走 */
  .foil {
    @apply pointer-events-none absolute inset-0;
    background: linear-gradient(
      108deg,
      transparent 38%,
      #f4b60d4d 44%,
      #ffffffb3 50%,
      #3fb6c94d 56%,
      transparent 62%
    );
    background-size: 300% 100%;
    background-position: calc(100% - var(--shine, 0%)) 0;
    opacity: 0;
    transition: opacity 0.35s;
  }
  .deal:not(.down) .foil {
    animation: sweep 1.3s 0.45s ease-in-out;
  }
  @keyframes sweep {
    from {
      background-position: 100% 0;
    }
    20%,
    80% {
      opacity: 1;
    }
    to {
      background-position: 0 0;
    }
  }

  /* 卡背 */
  .back {
    @apply pointer-events-none absolute inset-0 grid place-items-center bg-white;
    padding: var(--edge);
    transform: rotateY(180deg);
  }
  .back::before {
    content: '';
    position: absolute;
    inset: var(--edge);
    border-radius: calc(var(--round) - var(--edge) * 0.6);
    background: var(--color-zhu-field)
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='44' fill='none' stroke='%23f3f2ec' stroke-width='1.4' opacity='.5'%3E%3Cg id='b'%3E%3Cellipse cx='11' cy='11' rx='5.5' ry='8' transform='rotate(35 11 11)'/%3E%3Cpath d='M15.5 4.6c-6 3-3 9.800-9 12.800'/%3E%3C/g%3E%3Cg transform='translate(22 22)'%3E%3Cellipse cx='11' cy='11' rx='5.5' ry='8' transform='rotate(35 11 11)'/%3E%3Cpath d='M15.500 4.600c-6 3-3 9.800-9 12.800'/%3E%3C/g%3E%3C/svg%3E")
      center;
    box-shadow:
      inset 0 0 0 5px var(--color-zhu-field),
      inset 0 0 0 6.5px var(--color-paper);
  }
  .back span {
    @apply relative bg-zhu-field px-3 py-4 font-display text-[2.5rem] leading-none font-black tracking-widest text-paper [writing-mode:vertical-rl];
    outline: 1.5px solid var(--color-paper);
    outline-offset: -6px;
  }

  /* 拿起來 */
  @media (hover: hover) {
    .slot:not(.down):hover {
      @apply z-2;
      --lift: -12px;
      --size: 1.025;
    }
    .slot:hover .face {
      box-shadow:
        0 1px 0 #dcd8ca,
        0 2px 0 #c6c1b0,
        0 4px 0 #a9a392,
        0 14px 18px var(--near, #17191d33),
        0 34px 48px var(--far, #17191d40);
    }
    .slot:hover .foil {
      opacity: 1;
    }
    .slot:not(.down):hover .card {
      transition-duration: 0.2s;
    }
  }
  .slot:not(.down):active {
    --lift: -2px;
    --size: 0.97;
  }
  .slot:active .card {
    transition-duration: 0.1s;
  }
  .slot:has(:focus-visible) .card {
    border-radius: var(--round);
    outline: 4px solid var(--focus, var(--color-mo));
    outline-offset: 3px;
  }
  .slot a:focus-visible {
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
