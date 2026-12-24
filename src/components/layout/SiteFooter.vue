<script setup>
import { useAuthStore } from '@/stores/auth'
import BeanNotes from '@/components/bean/BeanNotes.vue'
const auth = useAuthStore()
</script>

<template>
  <footer class="on-ink bg-mo text-paper">
    <div
      class="page grid grid-cols-[auto_1fr] gap-x-5 gap-y-8 pt-12 pb-10 md:grid-cols-[auto_1fr_auto] md:gap-x-[8vw] md:pt-[6vw]"
    >
      <p
        class="font-display text-[4.75rem] leading-none font-black [writing-mode:vertical-rl] md:text-[clamp(5.25rem,11vw,10.5rem)]"
        aria-hidden="true"
      >
        豆譜
      </p>
      <dl class="grid grid-cols-[auto_1fr] content-start gap-x-4 gap-y-1 md:gap-x-6">
        <dt>書名</dt>
        <dd>豆譜，咖啡豆圖鑑</dd>
        <dt>圖版</dt>
        <!-- 窄手機上只在詞與詞之間換行 -->
        <dd>
          <span
            v-for="part in ['一豆一版，', '由產地、', '烘焙度、', '處理法和', '風味畫成']"
            :key="part"
            class="inline-block"
            >{{ part }}</span
          >
        </dd>
        <dt>套色</dt>
        <dd><BeanNotes :notes="['藤黃', '朱砂', '花青', '松煙']" /></dd>
        <dt>啟事</dt>
        <dd>這是作品展示，不會真的收款或出貨。</dd>
      </dl>
      <nav aria-label="頁尾選單" class="max-md:col-span-2">
        <ul class="flex flex-wrap gap-x-6 md:flex-col">
          <li><RouterLink to="/beans">全部豆子</RouterLink></li>
          <li><RouterLink to="/#new">最新上架</RouterLink></li>
          <li><RouterLink to="/#legend">怎麼看圖</RouterLink></li>
          <li><RouterLink to="/cart">購物車</RouterLink></li>
          <li><RouterLink to="/orders">我的訂單</RouterLink></li>
          <li v-if="!auth.isLoggedIn"><RouterLink to="/register">註冊</RouterLink></li>
        </ul>
      </nav>
    </div>
  </footer>
</template>

<style scoped>
@reference '@/assets/main.css';

@layer components {
  dt {
    @apply whitespace-nowrap text-huang;
  }
  a {
    @apply inline-flex min-h-11 items-center underline-offset-[5px] hover:text-huang hover:underline;
  }
}
</style>
