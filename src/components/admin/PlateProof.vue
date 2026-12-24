<script setup>
import { computed } from 'vue'
import BeanTitle from '@/components/account/BeanTitle.vue'
import BeanPlate from '@/components/bean/BeanPlate.vue'
import { pickMotifs } from '@/press/flavors'
import { price } from '@/lib/format'
import { FLAVORS, PROCESSES, ROASTS, WEIGHTS } from '@/lib/labels'
import { SIZES, draftName, splitNotes } from './productForm'

/** 校樣：印之前先看一張。表單改什麼，這裡就跟著變。手機上縮成一條，黏在畫面上方。 */
const props = defineProps({
  values: { type: Object, required: true },
  id: { type: Number, default: 0 }, // 0 是還沒存檔的新商品
})
const bean = computed(() => ({
  ...props.values,
  id: props.id,
  country: props.values.country.trim() || '產地',
}))
const front = computed(() => pickMotifs(splitNotes(props.values.notes)).map((m) => m.note))
const layers = computed(() => [
  ['山形', '產地', props.values.country.trim() || '還沒填'],
  ['天色', '烘焙度', ROASTS[props.values.roast].label],
  ['天空刻線', '處理法', PROCESSES[props.values.process].label],
  ['枝頭花果', '風味', FLAVORS[props.values.flavor].label],
  ['前景', '風味描述', front.value.join('、') || '沒有對應的圖案'],
])
const notes = computed(() => splitNotes(props.values.notes).join('、'))
</script>

<template>
  <figure class="proof">
    <div class="plate"><BeanPlate :bean="bean" decorative /></div>
    <figcaption class="min-w-0">
      <p class="truncate text-mo-soft lg:hidden">校樣{{ values.active ? '' : '，存成下架' }}</p>
      <p class="title"><BeanTitle :name="draftName(values)" :roast="values.roast" /></p>
      <p class="leading-snug max-lg:truncate">{{ notes ? `喝起來有${notes}。` : '還沒寫風味描述' }}</p>
      <div class="max-lg:hidden">
        <p class="mt-1">
          <template v-for="(w, i) in SIZES" :key="w"
            >{{ i ? '，' : '' }}{{ WEIGHTS[w].label }}
            <b>{{ values[`price_${w}`] ? price(values[`price_${w}`]) : '未定價' }}</b></template
          >
        </p>
        <table class="mt-4 w-full border-y border-mo text-[0.92em] leading-snug">
          <caption class="sr-only">
            圖版的每一層由哪個欄位決定
          </caption>
          <tbody>
            <tr v-for="[layer, from, value] in layers" :key="layer">
              <th scope="row" class="py-1 pr-4 text-left font-normal whitespace-nowrap">{{ layer }}</th>
              <td class="py-1 pr-4 whitespace-nowrap text-mo-soft">看{{ from }}</td>
              <td class="py-1 text-right [overflow-wrap:anywhere]">{{ value }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="!id" class="mt-3 text-[0.92em] text-mo-soft">
          存檔拿到編號後，枝條走向和日的位置會再換一次，跟其他豆子錯開。
        </p>
      </div>
    </figcaption>
  </figure>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  .proof {
    @apply sticky top-0 z-10 grid grid-cols-[72px_1fr] items-center gap-4 border-b border-mo bg-paper py-2;
  }
  .plate {
    @apply border border-mo;
  }
  .title {
    @apply line-clamp-2 font-display text-[1.15em] leading-snug font-black;
  }
  @media (width >= 64rem) {
    .proof {
      @apply top-6 block border-0 py-0;
    }
    /* 校樣四角的十字規線 */
    .plate {
      --line: linear-gradient(var(--color-mo) 0 0);
      @apply relative m-5 border-0;
    }
    .plate::before {
      content: '';
      @apply pointer-events-none absolute -inset-5;
      background:
        var(--line) 20px 0 / 1px 14px,
        var(--line) 0 20px / 14px 1px,
        var(--line) calc(100% - 20px) 0 / 1px 14px,
        var(--line) 100% 20px / 14px 1px,
        var(--line) 20px 100% / 1px 14px,
        var(--line) 0 calc(100% - 20px) / 14px 1px,
        var(--line) calc(100% - 20px) 100% / 1px 14px,
        var(--line) 100% calc(100% - 20px) / 14px 1px;
      background-repeat: no-repeat;
    }
    figcaption {
      @apply px-5;
    }
    .title {
      @apply text-[1.625rem] whitespace-normal [overflow-wrap:anywhere];
    }
  }
}
</style>
