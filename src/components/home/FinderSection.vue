<script setup>
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import RoastMark from '@/components/bean/RoastMark.vue'
import PickCard from './PickCard.vue'
import PickSheet from './PickSheet.vue'
import { useCatalog } from '@/composables/useCatalog'
import { firstPick, inStock } from '@/lib/beans'
import { FLAVORS, ROASTS, toOptions } from '@/lib/labels'

/** 檢索表：左邊選烘焙度，上面選風味。格裡放支數和兩支豆子，選豆就換成那一支的圖版。 */
const { beans, newest, status, error, load } = useCatalog()
const roasts = toOptions(ROASTS)
const flavors = toOptions(FLAVORS)

const cells = computed(() => {
  const map = {}
  for (const b of beans.value) (map[`${b.roast} ${b.flavor}`] ??= []).push(b)
  // 有貨的排前面，點了才買得到
  for (const list of Object.values(map)) list.sort((a, b) => inStock(b) - inStock(a))
  return map
})
const cell = (r, f) => cells.value[`${r.value} ${f.value}`] ?? []

const selected = shallowRef(null) // 桌機右側的卡片
const onSheet = shallowRef(null) // 手機底部的卡片
const wide = ref(true)
onMounted(() => {
  const query = matchMedia('(min-width: 64rem)')
  wide.value = query.matches
  query.addEventListener('change', (e) => {
    wide.value = e.matches
    onSheet.value = null
  })
})
watch(beans, (list) => (selected.value ??= firstPick(list, newest.value)), { immediate: true })

function choose(bean) {
  selected.value = bean
  if (!wide.value) onSheet.value = bean
}
</script>

<template>
  <section id="find" class="bg-huang py-[clamp(56px,8vw,120px)]" aria-labelledby="find-title">
    <div
      class="page grid items-start gap-x-[clamp(32px,5vw,88px)] gap-y-7 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"
    >
      <div>
        <h2 id="find-title" class="headline">先問兩件事</h2>
        <p class="mt-3 max-w-[25em]">
          烘到幾分？喝起來像什麼？左邊選烘焙度，上面選風味，交會的那一格就是你的豆子。點豆名，看那一支的圖。
        </p>

        <div v-if="status === 'error'" role="alert" class="mt-8 border-y-4 border-mo py-8">
          <p class="font-display text-[1.5rem] font-black">檢索表讀不出來</p>
          <p class="mt-1 mb-5">{{ error.message }}</p>
          <AppButton @click="load">再試一次</AppButton>
        </div>
        <table v-else :aria-busy="status === 'loading'">
          <caption class="sr-only">
            依烘焙度和風味找豆子
          </caption>
          <thead>
            <tr>
              <td />
              <th v-for="f in flavors" :key="f.value" scope="col">
                <RouterLink :to="{ path: '/beans', query: { flavor: f.value } }">{{ f.label }}</RouterLink>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in roasts" :key="r.value">
              <th scope="row">
                <RouterLink :to="{ path: '/beans', query: { roast: r.value } }"
                  >{{ r.label }}<RoastMark :roast="r.value"
                /></RouterLink>
              </th>
              <td
                v-for="f in flavors"
                :key="f.value"
                :class="{ hatched: status === 'ready' && !cell(r, f).length }"
              >
                <div v-if="cell(r, f).length" class="cell">
                  <button
                    v-for="b in cell(r, f).slice(0, 2)"
                    :key="b.id"
                    type="button"
                    class="pick"
                    :aria-pressed="wide ? selected?.id === b.id : undefined"
                    :aria-haspopup="wide ? undefined : 'dialog'"
                    @click="choose(b)"
                  >
                    <span class="block text-[0.875rem] md:text-[0.9375rem]">{{ b.country }}</span>
                    <strong class="bean-name">{{ b.name }}</strong>
                  </button>
                  <RouterLink
                    v-if="cell(r, f).length > 2"
                    :to="{ path: '/beans', query: { roast: r.value, flavor: f.value } }"
                    class="more"
                    :aria-label="`${r.label}、${f.label}，看全部 ${cell(r, f).length} 支`"
                  >
                    <span class="max-md:sr-only">全部&nbsp;</span>{{ cell(r, f).length }} 支
                  </RouterLink>
                </div>
                <span v-else-if="status === 'ready'" class="sr-only">目前沒有</span>
              </td>
            </tr>
          </tbody>
        </table>
        <p class="mt-4">
          <template v-if="status === 'ready'">空著的格子目前沒有豆子。</template>
          <template v-else-if="status === 'loading'">正在排版</template>
        </p>
      </div>
      <PickCard
        v-if="selected && wide"
        :bean="selected"
        class="sticky top-[calc(20px+var(--bar,0px))] transition-[top] duration-300"
      />
    </div>
    <PickSheet v-model="onSheet" />
  </section>
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  table {
    @apply mt-8 w-full table-fixed border-collapse border-y-4 border-mo;
  }
  th,
  td {
    @apply h-px border border-mo p-0 align-top;
  }
  tr > :first-child {
    @apply w-[17%] border-l-0 md:w-[19%];
  }
  tr > :last-child {
    @apply border-r-0;
  }
  th a {
    @apply flex h-full min-h-14 flex-col items-center justify-center gap-2 px-0.5 py-2 text-center font-display text-[1.0625rem] leading-tight font-black transition-colors duration-150 hover:bg-mo hover:text-huang md:text-[clamp(1.125rem,1.7vw,1.4375rem)];
  }
  tbody td {
    @apply h-[150px] md:h-[164px];
  }
  /* 用最小高度而不是 100%：Firefox 的格子不會跟著 100% 高的內容長高，字會疊在一起 */
  .cell {
    @apply flex min-h-[150px] flex-col md:min-h-[164px];
  }
  .pick {
    @apply block min-h-14 w-full px-2 py-1.5 text-left leading-tight transition-colors duration-150 hover:bg-[#ffd65c] md:px-3.5;
  }
  .pick strong {
    @apply text-[1rem] leading-tight underline decoration-mo/45 decoration-1 underline-offset-4 md:text-[1.125rem];
  }
  .pick:hover strong {
    @apply decoration-mo decoration-2;
  }
  .pick[aria-pressed='true'] {
    @apply bg-paper;
  }
  .more {
    @apply mt-auto flex min-h-11 items-center px-2 underline decoration-1 underline-offset-[5px] hover:decoration-2 md:px-3.5;
  }
}
</style>
