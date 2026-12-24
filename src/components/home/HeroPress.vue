<script setup>
import { onBeforeUnmount, onMounted, reactive, ref, useTemplateRef } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import { INKS } from '@/press/ink'
import { order, pixelRatio } from '@/press/studio'
import { claimFirst } from '@/press/once'
import { Sheet } from '@/press/sheet'

/** 開場：朱砂、藤黃、花青、松煙依序印上（朱砂先，書名一開始就看得清楚），可以抽掉任一塊色版，也可以重印 */
const PAD = 8 // 圖版四周留給沒套準的墨
const PRINT = { pass: 1500, gap: 900, turns: [1, 0, 2, 3] } // 前一色走到六成，下一色進場，共 4.2 秒
const frame = useTemplateRef('frame')
const canvas = useTemplateRef('canvas')
const inks = reactive(
  ['藤黃', '朱砂', '花青', '松煙'].map((name, i) => ({ name, color: INKS.base[i], on: true })),
)
const ready = ref(false)
let sheet, observer, timer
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
  return true
}

function toggle(i) {
  inks[i].on = !inks[i].on
  sheet.toggle(i, inks[i].on)
}
function reprint() {
  inks.forEach((ink) => (ink.on = true))
  sheet.goal = [1, 1, 1, 1]
  sheet.print(PRINT)
}

onMounted(async () => {
  sheet = new Sheet(canvas.value, PAD)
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
        aria-label="四色套印的圖版：朱紅晨空下的火山與咖啡園，前景一枝結滿紅果的咖啡，天空中留白兩個大字「豆譜」"
      />
    </div>
    <div class="strip">
      <p class="max-w-[25em] leading-relaxed">
        <!-- 只在詞組之間換行 -->
        <span class="inline-block md:block">一支豆子，一張圖版。</span
        ><span
          v-for="part in ['先看烘到幾分、', '喝起來像什麼，', '再決定今天沖哪一支。']"
          :key="part"
          class="inline-block"
          >{{ part }}</span
        >
      </p>
      <AppButton to="/#find" class="max-md:w-full">依口味找豆子</AppButton>
      <div class="inks" role="group" aria-label="抽換色版">
        <button
          v-for="(ink, i) in inks"
          :key="ink.name"
          type="button"
          :aria-pressed="ink.on"
          :disabled="!ready"
          @click="toggle(i)"
        >
          <i :style="{ '--ink': ink.color }" />{{ ink.name }}
        </button>
        <button type="button" class="again" :disabled="!ready" @click="reprint">重印</button>
      </div>
    </div>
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
  .inks .again {
    @apply border-l border-mo pr-0 pl-3 underline underline-offset-[5px] hover:decoration-2 md:pl-4;
  }
}
</style>
