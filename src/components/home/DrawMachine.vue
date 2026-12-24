<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import BeanCard from '@/components/bean/BeanCard.vue'
import { pickNext, reel } from '@/lib/beans'
import { ROASTS, beanTitle } from '@/lib/labels'
import { order, pixelRatio } from '@/press/studio'
import { skyOf } from '@/press/sky'

/**
 * 抽豆機：拉桿一拉，產地、圖版、烘焙度三個轉輪一個一個停，
 * 卡片先從出口探頭，再咚地掉下來、翻開。整段約 5 秒，點畫面任何地方就跳到結果。
 */
const props = defineProps({
  beans: { type: Array, required: true },
  last: { type: Object, default: null },
})
const emit = defineEmits(['drawn', 'close'])

const STOPS = [1500, 2100, 3000] // 三個轉輪停下的時間；最後一個拖久一點
const PEEK = 3300
const DROP = 4100
const OPEN = 4850
const LENGTHS = [20, 30, 44]

const dialog = useTemplateRef('dialog')
const machine = useTemplateRef('machine')
const chute = useTemplateRef('chute')
const buy = useTemplateRef('buy')
const bean = shallowRef(null)
const reels = shallowRef([])
const phase = ref('spin') // spin → peek → drop → open
const round = ref(0)
const half = ref(260) // 卡片一半的高度，機器往上讓多少
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
let timers = []

const later = (ms, fn) => timers.push(setTimeout(fn, ms))
const stopTimers = () => timers.splice(0).forEach(clearTimeout)
/** 重重一震：轉輪卡住、卡片落地 */
const thud = (px) =>
  machine.value?.animate?.(
    [0, px, -px * 0.5, px * 0.25, 0].map((y) => ({ transform: `translateY(${y}px)` })),
    { duration: 260, easing: 'ease-out' },
  )
const measure = () => (half.value = (chute.value?.offsetHeight || 520) / 2)

async function start() {
  const next = pickNext(props.beans, bean.value ?? props.last)
  if (!next) return emit('close')
  stopTimers()
  bean.value = next
  const roast = (b) => ROASTS[b.roast].label
  const unique = (fn) => [...new Set(props.beans.map(fn))]
  // 圖只輪流用幾支，手機才不會畫不完
  const few = [
    next,
    ...props.beans
      .filter((b) => b !== next)
      .sort(() => Math.random() - 0.5)
      .slice(0, 6),
  ]
  reels.value = [
    reel(
      unique((b) => b.country),
      next.country,
      LENGTHS[0],
    ),
    reel(few, next, LENGTHS[1]),
    reel(unique(roast), roast(next), LENGTHS[2]),
  ]
  round.value++
  phase.value = 'spin'
  await nextTick()
  measure()
  if (calm) return finish()
  paint()
  STOPS.forEach((ms, i) => later(ms, () => thud(3 + i * 2)))
  later(PEEK, () => (phase.value = 'peek'))
  later(DROP, () => (phase.value = 'drop'))
  later(DROP + 260, () => thud(-7))
  later(OPEN, finish)
}

function finish() {
  if (phase.value === 'open') return
  stopTimers()
  phase.value = 'open'
  emit('drawn', bean.value)
  nextTick(() => buy.value?.$el.focus({ preventScroll: true }))
}

/** 轉輪上的圖版：同一支只畫一次，貼到每一格；要停的那支先畫 */
function paint() {
  const mine = round.value
  const all = [...dialog.value.querySelectorAll('canvas[data-id]')]
  const { clientWidth: w, clientHeight: h } = all[0]
  for (const b of new Set([bean.value, ...reels.value[1]]))
    order({ type: 'bean', bean: b, w, h, scale: pixelRatio() }).then(([image]) => {
      if (mine !== round.value) return
      for (const c of all.filter((c) => c.dataset.id === String(b.id))) {
        c.width = image.width
        c.height = image.height
        c.getContext('2d').drawImage(image, 0, 0)
      }
    })
}

