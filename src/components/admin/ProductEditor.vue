<script setup>
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import FormSection from './FormSection.vue'
import PlateProof from './PlateProof.vue'
import InlineAlert from '@/components/account/InlineAlert.vue'
import AppButton from '@/components/ui/AppButton.vue'
import ChoiceGroup from '@/components/ui/ChoiceGroup.vue'
import FormField from '@/components/ui/FormField.vue'
import { useConfirm } from '@/composables/useConfirm'
import { useForm } from '@/composables/useForm'
import { productDraft } from '@/lib/draft'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import { api } from '@/lib/api'
import { price } from '@/lib/format'
import { FLAVORS, PROCESSES, ROASTS, WEIGHTS, beanTitle, toOptions } from '@/lib/labels'
import {
  MAX_STOCK,
  SIZES,
  blankProduct,
  checkProduct,
  fromProduct,
  splitNotes,
  stocksOf,
  toFormErrors,
  toInput,
} from './productForm'

/** 新增或編輯一支豆子。給 product 就是編輯。 */
const props = defineProps({ product: { type: Object, default: null } })

const router = useRouter()
const toast = useToastStore()
const confirm = useConfirm()
const countries = useId()

const id = props.product?.id
let stocks = props.product && stocksOf(props.product)
const auth = useAuthStore()
const owner = auth.user.id
const draft = productDraft.read(owner)
const kept = draft && draft.id === id ? draft : null
productDraft.clear()
if (kept) stocks = kept.stocks
let saved = JSON.stringify(props.product ? fromProduct(props.product) : blankProduct())

const { values, errors, message, saving, form, submit } = useForm(kept?.values ?? JSON.parse(saved), {
  check: checkProduct,
  send: async (v) => {
    const input = toInput(v, stocks)
    const [half, one] = input.variants.map((x) => x.price)
    if (
      one <= half &&
      !(await confirm({
        title: '1 磅沒有比半磅貴，價格對嗎？',
        message: `半磅 ${price(half)}，1 磅 ${price(one)}。`,
        confirmLabel: '沒錯，照存',
        cancelLabel: '回去改',
      }))
    )
      return
    const product = id
      ? await api.put(`/admin/products/${id}`, input)
      : await api.post('/admin/products', input)
    saved = JSON.stringify(values)
    productDraft.clear()
    toast.success(
      `${beanTitle(product)}，${id ? '已儲存' : product.active ? '已新增並上架' : '已新增，還沒上架'}。`,
      {
        action: product.active ? { label: '看商品頁', to: `/beans/${product.id}` } : undefined,
      },
    )
    await leave()
  },
  onError: async (e) => {
    if (e.code === 'STOCK_CHANGED') return rereadStock()
    if (e.code === 'PRODUCT_EXISTS') return { fields: { name: e.message }, message: '' }
    return { fields: toFormErrors(e.fields) }
  },
})

if (kept) message.value = '登出前改的內容還在，還沒存。確認後請再存一次。'

/** 編輯期間賣掉了：換成最新庫存請店主重填，其他改過的欄位都留著 */
async function rereadStock() {
  try {
    const fresh = stocksOf(await api.get(`/admin/products/${id}`))
    const fields = {}
    for (const w of SIZES) {
      if (fresh[w] === stocks[w]) continue
      values[`stock_${w}`] = fresh[w]
      fields[`stock_${w}`] = `剛才從 ${stocks[w]} 變成 ${fresh[w]}，請重新填你要的數量`
    }
    stocks = fresh
    return {
      fields,
      message: '還沒存：你編輯的時候庫存變了，已換成最新的數字。其他改過的地方都還在，確認後再存一次。',
    }
  } catch (e) {
    return { message: `還沒存：庫存變了，但讀不到最新的數字。${e.message}` }
  }
}

/** 從列表來的就回到原本的篩選和頁碼 */
function leave() {
  const back = history.state?.back
  return router.push(/^\/admin\/products(\?|$)/.test(back ?? '') ? back : '/admin/products')
}

const dirty = () => JSON.stringify(values) !== saved
// 登入過期、別的分頁登出或換人，都會馬上離開這一頁：先把改到一半的收好，登入回來再放回去
watch(
  () => auth.status,
  (status) => {
    if (status === 'member' || !dirty()) return
    productDraft.write(owner, { id, values, stocks })
    if (status === 'guest' && !auth.expired)
      toast.show('已登出。改到一半的內容先收著，30 分鐘內在這個分頁登入，再打開同一頁就會回來。')
  },
  { flush: 'sync' },
)
onBeforeRouteLeave(
  () =>
    !auth.isLoggedIn ||
    !dirty() ||
    confirm({
      title: '還沒存，要離開嗎？',
      message: '離開後，這一頁改過的內容會不見。',
      confirmLabel: '不存，離開',
      cancelLabel: '留在這裡',
      danger: true,
    }),
)
const onUnload = (e) => dirty() && e.preventDefault()
window.addEventListener('beforeunload', onUnload)
onBeforeUnmount(() => window.removeEventListener('beforeunload', onUnload))

