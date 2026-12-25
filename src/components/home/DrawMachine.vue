<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import BeanCard from '@/components/bean/BeanCard.vue'
import { pickNext } from '@/lib/beans'
import { beanTitle } from '@/lib/labels'
import { pixelRatio } from '@/press/studio'
import { Roast } from './draw/roast'

/**
 * 抽豆機：一台滾筒烘豆機。生豆倒進去，烘到抽中那支的深淺，
 * 下豆門一開，卡片跟著熱豆子掉出來、翻開。整段約 7 秒，點畫面任何地方就跳到結果。
 */
const props = defineProps({
  beans: { type: Array, required: true },
  last: { type: Object, default: null },
})
const emit = defineEmits(['drawn', 'close'])

const dialog = useTemplateRef('dialog')
const room = useTemplateRef('room')
const rig = useTemplateRef('rig')
const live = useTemplateRef('live')
const front = useTemplateRef('front')
const chute = useTemplateRef('chute')
const ticket = useTemplateRef('ticket')
const buy = useTemplateRef('buy')
const bean = shallowRef(null)
const phase = ref('roast') // roast → peek → drop → open
const round = ref(0)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
let show = null
let timer

async function start() {
  const next = pickNext(props.beans, bean.value ?? props.last)
  if (!next) return emit('close')
  show?.stop()
  bean.value = next
  phase.value = 'roast'
  const mine = ++round.value
  await nextTick()
  if (mine !== round.value) return
  if (!set()) return calm && finish()
  if (!calm) return show.start(next.roast)
  show.still(next.roast)
}
/** 量卡片、畫好場景；畫不了（沒有 canvas）就回 false */
function set() {
  show ??= new Roast(
    {
      room: room.value,
      rig: rig.value,
      live: live.value,
      front: front.value,
      chute: chute.value,
      ticket: ticket.value,
    },
    (name) => (name === 'open' ? opened() : (phase.value = name)),
  )
  show.els.ticket = ticket.value
  return show.layout(pixelRatio())
}
function opened() {
  if (phase.value === 'open') return
  phase.value = 'open'
  emit('drawn', bean.value)
  nextTick(() => buy.value?.$el.focus({ preventScroll: true }))
}
/** 跳到結果 */
function finish() {
  if (phase.value === 'open') return
  if (show?.back) show.skip()
  else opened()
}
function resize() {
  clearTimeout(timer)
  timer = setTimeout(() => set() && show.draw(), 120)
}

onMounted(() => {
  dialog.value.showModal()
  start()
  addEventListener('resize', resize)
})
onBeforeUnmount(() => {
  round.value++
  clearTimeout(timer)
  show?.stop()
  removeEventListener('resize', resize)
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
    <canvas ref="room" class="print" aria-hidden="true" />
    <canvas ref="rig" class="print" aria-hidden="true" />
    <canvas ref="live" class="view" aria-hidden="true" />
    <div ref="chute" class="chute">
      <div v-if="bean" :key="round" ref="ticket" :inert="phase !== 'open'">
        <BeanCard :bean="bean" :held="phase !== 'open'" />
      </div>
    </div>
    <canvas ref="front" class="view" aria-hidden="true" />

    <p class="sr-only" aria-live="polite">{{ phase === 'open' ? `抽到${beanTitle(bean)}` : '' }}</p>
    <div v-if="phase === 'open'" class="acts" @click.stop>
      <AppButton ref="buy" :to="`/beans/${bean.id}`" class="buy">去買這支</AppButton>
      <AppButton variant="line" class="more" @click="start">再抽一次</AppButton>
    </div>
    <div v-else class="acts">
      <button type="button" class="skip min-h-12 px-5" @click.stop="finish">跳過</button>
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
    --near: #1c0d0999;
    --far: #1c0d0980;
    --focus: var(--color-huang);
    animation: enter 0.25s;
  }
  @keyframes enter {
    from {
      opacity: 0;
    }
  }

  /* 位置和縮放由 draw/roast.js 每格寫進 transform */
  .print {
    @apply pointer-events-none absolute top-0 max-w-none;
    transform-origin: 50% 0;
    will-change: transform;
  }
  .view {
    @apply pointer-events-none absolute inset-0 h-full w-full;
  }
  .chute {
    @apply absolute top-0 left-1/2;
    width: max(150px, min(300px, 72vw, calc((100vh - 330px) / 1.18)));
    transform: translate(-50%, 100vh);
    transform-origin: 50% 0;
  }
  /* 卡片從出口的門縫出來：線以上看不見 */
  .roast .chute,
  .peek .chute,
  .drop .chute {
    -webkit-clip-path: inset(0 -100vw -100vh);
    clip-path: inset(0 -100vw -100vh);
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
  .skip {
    @apply border-2 border-mo bg-paper text-mo;
  }
  .close {
    @apply absolute top-3 right-3 grid size-12 place-items-center border-2 border-mo bg-paper text-mo;
  }
  .close svg {
    @apply w-4.5 fill-none stroke-current stroke-2;
  }
  /* 橫拿的手機：卡片整張縮小（draw/roast.js），按鈕放到右邊 */
  @media (max-height: 520px) {
    .chute {
      width: 230px;
    }
    .acts {
      @apply inset-x-auto right-4 bottom-4 flex-col;
    }
  }
}
</style>