const spin = (cells, i) => ({
  '--from': 2 - cells.length, // 從倒數第二格開始往下轉
  '--time': `${STOPS[i]}ms`,
})
/** 翻開時往四面八方噴的豆子 */
const beansOut = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + (i % 3) * 0.1
  const far = 190 + (i % 4) * 55
  return {
    '--x': `${Math.round(Math.cos(angle) * far)}px`,
    '--y': `${Math.round(Math.sin(angle) * far)}px`,
    '--turn': `${(i % 2 ? 1 : -1) * (200 + i * 23)}deg`,
    '--late': `${(i % 5) * 35}ms`,
  }
})

onMounted(() => {
  dialog.value.showModal()
  start()
  addEventListener('resize', measure)
})
onBeforeUnmount(() => {
  stopTimers()
  round.value++
  removeEventListener('resize', measure)
})
</script>

<template>
  <dialog
    ref="dialog"
    class="on-ink stage"
    :class="phase"
    aria-label="抽豆機"
    @cancel.prevent="emit('close')"
    @click="finish"
  >
    <div class="rays" aria-hidden="true" />
    <div class="rig" :style="{ '--half': `${half}px` }">
      <div ref="chute" class="chute">
        <div v-if="bean" :key="round" class="ticket" :inert="phase !== 'open'">
          <BeanCard :bean="bean" :held="phase !== 'open'" />
        </div>
        <template v-if="phase === 'open' && !calm">
          <i v-for="(style, i) in beansOut" :key="i" class="bean" :style="style" aria-hidden="true" />
        </template>
      </div>
      <div ref="machine" class="machine" aria-hidden="true">
        <div class="sign"><i v-for="n in 4" :key="n" />豆譜<i v-for="n in 4" :key="n + 4" /></div>
        <div :key="round" class="window">
          <div v-for="(cells, i) in reels" :key="i" class="reel">
            <div class="cells" :style="spin(cells, i)">
              <template v-for="(cell, n) in cells" :key="n">
                <canvas v-if="i === 1" :data-id="cell.id" class="cell" :style="{ background: skyOf(cell) }" />
                <span v-else class="cell" :class="{ roast: i === 2 }">{{ cell }}</span>
              </template>
            </div>
          </div>
        </div>
        <div class="slit" />
        <div :key="`lever-${round}`" class="lever" />
      </div>
    </div>

    <p class="sr-only" aria-live="polite">{{ phase === 'open' ? `抽到${beanTitle(bean)}` : '' }}</p>
    <div v-if="phase === 'open'" class="acts" @click.stop>
      <AppButton ref="buy" :to="`/beans/${bean.id}`" class="buy">去買這支</AppButton>
      <AppButton variant="line" class="more" @click="start">再抽一次</AppButton>
    </div>
    <div v-else class="acts">
      <button type="button" class="link min-h-12 px-4" @click.stop="finish">跳過</button>
    </div>
    <button type="button" class="close" aria-label="關閉" @click.stop="emit('close')">
      <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" /></svg>
    </button>
  </dialog>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .stage {
    @apply fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-hidden border-0 bg-deep p-0 text-paper;
    --near: #03121a99;
    --far: #03121a80;
    --focus: var(--color-huang);
    animation: enter 0.25s;
  }
  @keyframes enter {
    from {
      opacity: 0;
    }
  }

  /* 機器在正中間；卡片要出來時往上讓，卡片落在畫面中間 */
  .rig {
    @apply absolute top-[46%] left-1/2 w-[min(330px,80vw)] md:w-[420px];
    transform: translate(-50%, -50%);
    transition: transform 0.7s cubic-bezier(0.5, 0, 0.2, 1);
  }
  .peek .rig,
  .drop .rig,
  .open .rig {
    transform: translate(-50%, calc(-100% - var(--half) * var(--zoom, 1)));
  }

  .machine {
    @apply relative border-3 border-mo bg-zhu-field px-4 pt-3 pb-5;
    border-radius: 26px 26px 12px 12px;
    background-image: repeating-linear-gradient(transparent 0 5px, #17191d1f 5px 6px);
    box-shadow:
      inset 0 0 0 4px var(--color-zhu-field),
      inset 0 0 0 5.5px var(--color-paper),
      0 8px 0 #7d1d0e,
      0 11px 0 var(--color-mo),
      0 34px 50px #03121a99;
  }
  .sign {
    @apply mb-3 flex items-center justify-center gap-2 font-display text-[1.75rem] leading-none font-black tracking-widest;
  }
  .sign i {
    @apply size-2.5 rounded-full border-[1.5px] border-mo bg-huang;
    animation: lamp 0.5s steps(1) infinite;
  }
  .sign i:nth-child(even) {
    animation-delay: -0.25s;
  }
  .peek .sign i,
  .drop .sign i {
    animation-duration: 0.2s;
  }
  .open .sign i {
    animation: none;
  }
  @keyframes lamp {
    50% {
      background: #6d1a0d;
    }
  }

  .window {
    @apply relative grid grid-cols-3 gap-1.5 border-3 border-mo bg-mo p-1.5;
    --cell: min(112px, 20vh);
    box-shadow: 0 0 0 4px var(--color-huang);
  }
  .reel {
    @apply relative h-[calc(var(--cell)*1.4)] overflow-hidden bg-paper text-mo;
  }
  /* 轉輪是圓的：上下暗下去 */
  .reel::after {
    content: '';
    @apply absolute inset-0;
    background: linear-gradient(#17191db3, #17191d00 26% 74%, #17191db3);
  }
  .cells {
    --rest: calc(var(--cell) * -0.8); /* 第 1 格停在窗子中間 */
    transform: translateY(var(--rest));
    animation: reel var(--time) both; /* 不能叫 spin，會被 Tailwind 的同名動畫蓋掉 */
  }
  .open .cells {
    animation: none;
  }
  @keyframes reel {
    0% {
      transform: translateY(calc(var(--cell) * var(--from)));
      animation-timing-function: cubic-bezier(0.3, 0.25, 0.6, 1);
    }
    /* 衝過頭一點，再彈回來卡住 */
    91% {
      transform: translateY(calc(var(--rest) + 15px));
      animation-timing-function: ease-in-out;
    }
    100% {
      transform: translateY(var(--rest));
    }
  }
  .cell {
    @apply grid h-(--cell) w-full place-items-center border-b-2 border-mo font-display text-[1.1875rem] leading-none font-black [writing-mode:vertical-rl];
  }
  .roast {
    @apply text-[1.875rem] text-zhu-deep;
  }

  @media (width >= 48rem) and (height >= 700px) {
    .window {
      --cell: 150px;
    }
    .cell {
      @apply text-[1.5rem];
    }
    .roast {
      @apply text-[2.5rem];
    }
  }

  /* 出口 */
  .slit {
    @apply mx-auto mt-5 h-4 w-[92%] rounded-full border-3 border-mo bg-mo;
    box-shadow: 0 0 0 3px var(--color-huang);
  }
  .peek .slit {
    animation: glow 0.2s steps(1) infinite;
  }
  @keyframes glow {
    50% {
      box-shadow: 0 0 0 6px var(--color-huang);
    }
  }

  /* 拉桿：開始時往下拉一次 */
  .lever {
    @apply absolute top-[34%] -right-7 h-24 w-2.5 rounded-full border-2 border-mo bg-paper;
    transform-origin: 50% 100%;
    animation: pull 0.75s ease-in-out;
  }
  .lever::before {
    content: '';
    @apply absolute -top-6 left-1/2 size-8 -translate-x-1/2 rounded-full border-3 border-mo bg-huang;
  }
  @keyframes pull {
    45% {
      transform: scaleY(-0.75);
    }
  }

  /* 卡片從出口下緣出來：線以上看不見 */
  .chute {
    @apply absolute top-[calc(100%-22px)] left-1/2;
    width: max(150px, min(300px, 72vw, calc((100vh - 330px) / 1.18)));
    transform: translateX(-50%);
  }
  .stage:not(.open) .chute {
    -webkit-clip-path: inset(0 -100vw -100vh);
    clip-path: inset(0 -100vw -100vh);
    z-index: 1;
  }
  .ticket {
    transform: translateY(44px);
  }
  .spin .ticket {
    transform: translateY(-105%);
  }
  .peek .ticket {
    transform: translateY(-84%);
    animation:
      peek 0.35s ease-out,
      jam 0.09s 0.35s linear infinite alternate;
  }
  @keyframes peek {
    from {
      transform: translateY(-105%);
    }
  }
  /* 卡住，抖兩下 */
  @keyframes jam {
    from {
      transform: translate(-1.5px, -84%) rotate(-0.4deg);
    }
    to {
      transform: translate(1.5px, -82.5%) rotate(0.4deg);
    }
  }
  .drop .ticket {
    animation: drop 0.75s both;
  }
  @keyframes drop {
    0% {
      transform: translateY(-84%);
      animation-timing-function: cubic-bezier(0.55, 0, 0.9, 0.5);
    }
    36% {
      transform: translateY(58px) rotate(1.5deg);
      animation-timing-function: cubic-bezier(0.1, 0.6, 0.4, 1);
    }
    58% {
      transform: translateY(12px) rotate(-1.5deg);
      animation-timing-function: cubic-bezier(0.6, 0, 0.9, 0.6);
    }
    78% {
      transform: translateY(48px) rotate(0.5deg);
      animation-timing-function: ease-out;
    }
    88% {
      transform: translateY(38px);
    }
    100% {
      transform: translateY(44px);
    }
  }

  /* 翻開的瞬間：背後放射的光，豆子噴出來 */
  .rays {
    @apply absolute top-1/2 left-1/2 size-[180vmax] rounded-full bg-huang opacity-0;
    background-image: repeating-conic-gradient(
      var(--color-huang) 0 7.5deg,
      var(--color-zhu-field) 7.5deg 15deg
    );
    transform: translate(-50%, -50%) scale(0.1);
  }
  .open .rays {
    @apply opacity-100;
    transform: translate(-50%, -50%);
    transition:
      transform 0.7s cubic-bezier(0.2, 0.7, 0.2, 1),
      opacity 0.15s;
    animation: turn 90s 0.7s linear infinite;
  }
  @keyframes turn {
    from {
      transform: translate(-50%, -50%);
    }
    to {
      transform: translate(-50%, -50%) rotate(360deg);
    }
  }
  .bean {
    @apply pointer-events-none absolute top-1/2 left-1/2 -z-1 h-9 w-6.5 rounded-[50%] border-2 border-mo opacity-0;
    background: linear-gradient(100deg, #6b3a1d 44%, var(--color-mo) 44% 54%, #8a4f29 54%);
    animation: burst 1.3s var(--late) cubic-bezier(0.1, 0.7, 0.3, 1);
  }
  @keyframes burst {
    from {
      opacity: 1;
      transform: translate(-50%, -50%) scale(0.4);
    }
    70% {
      opacity: 1;
    }
    to {
      opacity: 0;
      transform: translate(calc(-50% + var(--x)), calc(-50% + var(--y))) rotate(var(--turn));
    }
  }

  .acts {
    @apply absolute inset-x-0 bottom-0 flex justify-center gap-3 px-4;
    padding-bottom: max(18px, env(safe-area-inset-bottom));
  }
  .buy {
    @apply px-9 text-[1.1875rem];
  }
  .more {
    @apply bg-paper text-mo;
  }
  .close {
    @apply absolute top-3 right-3 grid size-12 place-items-center border-2 border-mo bg-paper text-mo;
  }
  .close svg {
    @apply w-4.5 fill-none stroke-current stroke-2;
  }
  /* 橫拿的手機：卡片整張縮小，按鈕放到右邊 */
  @media (max-height: 520px) {
    .rig {
      --zoom: 0.62;
    }
    .chute {
      width: 230px;
      transform: translateX(-50%) scale(var(--zoom));
      transform-origin: top;
    }
    .open .acts {
      @apply inset-x-auto right-4 bottom-4 flex-col;
    }
  }
}
</style>
