<script setup>
import BeanNotes from '@/components/bean/BeanNotes.vue'
import BeanPlate from '@/components/bean/BeanPlate.vue'
import BeanText from '@/components/bean/BeanText.vue'
import BuyButtons from '@/components/bean/BuyButtons.vue'
import { FLAVORS, PROCESSES, beanTitle } from '@/lib/labels'

/** 選中的那一支：換豆子時圖版重印 */
defineProps({ bean: { type: Object, required: true }, ratio: { type: String, default: '34 / 36' } })
defineEmits(['added'])
</script>

<template>
  <article class="bg-paper p-3.5 pb-5">
    <BeanPlate :bean="bean" :ratio="ratio" print />
    <div class="px-1.5 pt-3.5">
      <h3 class="bean-name text-[clamp(1.375rem,1.9vw,1.6875rem)] leading-snug">
        <BeanText :text="beanTitle(bean)" />
      </h3>
      <p class="mb-3">
        喝起來有<BeanNotes :notes="bean.notes" end="。" />{{ FLAVORS[bean.flavor].label }}，{{
          PROCESSES[bean.process].label
        }}。
        <RouterLink :to="`/beans/${bean.id}`" class="link whitespace-nowrap">看介紹</RouterLink>
      </p>
      <BuyButtons :bean="bean" @added="$emit('added')" />
    </div>
  </article>
</template>
