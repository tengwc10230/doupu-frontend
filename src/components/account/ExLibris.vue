<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import BeanPlate from '@/components/bean/BeanPlate.vue'
import { hash } from '@/press/origins'
import { FLAVORS, PROCESSES, ROASTS } from '@/lib/labels'

/** 藏書票：貼在書封內頁、寫著主人名字的小版畫。山形和配色由名字決定，同名永遠同一張。 */
const props = defineProps({ name: { type: String, default: '' } })
const shown = computed(() => props.name.trim())

// 打字時字先跟上，圖版等停手再印
const settled = ref(shown.value)
let timer
watch(shown, (name) => {
  clearTimeout(timer)
  timer = setTimeout(() => (settled.value = name), 350)
})
onBeforeUnmount(() => clearTimeout(timer))

const scene = computed(() => {
  const seed = hash(settled.value || '豆譜')
  const pick = (map, shift) => Object.keys(map)[(seed >>> shift) % 3]
  return {
    id: seed % 9973,
    country: settled.value || '豆譜',
    name: '',
    roast: pick(ROASTS, 3),
    flavor: pick(FLAVORS, 9),
    process: pick(PROCESSES, 15),
  }
})
const size = computed(() => (shown.value.length > 12 ? 'long' : shown.value.length > 5 ? 'mid' : 'short'))
</script>

<template>
  <figure class="ticket">
    <div class="plate"><BeanPlate :bean="scene" decorative /></div>
    <figcaption>
      <span class="top">豆譜藏書票</span>
      <span class="name" :class="[size, { 'text-mo-soft': !shown }]">{{ shown || '你的名字' }}</span>
      <span>藏書</span>
    </figcaption>
  </figure>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  .ticket {
    @apply grid grid-cols-[104px_1fr] border-2 border-mo bg-white p-2;
  }
  .plate {
    @apply border border-mo;
  }
  figcaption {
    @apply flex min-w-0 flex-wrap content-center items-baseline gap-x-3 pl-4 leading-snug;
  }
  .top {
    @apply w-full;
  }
  .name {
    @apply min-w-0 font-display font-black [overflow-wrap:anywhere];
  }
  .short {
    font-size: 30px;
  }
  .mid {
    font-size: 24px;
  }
  .long {
    font-size: 18px;
  }
  @media (width >= 48rem) {
    .ticket {
      @apply block p-3;
      container-type: inline-size;
    }
    figcaption {
      @apply justify-between pt-3 pl-0;
    }
    .name {
      @apply flex-1 border-b border-mo text-center;
    }
    /* 夠寬才排成一行：豆譜藏書票＿＿＿藏書 */
    @container (width >= 24rem) {
      figcaption {
        @apply flex-nowrap;
      }
      .top {
        @apply w-auto shrink-0;
      }
      figcaption > :last-child {
        @apply shrink-0;
      }
      .short {
        font-size: 34px;
      }
    }
  }
}
</style>
