<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import DrawMachine from './DrawMachine.vue'
import BeanNotes from '@/components/bean/BeanNotes.vue'
import { useCatalog } from '@/composables/useCatalog'
import { beanTitle } from '@/lib/labels'
import { INKS } from '@/press/ink'
import { order, pixelRatio } from '@/press/studio'
import { claimFirst } from '@/press/once'
import { Retitle } from '@/press/retitle'
import { Sheet } from '@/press/sheet'

/** 開場：朱砂、藤黃、花青、松煙依序印上（朱砂先，書名一開始就看得清楚），可以抽掉任一塊色版。
    按「抽」打開抽豆機；關掉後，大字慢慢變成抽到的那支 */
const PAD = 8 // 圖版四周留給沒套準的墨
const PRINT = { pass: 1500, gap: 900, turns: [1, 0, 2, 3] } // 前一色走到六成，下一色進場，共 4.2 秒
const MORPH = 1900
const TITLE = '豆譜'
const frame = useTemplateRef('frame')
const canvas = useTemplateRef('canvas')
const inks = reactive(
  ['藤黃', '朱砂', '花青', '松煙'].map((name, i) => ({ name, color: INKS.base[i], on: true })),
)
const ready = ref(false)
const { beans } = useCatalog()
const drawn = ref(null) // 抽到的豆子
const drawing = ref(false) // 抽豆機開著
const busy = ref(false)
const title = computed(() => drawn.value?.name ?? TITLE)
let sheet, retitle, observer, timer
let width = 0
let alive = true

async function engrave() {
  const { clientWidth: w, clientHeight: h } = frame.value
  width = w
  const scale = Math.min(pixelRatio(), 2300 / w) // 超寬螢幕不用畫到滿 2 倍
  const plates = await order({ type: 'hero', w, h, scale, separate: true })
  if (!alive || width !== w) return false
  sheet.stop()
  sheet.load({ plates, scale, inks: INKS.base })
  const bases = retitle.load({ w, h, scale })
  // 改了視窗大小：重畫的版上是「豆譜」，換回抽到的名字
  if (drawn.value) {
    await bases
    if (!alive || width !== w) return false
    retitle.apply(drawn.value.name)
  }
  return true
}

function toggle(i) {
  inks[i].on = !inks[i].on
  sheet.toggle(i, inks[i].on)
}
const keys = ref(false) // 用鍵盤按的（點擊次數是 0）
function draw(e) {
  keys.value = e.detail === 0
  drawing.value = !busy.value && beans.value.length > 0
}
async function closeMachine() {
  drawing.value = false
  if (!drawn.value || retitle.name === drawn.value.name) return
  busy.value = true
  await retitle.morph(drawn.value.name, MORPH)
  busy.value = false
}

onMounted(async () => {
  sheet = new Sheet(canvas.value, PAD)
  retitle = new Retitle(sheet, TITLE)
  // 這次造訪只演一次，從別頁回來直接看成品
  if (await engrave()) claimFirst('hero') ? sheet.print(PRINT) : sheet.settle()
  ready.value = true
  if (!alive) return
  observer = new ResizeObserver(() => {
    clearTimeout(timer)
    // 手機網址列收合只改高度，不重畫
    timer = setTimeout(async () => {
      if (Math.abs(frame.value.clientWidth - width) > 2 && (await engrave())) sheet.settle()
    }, 200)
  })
  observer.observe(frame.value)
})
onBeforeUnmount(() => {
  alive = false
  clearTimeout(timer)
  observer?.disconnect()
  sheet?.stop()
})
</script>

