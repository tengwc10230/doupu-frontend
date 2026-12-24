<script setup>
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import BeanGrid from '@/components/bean/BeanGrid.vue'
import BeanPlate from '@/components/bean/BeanPlate.vue'
import RoastMark from '@/components/bean/RoastMark.vue'
import PlateReading from '@/components/shop/PlateReading.vue'
import PurchaseForm from '@/components/shop/PurchaseForm.vue'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import { useCatalog } from '@/composables/useCatalog'
import { useRequest } from '@/composables/useRequest'
import { otherRoasts, similar } from '@/lib/beans'
import { brewTips } from '@/lib/brew'
import { FLAVORS, PROCESSES, ROASTS, beanTitle } from '@/lib/labels'
import { setTitle } from '@/router'

const route = useRoute()
const id = computed(() => (route.name === 'bean' ? Number(route.params.id) : null))
const { data, error, loading, reload } = useRequest(() =>
  id.value !== null ? { path: `/products/${id.value}` } : null,
)
// 換到另一支時，上一支的資料先不要留在畫面上
const bean = computed(() => (data.value?.id === id.value ? data.value : null))
watch(bean, (b) => b && setTitle(beanTitle(b)), { immediate: true })

const tips = computed(() => brewTips(bean.value?.description))
const { beans } = useCatalog()
const roasts = computed(() => (bean.value ? otherRoasts(beans.value, bean.value) : []))
const near = computed(() => (bean.value ? similar(beans.value, bean.value) : []))
</script>

<template>
  <article v-if="bean" class="page pt-3 pb-20 md:pt-6 md:pb-28">
    <div
      class="grid grid-cols-[minmax(0,1fr)] items-start gap-x-[clamp(28px,5vw,88px)] gap-y-7 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
    >
      <!-- 換豆子時整張重來，第一次看到的豆子才會印一趟 -->
      <BeanPlate :key="bean.id" :bean="bean" ratio="var(--plate)" print class="plate" />

      <div class="md:pt-2">
        <h1>
          <span class="block font-text text-[clamp(1.25rem,1.8vw,1.625rem)] leading-snug font-normal">{{
            bean.country
          }}</span>
          <span class="bean-name block text-[clamp(2.375rem,5vw,4.625rem)] leading-[1.12]">{{
            bean.name
          }}</span>
          <span class="mt-3 flex items-center gap-3 text-[clamp(1.25rem,1.8vw,1.625rem)] leading-snug">
            <RoastMark :roast="bean.roast" /><span class="sr-only">｜</span>{{ ROASTS[bean.roast].label }}
            <span v-if="roasts.length" class="font-text text-[1.0625rem] font-normal">
              <template v-for="(r, i) in roasts" :key="r.id"
                >{{ i ? '、' : '也有'
                }}<RouterLink :to="`/beans/${r.id}`" class="link">{{
                  ROASTS[r.roast].label
                }}</RouterLink></template
              >
            </span>
          </span>
        </h1>
        <p class="mt-1 text-mo-soft">{{ FLAVORS[bean.flavor].label }}，{{ PROCESSES[bean.process].label }}</p>

        <div class="notes">
          <ul aria-label="喝起來像">
            <li v-for="n in bean.notes" :key="n">{{ n }}</li>
          </ul>
        </div>

        <PurchaseForm :bean="bean" @added="reload">
          <template v-if="near.length" #sold-out
            >可以先看口味最近的<RouterLink :to="`/beans/${near[0].id}`" class="link"
              >{{ near[0].country }} {{ near[0].name }}</RouterLink
            >。</template
          >
        </PurchaseForm>

        <p class="mt-5 max-w-[34em] whitespace-pre-line">{{ bean.description }}</p>

        <section v-if="tips.length" class="facts" aria-labelledby="brew-title">
          <h2 id="brew-title">店主的沖法</h2>
          <dl>
            <div v-for="t in tips" :key="t.label">
              <dt>{{ t.label }}</dt>
              <dd>{{ t.value }}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>

    <PlateReading :bean="bean" class="mt-16 md:mt-28" />

    <section v-if="near.length" class="mt-16 md:mt-28" aria-labelledby="near-title">
      <div class="mb-5 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 md:mb-7">
        <h2 id="near-title" class="text-[clamp(1.625rem,3vw,2.5rem)] leading-tight">口味相近的豆子</h2>
        <RouterLink :to="{ path: '/beans', query: { flavor: bean.flavor } }" class="link"
          >看全部{{ FLAVORS[bean.flavor].label }}的豆子</RouterLink
        >
      </div>
      <BeanGrid :beans="near" class="near" />
    </section>
  </article>

  <EmptyState
    v-else-if="error?.status === 404"
    heading="h1"
    title="這支豆子不在架上"
    message="它可能賣完下架了，或網址打錯了。"
  >
    <AppButton to="/beans">看全部豆子</AppButton>
  </EmptyState>
  <ErrorState
    v-else-if="error"
    heading="h1"
    title="這張圖版沒印出來"
    :message="error.message"
    :loading="loading"
    @retry="reload"
  />
  <LoadingState v-else label="正在上墨" />
</template>

<style scoped>
@reference '@/assets/main.css';
@layer components {
  .plate {
    --plate: 1 / 1;
  }
  @media (width >= 48rem) {
    .plate {
      --plate: 34 / 41;
      position: sticky;
      top: calc(20px + var(--bar, 0px));
      transition: top 0.28s;
      max-height: calc(100svh - 40px);
    }
  }
  .notes {
    @apply my-5 overflow-hidden border-y border-mo py-3 md:my-7 md:py-4;
  }
  /* 左移一個格寬，換行後每行開頭的分隔線都會被切掉 */
  .notes ul {
    @apply -ml-[17px] flex flex-wrap gap-y-1;
  }
  .notes li {
    @apply border-l border-mo px-4 font-display text-[clamp(1.3125rem,2vw,1.8125rem)] leading-snug font-black;
  }
  .facts {
    @apply mt-7;
  }
  .facts h2 {
    @apply mb-2 text-[1.3125rem] leading-snug;
  }
  /* 一格一件事，像器材說明卡；一列放不下就換行，最後一格補滿 */
  .facts dl {
    @apply flex flex-wrap gap-px border-y border-mo bg-mo/35;
  }
  .facts div {
    @apply flex-[1_1_8.5rem] bg-paper px-1 py-2.5;
  }
  .facts dd {
    @apply font-display text-[1.1875rem] leading-snug font-black;
  }
  .facts dt {
    @apply text-mo-soft;
  }
  /* 固定四支：三欄時會落單，所以平板維持兩欄 */
  .near {
    @apply lg:grid-cols-4;
  }
}
</style>
