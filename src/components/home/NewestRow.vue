<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import BeanCard from '@/components/bean/BeanCard.vue'
import { useCatalog } from '@/composables/useCatalog'

/** 最新六支，一支一張卡片，第一次看到時一張張翻開。可以用滑鼠拖、觸控滑、方向鍵或按鈕。 */
const { newest, status, error, load } = useCatalog()
const row = useTemplateRef('row')
const atStart = ref(true)
const atEnd = ref(false)
const dragging = ref(false)
let drag = null

function measure() {
  const el = row.value
  if (!el) return
  const x = el.scrollLeft
  atStart.value = x < 4
  atEnd.value = x > el.scrollWidth - el.clientWidth - 4
}
/** 一張卡片加上間距的寬度 */
const pitch = (el) => el.children[1].offsetLeft - el.children[0].offsetLeft
function turn(direction) {
  const el = row.value
  const step = pitch(el)
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollBy({
    left: direction * step * Math.max(1, Math.floor(el.clientWidth / 440)),
    behavior: smooth ? 'smooth' : 'auto',
  })
}

// 觸控交給瀏覽器原生捲動；滑鼠自己算
function onDown(e) {
  if (e.pointerType !== 'mouse' || e.button !== 0) return
  drag = { x: e.clientX, from: row.value.scrollLeft, moved: false, last: e.clientX, speed: 0 }
}
function onMove(e) {
  if (!drag) return
  if (!(e.buttons & 1)) return onUp() // 在外面放開的，這裡沒收到 pointerup
  const dx = e.clientX - drag.x
  if (!drag.moved && Math.abs(dx) < 5) return
  if (!drag.moved) {
    drag.moved = dragging.value = true
    row.value.setPointerCapture(e.pointerId)
  }
  drag.speed = drag.speed * 0.6 + (e.clientX - drag.last) * 0.4
  drag.last = e.clientX
  row.value.scrollLeft = drag.from - dx
}
function onUp() {
  if (!drag) return
  const { moved, speed } = drag
  drag = null
  if (!moved) return
  // 放手後順著力道再滑一段，然後停在最近的一張
  const el = row.value
  const step = pitch(el)
  const target = Math.round((el.scrollLeft - speed * 9) / step) * step
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'auto' })
  setTimeout(() => (dragging.value = false), smooth ? 450 : 0)
}
/** 拖完放手不算點連結 */
function onClick(e) {
  if (dragging.value) e.preventDefault()
}

let observer
onMounted(() => {
  observer = new ResizeObserver(measure)
  observer.observe(row.value)
})
watch(newest, () => nextTick(measure))
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section
    id="new"
    class="on-ink overflow-hidden bg-deep pt-[clamp(56px,8vw,112px)] pb-[clamp(24px,3vw,48px)] text-paper"
    aria-labelledby="new-title"
  >
    <header class="page flex flex-wrap items-end gap-x-10 gap-y-4">
      <h2 id="new-title" class="headline">最新上架</h2>
      <div v-if="status !== 'error'" class="ml-auto flex gap-2.5">
        <button type="button" class="turn" :disabled="atStart" aria-label="看前面的豆子" @click="turn(-1)">
          <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M8 1L3 6l5 5" /></svg>
        </button>
        <button type="button" class="turn" :disabled="atEnd" aria-label="看後面的豆子" @click="turn(1)">
          <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4 1l5 5-5 5" /></svg>
        </button>
      </div>
    </header>
    <div v-if="status === 'error'" role="alert" class="page py-14">
      <p class="mb-5">最新上架讀不出來：{{ error.message }}</p>
      <AppButton class="border-paper" @click="load">再試一次</AppButton>
    </div>
    <ul
      v-else
      ref="row"
      class="row"
      :class="{ dragging }"
      tabindex="0"
      aria-label="最新上架的六支豆子，可以用左右方向鍵移動"
      @keydown.left.prevent="turn(-1)"
      @keydown.right.prevent="turn(1)"
      @scroll.passive="measure"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
      @click.capture="onClick"
    >
      <template v-if="newest.length"
        ><li v-for="b in newest" :key="b.id" class="place"><BeanCard :bean="b" deal /></li
      ></template>
      <template v-else><li v-for="i in 6" :key="i" class="blank" aria-hidden="true" /></template>
    </ul>
  </section>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .turn {
    @apply grid size-12 place-items-center border-2 border-paper transition-colors duration-150 hover:not-disabled:bg-paper hover:not-disabled:text-mo disabled:cursor-default disabled:border-paper/40 disabled:text-paper/55;
  }
  .turn svg {
    @apply w-4 fill-none stroke-current stroke-2;
  }
  .row {
    /* 上下留白給浮起的卡片和影子，不然會被捲動區切掉 */
    @apply flex snap-x snap-proximity gap-5 overflow-x-auto overscroll-x-contain px-gutter pt-10 pb-20 max-md:snap-mandatory md:gap-7;
    /* 手機上露出下一張的邊，看得出可以滑 */
    --card: calc(100vw - 2 * var(--spacing-gutter) - 40px);
    scroll-padding: var(--spacing-gutter);
    scrollbar-width: none;
  }
  @media (width >= 480px) {
    .row {
      --card: clamp(280px, 24vw, 350px);
    }
  }
  .row:focus-visible {
    outline-offset: -6px;
  }
  .place {
    @apply w-(--card) flex-none snap-start;
    --near: #03121a99;
    --far: #03121a80;
    --focus: var(--color-huang);
  }
  /* 拿起一張時，其他的退後 */
  @media (hover: hover) {
    .row:has(li:hover) > :deep(li:not(:hover)) {
      filter: brightness(0.84);
    }
  }
  .dragging {
    @apply cursor-grabbing snap-none select-none;
  }
  .dragging :deep(a) {
    cursor: grabbing;
  }
  .blank {
    /* 和印好的卡片同高：圖版比例加上說明文字，資料到了才不會把下面推開 */
    @apply h-[calc((var(--card)-28px)*40/34+196px)] w-(--card) flex-none rounded-[16px] bg-paper/15;
  }
}
</style>
