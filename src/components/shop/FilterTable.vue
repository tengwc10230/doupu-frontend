<script setup>
import { computed } from 'vue'
import RoastMark from '@/components/bean/RoastMark.vue'
import { FLAVORS, ROASTS, toOptions } from '@/lib/labels'

/** 篩選表：同一列可以複選（或），兩列之間是「且」 */
const roast = defineModel('roast', { type: Array, required: true })
const flavor = defineModel('flavor', { type: Array, required: true })

const rows = [
  { key: 'roast', title: '烘焙度', model: roast, options: toOptions(ROASTS) },
  { key: 'flavor', title: '風味', model: flavor, options: toOptions(FLAVORS) },
]
// 手機格子小，說明改在表格下方，只說選到的
const picked = computed(() => rows.flatMap((r) => r.options.filter((o) => r.model.value.includes(o.value))))
function toggle(row, value) {
  const list = row.model.value
  row.model.value = list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}
</script>

<template>
  <div class="border-y-4 border-mo">
    <fieldset v-for="row in rows" :key="row.key" class="row">
      <legend class="sr-only">{{ row.title }}</legend>
      <span class="head" aria-hidden="true">{{ row.title }}</span>
      <label
        v-for="o in row.options"
        :key="o.value"
        class="cell"
        :class="{ on: row.model.value.includes(o.value) }"
      >
        <input
          type="checkbox"
          class="sr-only"
          :checked="row.model.value.includes(o.value)"
          @change="toggle(row, o.value)"
        />
        <span class="flex items-center gap-3 max-md:flex-col max-md:gap-1.5">
          <b class="text-[1.0625rem] whitespace-nowrap md:text-[1.3125rem]">{{ o.label }}</b>
          <RoastMark v-if="row.key === 'roast'" :roast="o.value" />
        </span>
        <span class="text-[1rem] leading-snug max-md:hidden"
          ><span v-for="part in o.say.match(/或?[^，、或]+[，、]?/g)" :key="part" class="inline-block">{{
            part
          }}</span></span
        >
      </label>
    </fieldset>
  </div>
  <ul v-if="picked.length" class="mt-3 md:hidden">
    <li v-for="o in picked" :key="o.value">{{ o.label }}：{{ o.say }}</li>
  </ul>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .row {
    @apply grid min-w-0 grid-cols-[3.4rem_repeat(3,minmax(0,1fr))] md:grid-cols-[7rem_repeat(3,minmax(0,1fr))];
  }
  .row + .row {
    @apply border-t border-mo;
  }
  .head {
    @apply flex items-center text-[0.9375rem] whitespace-nowrap md:text-[1.125rem];
  }
  .cell {
    @apply relative flex min-h-14 flex-col justify-center gap-1 border-l border-mo px-1 py-2 transition-colors duration-150 max-md:items-center md:min-h-[5.5rem] md:px-5;
  }
  .cell:not(.on):hover {
    @apply bg-paper-dim;
  }
  .on {
    @apply bg-mo text-paper;
    /* 相鄰的格子都選時，中間留一道紙色，不會黏成一塊 */
    box-shadow: inset 0 0 0 2px var(--color-paper);
  }
  .cell:has(:focus-visible) {
    @apply z-10 outline-3 outline-offset-2 outline-mo;
  }
}
</style>
