<script setup>
import PlateKey from '@/components/bean/PlateKey.vue'
import { FLAVORS, PROCESSES, ROASTS } from '@/lib/labels'

/** 凡例：圖版四層各代表什麼 */
const fromMap = (map) => Object.entries(map).map(([value, o]) => ({ value, label: o.label }))
const keys = [
  {
    title: '山是產地',
    kind: 'origin',
    samples: ['衣索比亞', '瓜地馬拉', '哥倫比亞'].map((c) => ({ value: c, label: c })),
  },
  { title: '天色是烘焙度', kind: 'roast', samples: fromMap(ROASTS) },
  { title: '刻線是處理法', kind: 'process', samples: fromMap(PROCESSES) },
  { title: '枝頭是風味', kind: 'flavor', samples: fromMap(FLAVORS) },
]
</script>

<template>
  <section
    id="legend"
    class="on-ink bg-zhu-field py-[clamp(56px,8vw,120px)] text-white"
    aria-labelledby="legend-title"
  >
    <div class="page legend">
      <header>
        <h2 id="legend-title" class="headline">凡例</h2>
        <p>
          <span
            v-for="part in ['怎麼看圖：', '山、天色、刻線、枝頭，', '各代表一件事。']"
            :key="part"
            class="inline-block"
            >{{ part }}</span
          >
        </p>
      </header>
      <div class="keys">
        <div v-for="key in keys" :key="key.kind" class="key">
          <h3>{{ key.title }}</h3>
          <ul>
            <li v-for="s in key.samples" :key="s.value">
              <PlateKey
                :kind="key.kind"
                :value="s.value"
                ratio="var(--sample)"
                class="border-3 border-paper md:border-5"
              />
              <span class="mt-1 block leading-snug max-md:text-center max-md:text-[1rem]">{{ s.label }}</span>
            </li>
          </ul>
        </div>
      </div>
      <p class="note">本店只賣原豆，分半磅與 1 磅兩種，請在沖煮前再磨。</p>
    </div>
  </section>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .legend {
    @apply grid gap-x-[clamp(28px,5vw,80px)] gap-y-7 lg:grid-cols-[1fr_auto];
  }
  /* 直排書的讀法：標題在最右邊，由右往左讀 */
  header {
    @apply grid content-start gap-3 lg:col-start-2 lg:row-start-1 lg:gap-5 lg:[writing-mode:vertical-rl];
  }
  h2,
  header p {
    @apply lg:tracking-widest;
  }
  .keys {
    @apply grid gap-7 md:grid-cols-2 md:gap-10 lg:col-start-1 lg:row-start-1 lg:grid-cols-4 lg:gap-[clamp(20px,3vw,48px)] lg:[direction:rtl];
  }
  .key {
    @apply flex gap-3 md:flex-row-reverse md:gap-3.5;
    direction: ltr;
  }
  h3 {
    @apply h-[10.5rem] text-[1.25rem] leading-tight tracking-widest whitespace-nowrap [writing-mode:vertical-rl] md:h-auto md:text-[1.5625rem];
  }
  ul {
    @apply grid min-w-0 flex-1 grid-cols-3 content-start gap-2 md:grid-cols-1 md:gap-4.5;
    --sample: 4 / 5;
  }
  @media (width >= 48rem) {
    ul {
      --sample: 3 / 2;
    }
  }
  .note {
    @apply lg:col-span-2 lg:text-right;
  }
}
</style>