<template>
  <section class="hero" aria-labelledby="hero-title">
    <h1 id="hero-title" class="sr-only">豆譜，咖啡豆圖鑑，也是一間豆店</h1>
    <div ref="frame" class="sheet">
      <canvas
        ref="canvas"
        role="img"
        :aria-label="`四色套印的圖版：朱紅晨空下的火山與咖啡園，前景一枝結滿紅果的咖啡，天空中留白大字「${title}」`"
      />
    </div>
    <div class="strip">
      <div class="words" aria-live="polite">
        <p v-if="drawn" class="leading-relaxed">
          抽到<b class="bean-name mx-1.5 text-[1.125em] leading-none">{{ beanTitle(drawn) }}</b
          ><br />喝起來像<BeanNotes :notes="drawn.notes" end="。" />
        </p>
        <p v-else class="leading-relaxed">
          <!-- 只在詞組之間換行 -->
          <span class="inline-block md:block">一支豆子，一張圖版。</span
          ><span
            v-for="part in ['先看烘到幾分、', '喝起來像什麼，', '再決定今天沖哪一支。']"
            :key="part"
            class="inline-block"
            >{{ part }}</span
          >
        </p>
      </div>
      <div class="acts">
        <AppButton v-if="drawn" :to="`/beans/${drawn.id}`" class="max-md:flex-1">看這支豆子</AppButton>
        <AppButton v-else to="/#find" class="max-md:flex-1">依口味找豆子</AppButton>
        <button
          type="button"
          class="draw"
          aria-label="抽一支豆子"
          :aria-disabled="busy || !beans.length"
          @click="draw"
        >
          抽
        </button>
      </div>
      <div class="inks" role="group" aria-label="抽換色版">
        <button
          v-for="(ink, i) in inks"
          :key="ink.name"
          type="button"
          :aria-pressed="ink.on"
          :disabled="!ready || busy"
          @click="toggle(i)"
        >
          <i :style="{ '--ink': ink.color }" />{{ ink.name }}
        </button>
      </div>
    </div>
    <DrawMachine
      :keys="keys"
      v-if="drawing"
      :beans="beans"
      :last="drawn"
      @drawn="drawn = $event"
      @close="closeMachine"
    />
  </section>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .hero {
    @apply flex flex-col md:h-[calc(100svh-60px)] md:max-h-[1040px] md:min-h-[540px];
  }
  .sheet {
    @apply relative mx-gutter max-md:h-[calc(100svh-56px-214px)] max-md:max-h-[720px] max-md:min-h-[420px] md:min-h-0 md:flex-1;
  }
  canvas {
    @apply absolute -inset-2 block h-[calc(100%+16px)] w-[calc(100%+16px)];
  }
  .strip {
    @apply flex flex-col gap-3 px-gutter pt-3.5 pb-5 md:flex-row md:flex-wrap md:items-center md:gap-x-10;
  }
  .inks {
    @apply flex flex-wrap items-stretch max-md:order-first max-md:justify-between md:ml-auto;
  }
  .inks button {
    @apply flex min-h-11 items-center gap-1.5 whitespace-nowrap max-[359px]:gap-1 md:min-h-12 md:gap-2 md:pr-3.5;
  }
  .inks i {
    @apply size-5 shrink-0 rounded-full max-[359px]:size-4 md:size-6.5;
    border: 1.5px solid var(--ink);
    background: var(--ink);
    transition: background-color 0.2s;
  }
  .inks [aria-pressed='false'] i {
    background: transparent;
  }
  .acts {
    @apply flex items-center gap-5 pr-1.5 md:gap-6;
  }
  .words {
    @apply max-w-[25em] md:min-w-[19em];
  }
  /* 一方朱印：按下去像蓋章 */
  .draw {
    @apply grid size-13 shrink-0 place-items-center bg-zhu-field font-display text-[1.75rem] leading-none font-black text-white md:size-15 md:text-[2rem];
    outline: 2px solid var(--color-zhu-field);
    outline-offset: 3px;
    transform: rotate(-3deg);
    transition: transform 0.2s;
  }
  .draw:active,
  .draw[aria-disabled='true'] {
    transform: rotate(0) scale(0.92);
  }
  .draw:focus-visible {
    outline: 3px solid var(--color-mo);
  }
  @media (hover: hover) {
    .draw:hover:not([aria-disabled='true']) {
      transform: rotate(2deg) scale(1.05);
    }
  }
}
</style>
