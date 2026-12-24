<script setup>
import { ref, watch } from 'vue'

/** 搜尋框。停止打字 0.4 秒或按 Enter 就搜尋；中文選字期間不會送出。 */
const model = defineModel({ type: String, required: true })
const text = ref(model.value)
let timer
watch(model, (v) => (text.value = v))
watch(text, () => {
  clearTimeout(timer)
  timer = setTimeout(submit, 400)
})
function submit() {
  clearTimeout(timer)
  if (text.value.trim() !== model.value) model.value = text.value.trim()
}
</script>

<template>
  <form
    role="search"
    class="flex border-b-2 border-mo focus-within:bg-white has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-mo"
    @submit.prevent="submit"
  >
    <label for="bean-search" class="sr-only">搜尋豆子</label>
    <input
      id="bean-search"
      v-model="text"
      type="search"
      maxlength="50"
      placeholder="產地、豆名、味道或烘焙度"
      autocomplete="off"
      enterkeyhint="search"
      class="h-12 min-w-0 flex-1 bg-transparent px-2 outline-none placeholder:text-mo-soft"
    />
    <button
      type="submit"
      class="grid size-12 place-items-center hover:bg-mo hover:text-paper"
      aria-label="搜尋"
    >
      <svg viewBox="0 0 20 20" class="w-5 fill-none stroke-current stroke-2" aria-hidden="true">
        <circle cx="8.5" cy="8.5" r="6" />
        <path d="M13 13l5.5 5.5" />
      </svg>
    </button>
  </form>
</template>
