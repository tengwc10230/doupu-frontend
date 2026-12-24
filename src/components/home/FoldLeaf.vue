<script setup>
import { useTemplateRef } from 'vue'
import BeanNotes from '@/components/bean/BeanNotes.vue'
import RoastMark from '@/components/bean/RoastMark.vue'
import { usePlate } from '@/composables/usePlate'
import { plateFields } from '@/press/studio'
import { FLAVORS, PROCESSES, ROASTS, beanTitle } from '@/lib/labels'
import { price } from '@/lib/format'

/**
 * 摺冊的一摺。斜面畫在 canvas 裡而不是用 CSS 傾斜，邊緣才平滑，字也保持端正。
 * down：這一摺往右下斜；相鄰兩摺相反，山才會連著山。
 */
const props = defineProps({ bean: { type: Object, required: true }, down: Boolean })
const SLOPE = 0.042 // 每 1px 寬下降多少
const canvas = useTemplateRef('canvas')
const drop = (el) => Math.round(el.clientWidth * SLOPE)

function place(image, el, scale) {
  const w = image.width
  const d = drop(el) * scale
  el.width = w
  el.height = image.height + d
  const c = el.getContext('2d')
  const k = d / w
  c.setTransform(1, props.down ? k : -k, 0, 1, 0, props.down ? 0 : d)
  c.drawImage(image, 0, 0)
  // 背光的那一面
  c.globalCompositeOperation = 'source-atop'
  const g = c.createLinearGradient(0, 0, w, 0)
  const stops = props.down
    ? [
        [0.5, '#0b2a3500'],
        [1, '#0b2a3544'],
      ]
    : [
        [0, '#0b2a355c'],
        [0.6, '#0b2a3518'],
      ]
  stops.forEach(([o, color]) => g.addColorStop(o, color))
  c.fillStyle = g
  c.fillRect(0, 0, w, image.height)
}

usePlate(canvas, () => ({ type: 'bean', bean: plateFields(props.bean) }), {
  place,
  height: (el) => el.clientHeight - drop(el),
})
</script>

<template>
  <!-- 空的 touchstart：iPhone 要有它，按下的樣子（:active）才會出現 -->
  <li class="leaf" :class="down ? 'down' : 'up'" :style="{ '--slope': SLOPE }" @touchstart.passive="() => {}">
    <!-- 圖也能點；和下面的豆名是同一個連結，所以報讀和 Tab 都略過這個 -->
    <RouterLink :to="`/beans/${bean.id}`" class="picture" tabindex="-1" aria-hidden="true" draggable="false">
      <canvas ref="canvas" />
    </RouterLink>
    <div class="caption">
      <h3 class="bean-name text-[1.375rem] leading-snug">
        <!-- 拖曳摺冊時，瀏覽器不要把連結當成可拖的東西 -->
        <RouterLink
          :to="`/beans/${bean.id}`"
          draggable="false"
          class="after:absolute after:inset-0"
          :aria-label="beanTitle(bean)"
        >
          <span class="block font-text text-[1.0625rem] font-normal">{{ bean.country }}</span>{{ bean.name }}
        </RouterLink>
      </h3>
      <p class="mt-1.5 flex items-center gap-2">
        <RoastMark :roast="bean.roast" />{{ ROASTS[bean.roast].label }}，{{ FLAVORS[bean.flavor].label }}，{{
          PROCESSES[bean.process].label
        }}
      </p>
      <p><BeanNotes :notes="bean.notes" /></p>
      <p>
        <b class="text-[1.1875rem]">{{ price(bean.minPrice) }}</b> 起
      </p>
    </div>
  </li>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .leaf {
    @apply relative w-(--leaf) flex-none snap-start text-left text-mo;
    direction: ltr; /* 外層由右往左排；Safari 的 li 會跟著靠右，所以上面要寫明靠左 */
    container-type: inline-size;
    transition:
      transform 0.35s cubic-bezier(0.2, 0.7, 0.2, 1),
      filter 0.35s;
  }
  /* 選到的那一摺被拿起來：浮起，影子落在旁邊的摺上 */
  .leaf:has(:focus-visible),
  .leaf:active {
    @apply z-2;
    transform: translateY(-14px);
    filter: drop-shadow(0 16px 14px #04161fb0);
  }
  @media (hover: hover) {
    .leaf:hover {
      @apply z-2;
      transform: translateY(-14px);
      filter: drop-shadow(0 16px 14px #04161fb0);
    }
  }
  .leaf:active {
    transform: translateY(-6px);
    transition-duration: 0.1s;
  }
  @media (prefers-reduced-motion: reduce) {
    .leaf {
      transition: none;
    }
  }
  .picture {
    @apply relative z-1 block;
  }
  canvas {
    @apply block w-full;
    aspect-ratio: 34 / 47.5;
  }
  .caption {
    --d: calc(100cqw * var(--slope));
    @apply bg-paper px-5 pb-9 leading-relaxed;
    margin-top: calc(-1 * var(--d) - 1px);
    padding-top: calc(var(--d) + 14px);
  }
  .down .caption {
    background-image: linear-gradient(90deg, #0b2a3500 50%, #0b2a3530);
    clip-path: polygon(0 0, 100% 0, 100% 100%, 0 calc(100% - var(--d)));
  }
  .up .caption {
    background-image: linear-gradient(90deg, #0b2a353c, #0b2a350c 60%);
    clip-path: polygon(0 0, 100% 0, 100% calc(100% - var(--d)), 0 100%);
  }
  .leaf:has(:focus-visible) .caption {
    box-shadow: inset 0 0 0 4px var(--color-zhu);
  }
  .leaf a:focus-visible {
    outline: none;
  }
}
</style>
