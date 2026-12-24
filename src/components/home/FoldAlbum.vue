<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import FoldLeaf from './FoldLeaf.vue'
import { useCatalog } from '@/composables/useCatalog'

/** 摺冊：最新六支，由右往左翻。可以用滑鼠拖、觸控滑、方向鍵或按鈕。 */
const { newest, status, error, load } = useCatalog()
const fold = useTemplateRef('fold')
const atStart = ref(true)
const atEnd = ref(false)
const dragging = ref(false)
let drag = null

function measure() {
  const el = fold.value
  if (!el) return
  const x = Math.abs(el.scrollLeft) // 由右往左排，scrollLeft 是負的
  atStart.value = x < 4
  atEnd.value = x > el.scrollWidth - el.clientWidth - 4
}
function turn(direction) {
  const el = fold.value
  const leaf = el.querySelector('li').offsetWidth
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollBy({
    left: -direction * leaf * Math.max(1, Math.floor(el.clientWidth / 440)),
    behavior: smooth ? 'smooth' : 'auto',
  })
}

// 觸控交給瀏覽器原生捲動；滑鼠自己算
function onDown(e) {
  if (e.pointerType !== 'mouse' || e.button !== 0) return
  drag = { x: e.clientX, from: fold.value.scrollLeft, moved: false, last: e.clientX, speed: 0 }
}
function onMove(e) {
  if (!drag) return
  if (!(e.buttons & 1)) return onUp() // 在外面放開的，這裡沒收到 pointerup
  const dx = e.clientX - drag.x
  if (!drag.moved && Math.abs(dx) < 5) return
  if (!drag.moved) {
    drag.moved = dragging.value = true
    fold.value.setPointerCapture(e.pointerId)
  }
  drag.speed = drag.speed * 0.6 + (e.clientX - drag.last) * 0.4
  drag.last = e.clientX
  fold.value.scrollLeft = drag.from - dx
}
function onUp() {
  if (!drag) return
  const { moved, speed } = drag
  drag = null
  if (!moved) return
  // 放手後順著力道再滑一段，然後停在最近的一摺
  const el = fold.value
  const leaf = el.querySelector('li').offsetWidth
  const target = -Math.round(Math.abs(Math.min(0, el.scrollLeft - speed * 9)) / leaf) * leaf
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
  observer.observe(fold.value)
})
watch(newest, () => nextTick(measure))
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section
    id="new"
    class="on-ink overflow-hidden bg-deep pt-[clamp(56px,8vw,112px)] pb-[clamp(40px,5vw,72px)] text-paper"
    aria-labelledby="new-title"
  >
    <header class="page flex flex-wrap items-end gap-x-10 gap-y-4">
      <h2 id="new-title" class="headline">最新上架</h2>
      <p class="max-w-[24em]">
        <span
          v-for="part in ['這是一本摺冊，', '山連著山。', '由右往左翻，', '第一摺最新。']"
          :key="part"
          class="inline-block"
          >{{ part }}</span
        >
      </p>
      <div v-if="status !== 'error'" class="flex gap-2.5 md:ml-auto">
        <button type="button" class="turn" :disabled="atEnd" @click="turn(1)">往左翻</button>
        <button type="button" class="turn" :disabled="atStart" @click="turn(-1)">翻回來</button>
      </div>
    </header>
    <div v-if="status === 'error'" role="alert" class="page py-14">
      <p class="mb-5">摺冊讀不出來：{{ error.message }}</p>
      <AppButton class="border-paper" @click="load">再試一次</AppButton>
    </div>
    <ul
      v-else
      ref="fold"
      class="fold"
      :class="{ dragging }"
      tabindex="0"
      aria-label="最新上架的六支豆子，可以用左右方向鍵翻"
      @keydown.left.prevent="turn(1)"
      @keydown.right.prevent="turn(-1)"
      @scroll.passive="measure"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
      @click.capture="onClick"
    >
      <template v-if="newest.length"
        ><FoldLeaf v-for="(b, i) in newest" :key="b.id" :bean="b" :down="i % 2 === 0"
      /></template>
      <template v-else><li v-for="i in 6" :key="i" class="blank" aria-hidden="true" /></template>
    </ul>
  </section>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .turn {
    @apply min-h-12 min-w-26 border-2 border-paper transition-colors duration-150 hover:not-disabled:bg-paper hover:not-disabled:text-mo disabled:cursor-default disabled:border-paper/40 disabled:text-paper/55;
  }
  .fold {
    @apply flex cursor-grab snap-x snap-proximity overflow-x-auto overscroll-x-contain px-gutter pt-10 pb-10 max-md:snap-mandatory;
    /* 手機上旁邊那摺只露出紙邊，不會露出切到一半的字；橫拿或小平板就並排，不然一摺會比畫面還高 */
    --leaf: calc(100vw - 2 * var(--spacing-gutter) - 6px);
    direction: rtl;
    scroll-padding: var(--spacing-gutter);
    scrollbar-width: none;
  }
  @media (width >= 480px) {
    .fold {
      --leaf: clamp(286px, 25.5vw, 372px);
    }
  }
  .fold:focus-visible {
    outline-offset: -6px;
  }
  .dragging {
    @apply cursor-grabbing snap-none select-none;
  }
  .dragging :deep(a) {
    cursor: grabbing;
  }
  .blank {
    /* 和印好的一摺同高：圖版比例加上說明文字，資料到了才不會把下面推開 */
    @apply h-[calc(var(--leaf)*1.397+194px)] w-(--leaf) flex-none border-r border-paper/30 bg-paper/10;
  }
}
</style>
