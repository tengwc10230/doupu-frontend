<script setup>
import { useCartStore } from '@/stores/cart'
import ExLibris from './ExLibris.vue'

/** 登入和註冊共用的版面：書封內頁，一邊是藏書票，一邊是要填的字。 */
defineProps({
  title: { type: String, required: true },
  owner: { type: String, default: '' },
  strip: Boolean, // 手機上也顯示藏書票
})
const packs = useCartStore().count // 登入那一刻會換成會員的購物車，這裡記住進來時的
</script>

<template>
  <div class="page pt-8 pb-20 md:pt-12">
    <div class="grid gap-x-[7vw] gap-y-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div class="md:order-last md:max-w-[34rem]">
        <header class="border-b-4 border-mo pb-4">
          <h1 class="text-[clamp(2.125rem,4.4vw,3.75rem)] leading-tight">{{ title }}</h1>
          <p class="mt-1"><slot name="note" /></p>
        </header>
        <p v-if="packs" class="mt-6 border-l-8 border-huang bg-white px-4 py-3">
          購物車裡的 {{ packs }} 包，{{ title }}後會一起帶過去。
        </p>
        <ExLibris v-if="strip" :name="owner" class="mt-6 md:hidden" />
        <div class="mt-7"><slot /></div>
      </div>
      <ExLibris :name="owner" class="max-w-[30rem] self-start max-md:hidden" />
    </div>
  </div>
</template>