const known =
  '衣索比亞 肯亞 盧安達 蒲隆地 坦尚尼亞 葉門 瓜地馬拉 哥斯大黎加 薩爾瓦多 宏都拉斯 尼加拉瓜 巴拿馬 墨西哥 牙買加 哥倫比亞 巴西 秘魯 印尼 印度 越南 台灣'.split(
    ' ',
  )
const listing = computed({
  get: () => (values.active ? 'on' : 'off'),
  set: (v) => (values.active = v === 'on'),
})
const parsed = computed(() => splitNotes(values.notes))
const failed = computed(() => Object.keys(errors.value).length)
const submitLabel = computed(() =>
  saving.value ? '儲存中' : id ? '儲存' : values.active ? '新增並上架' : '新增，先不上架',
)
</script>

<template>
  <div class="layout">
    <PlateProof :values="values" :id="id" />

    <form ref="form" novalidate class="min-w-0" @submit.prevent="submit">
      <InlineAlert :message="message" class="mt-6 empty:hidden" />
      <FormSection title="品名" note="國家＋豆名｜烘焙度">
        <div class="grid gap-5 sm:grid-cols-2">
          <FormField v-model="values.country" label="產地" :list="countries" :error="errors.country" />
          <FormField v-model="values.name" label="豆名" :error="errors.name" />
        </div>
        <datalist :id="countries"><option v-for="c in known" :key="c" :value="c" /></datalist>
      </FormSection>

      <FormSection title="口味" note="客人用這三項挑豆子">
        <div
          v-for="[key, legend, map] in [
            ['roast', '烘焙度', ROASTS],
            ['flavor', '風味', FLAVORS],
            ['process', '處理法', PROCESSES],
          ]"
          :key="key"
        >
          <ChoiceGroup
            v-model="values[key]"
            :legend="legend"
            :options="toOptions(map)"
            :error="errors[key]"
          />
          <p class="mt-1 text-[0.9em] text-mo-soft">{{ map[values[key]].say }}</p>
        </div>
      </FormSection>

      <FormSection title="文字">
        <FormField
          v-model="values.notes"
          label="風味描述"
          placeholder="茉莉、檸檬皮、白桃"
          :hint="
            parsed.length
              ? `目前 ${parsed.length} 個（${parsed.join('｜')}），最多 5 個，用頓號隔開`
              : '用頓號隔開，1 到 5 個，一個最多 12 個字'
          "
          :error="errors.notes"
        />
        <FormField
          v-model="values.description"
          label="介紹"
          as="textarea"
          rows="6"
          :hint="`${values.description.length}／1000 字`"
          :error="errors.description"
        />
      </FormSection>

      <FormSection title="規格" note="兩種重量各賣各的">
        <div v-for="w in SIZES" :key="w" class="grid grid-cols-2 gap-4">
          <FormField
            v-model="values[`price_${w}`]"
            :label="`${WEIGHTS[w].label}價格`"
            type="number"
            inputmode="numeric"
            min="1"
            max="100000"
            :error="errors[`price_${w}`]"
          />
          <FormField
            v-model="values[`stock_${w}`]"
            :label="`${WEIGHTS[w].label}庫存`"
            type="number"
            inputmode="numeric"
            min="0"
            :max="MAX_STOCK"
            :error="errors[`stock_${w}`]"
          />
        </div>
      </FormSection>

      <FormSection title="上架">
        <ChoiceGroup
          v-model="listing"
          legend="要不要讓客人看到"
          hide-legend
          :options="[
            { value: 'on', label: '上架', note: '存好就開賣' },
            { value: 'off', label: '先不上架', note: '只有後台看得到' },
          ]"
        />
      </FormSection>

      <div class="flex flex-wrap items-center gap-4 pt-7">
        <AppButton type="submit" :loading="saving" class="max-sm:w-full">{{ submitLabel }}</AppButton>
        <button type="button" class="link min-h-12" :disabled="saving" @click="leave">回商品列表</button>
        <p v-if="failed" class="w-full text-zhu-deep">還有 {{ failed }} 格要改，已在上面標出來。</p>
      </div>
    </form>
  </div>
</template>

<style scoped>
@layer components {
  /* 手機上校樣黏在上方，跳到欄位時不要被它蓋住 */
  form :deep(:is(input, textarea, label)) {
    scroll-margin-top: 130px;
  }
  @media (width >= 64rem) {
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(20rem, 27rem);
      gap: 0 clamp(32px, 5vw, 80px);
    }
    .layout > :first-child {
      order: 1;
      align-self: start;
      margin-top: 24px;
    }
  }
}
</style>
