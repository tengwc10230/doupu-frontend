<script setup>
import BeanNotes from '@/components/bean/BeanNotes.vue'
import BeanPlate from '@/components/bean/BeanPlate.vue'
import BeanText from '@/components/bean/BeanText.vue'
import RoastMark from '@/components/bean/RoastMark.vue'
import { FLAVORS, PROCESSES, ROASTS, beanTitle } from '@/lib/labels'
import { price } from '@/lib/format'

/** 最新上架的一張卡片：整張都能點，滑過或按下時整張拿起來 */
defineProps({ bean: { type: Object, required: true } })
</script>

<template>
  <!-- 空的 touchstart：iPhone 要有它，按下的樣子（:active）才會出現 -->
  <li class="card" @touchstart.passive="() => {}">
    <BeanPlate :bean="bean" decorative />
    <h3 class="bean-name mt-4 text-[1.375rem] leading-snug">
      <!-- 拖曳時，瀏覽器不要把連結當成可拖的東西 -->
      <RouterLink
        :to="`/beans/${bean.id}`"
        draggable="false"
        class="after:absolute after:inset-0"
        :aria-label="beanTitle(bean)"
      >
        <span class="flex items-center justify-between gap-2 font-text text-[1.0625rem] font-normal"
          >{{ bean.country }}<RoastMark :roast="bean.roast" /></span
        ><BeanText :text="`${bean.name}｜${ROASTS[bean.roast].label}`" />
      </RouterLink>
    </h3>
    <p class="mt-1 text-[1.1875rem] leading-snug"><BeanNotes :notes="bean.notes" /></p>
    <p class="mt-1 text-[1rem] text-mo-soft">
      {{ FLAVORS[bean.flavor].label }}，{{ PROCESSES[bean.process].label }}
    </p>
    <p class="mt-auto pt-2">
      <b class="text-[1.1875rem]">{{ price(bean.minPrice) }}</b> 起
    </p>
  </li>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .card {
    @apply relative flex w-(--card) flex-none snap-start flex-col bg-paper p-3.5 pb-5 leading-relaxed text-mo select-none;
    box-shadow: 0 12px 26px #03121ab3;
    transition:
      transform 0.3s cubic-bezier(0.2, 0.7, 0.2, 1),
      box-shadow 0.3s,
      filter 0.3s;
  }
  .card:has(:focus-visible) {
    box-shadow:
      0 0 0 5px var(--color-huang),
      0 34px 48px #020c12d9;
  }
  .card a:focus-visible {
    outline: none;
  }
  @media (hover: hover) {
    .card:hover {
      @apply z-2;
      transform: translateY(-18px) scale(1.02);
      box-shadow:
        0 0 0 5px var(--color-huang),
        0 34px 48px #020c12d9;
    }
  }
  .card:active {
    transform: translateY(-4px) scale(0.985);
    box-shadow:
      0 0 0 5px var(--color-huang),
      0 14px 22px #020c12d9;
    transition-duration: 0.09s;
  }
  @media (prefers-reduced-motion: reduce) {
    .card {
      transition: none;
    }
  }
}
</style>
