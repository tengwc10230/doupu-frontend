<script setup>
import { computed, shallowRef, watch } from 'vue'
import BeanPlate from '@/components/bean/BeanPlate.vue'
import { api } from '@/lib/api'
import { ROASTS } from '@/lib/labels'

/** 這張訂單買到的圖版，最多三張，像剛印好攤在桌上。 */
const props = defineProps({ items: { type: Array, required: true } })
const picked = computed(() =>
  [...new Map(props.items.map((i) => [i.name + i.roast, i])).values()].slice(0, 3),
)
const beans = shallowRef([])

// 訂單沒有存處理法，向商品問；已下架或刪除的用訂單上有的資料畫
async function complete(item) {
  const [country, ...name] = item.name.split(' ')
  const known = {
    id: item.productId ?? 0,
    country,
    name: name.join(' '),
    roast: item.roast,
    flavor: item.flavor,
    process: 'washed',
  }
  if (!item.productId) return known
  try {
    const { process } = await api.get(`/products/${item.productId}`)
    return { ...known, process }
  } catch {
    return known
  }
}
watch(
  () => JSON.stringify(picked.value),
  async () => (beans.value = await Promise.all(picked.value.map(complete))),
  { immediate: true },
)
</script>

<template>
  <ul class="plates" :style="{ '--n': picked.length }">
    <li v-for="(item, i) in picked" :key="i" :style="{ '--i': i }">
      <div class="aspect-34/40 bg-paper-dim"><BeanPlate v-if="beans[i]" :bean="beans[i]" decorative /></div>
      <p class="pt-2 font-display leading-snug font-black">
        {{ item.name }}<span class="block font-text font-normal">{{ ROASTS[item.roast].label }}</span>
      </p>
    </li>
  </ul>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  .plates {
    @apply flex justify-center;
  }
  li {
    @apply bg-paper p-2.5 pb-3;
    width: min(calc(100% / (var(--n) * 0.8 + 0.2)), 21rem);
    rotate: calc((var(--i) - (var(--n) - 1) / 2) * 5deg);
    translate: 0 calc(var(--i) * 14px);
    outline: 1px solid var(--color-mo);
    /* 自成一層再旋轉，圖版的斜邊才不會有鋸齒 */
    will-change: transform;
  }
  li + li {
    margin-left: calc(100% / (var(--n) * 0.8 + 0.2) * -0.2);
  }
}
</style>
