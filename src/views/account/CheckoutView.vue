<script setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import BeanTitle from '@/components/account/BeanTitle.vue'
import InlineAlert from '@/components/account/InlineAlert.vue'
import NewestBean from '@/components/account/NewestBean.vue'
import PaymentNote from '@/components/account/PaymentNote.vue'
import RecipientForm from '@/components/account/RecipientForm.vue'
import TearSheet from '@/components/account/TearSheet.vue'
import BeanThumb from '@/components/bean/BeanThumb.vue'
import { cartChanges, itemLabel } from '@/components/account/cartChanges'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useForm } from '@/composables/useForm'
import { useFreshCart } from '@/composables/useFreshCart'
import { usePayment } from '@/composables/usePayment'
import { api } from '@/lib/api'
import { cartSeen, checkoutDraft } from '@/lib/draft'
import { tooLong } from '@/lib/tooLong'
import { price } from '@/lib/format'
import { WEIGHTS } from '@/lib/labels'
import { only } from '@/components/account/credentials'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { useToastStore } from '@/stores/toast'

const router = useRouter()
const auth = useAuthStore()
const cart = useCartStore()
const toast = useToastStore()
const { pay, left } = usePayment()
const owner = auth.user.id

if (cart.status !== 'loading') cart.load()

/** 防重複鍵：進到這一頁產生一把，失敗重送沿用，後端就只會建立一張訂單。確定上一張已成立才換新的。 */
let key = crypto.randomUUID()
const placed = shallowRef(null) // 建立好的訂單；有了就不再顯示表單
const sent = shallowRef(null) // 最近一次送出時的購物車
const unsure = ref(false) // 不知道上一次送到了沒有。後端的購物車可能已清空，要照 sent 原樣重送
const already = ref(false) // 上一張其實已經成立，不能再改
const lastRecipient = shallowRef(null)
const bag = computed(() =>
  unsure.value ? sent.value : { items: cart.items, total: cart.total, count: cart.count },
)

const cleanPhone = (phone) => phone.replace(/[\s-]/g, '')
const { values, errors, message, saving, form, submit } = useForm(
  checkoutDraft.read(auth.user.id) ?? { name: auth.user.name, phone: '', address: '' },
  {
    check: (v) =>
      only({
        name: v.name.trim() ? tooLong(v.name, 50) : '請填收件人',
        phone: /^09\d{8}$/.test(cleanPhone(v.phone)) ? '' : '請填 09 開頭的 10 碼手機號碼',
        address: v.address.trim().length >= 5 ? tooLong(v.address, 200) : '請填完整地址，至少 5 個字',
      }),
    send: async (v) => {
      if (!cart.canCheckout && !unsure.value) return
      sent.value = bag.value
      already.value = false
      const recipient = { name: v.name.trim(), phone: cleanPhone(v.phone), address: v.address.trim() }
      placed.value = await api.post(
        '/orders',
        {
          recipient,
          expectedTotal: sent.value.total,
          expectedItems: sent.value.items.map(({ variantId, quantity, price }) => ({
            variantId,
            quantity,
            price,
          })),
        },
        { headers: { 'Idempotency-Key': key } },
      )
      checkoutDraft.clear()
      cartSeen.clear() // 豆子到訂單裡去了，不用說它們不見
      cart.load()
      await goPay()
    },
    onError,
  },
)

watch(values, (v) => checkoutDraft.write(auth.user.id, v))

/** 購物車和客人剛才看到的不一樣，說清楚差在哪裡 */
const explain = ({ gone, changed, from, to }) =>
  !cart.items.length
    ? gone.join('')
    : `${[...gone, ...changed].join('')}${from === to ? '' : `總計從 ${price(from)}變成 ${price(to)}。`}確認後請再送出。`

useFreshCart(
  (changes) => (message.value = explain(changes)),
  () => saving.value || Boolean(placed.value) || unsure.value,
)

async function onError(e) {
  unsure.value = e.isNetwork || e.status >= 500
  if (unsure.value) {
    return {
      message: `${e.message}不確定訂單送到了沒有。直接再按一次就好，不會重複下單；收件資料也可以先改，會用最後送出的。`,
    }
  }
  if (e.status === 400) {
    const fields = Object.entries(e.fields).map(([name, text]) => [name.replace('recipient.', ''), text])
    return { fields: Object.fromEntries(fields) }
  }
  if (e.status !== 409) return
  const item = sent.value.items.find((i) => i.variantId === e.variantId)
  if (e.code === 'ORDER_ALREADY_PLACED') {
    already.value = true
    key = crypto.randomUUID()
    cart.load()
    return { message: '' }
  }
  await cart.load()
  if (['TOTAL_CHANGED', 'CART_CHANGED', 'CART_EMPTY'].includes(e.code))
    return { message: explain(cartChanges(sent.value.items, cart.items)) }
  if (item) return { message: `${itemLabel(item)}：${e.message}` }
}

/** 訂單已經在了，付款沒開始就到訂單頁，那裡可以再付 */
async function goPay() {
  const path = `/orders/${placed.value.id}`
  // 送出後就去逛別頁的人不拉走，告訴他訂單在哪裡付款
  const tell = () =>
    auth.user?.id === owner &&
    toast.show(`訂單 ${placed.value.number} 已建立，還沒付款。`, { action: { label: '去付款', to: path } })
  if (left.value) return tell()
  try {
    await pay(placed.value.id)
    if (left.value) return tell()
    // 從綠界按上一頁時，回到訂單而不是已經送出的結帳頁
    history.replaceState(history.state, '', path)
  } catch (e) {
    if (left.value) return tell()
    toast.error(`訂單已建立，但沒有開始付款：${e.message}`)
    await router.replace(path)
  }
}
const onShow = (e) => e.persisted && placed.value && router.replace(`/orders/${placed.value.id}`)
onMounted(() => window.addEventListener('pageshow', onShow))
onBeforeUnmount(() => window.removeEventListener('pageshow', onShow))

const offerLast = ref(false)
api
  .get('/orders', { query: { page: 1, pageSize: 1 } })
  .then(({ items }) => {
    lastRecipient.value = items[0]?.recipient
    offerLast.value = Boolean(items[0])
  })
  .catch(() => {}) // 只是少了一個捷徑
function useLast() {
  Object.assign(values, lastRecipient.value)
  offerLast.value = false
}
</script>

<template>
  <div class="page pb-20">
    <PageHeader title="結帳">
      <template #note>寫好寄到哪裡，送出後就去付款。</template>
      <RouterLink v-if="!placed" to="/cart" class="link inline-flex min-h-11 items-center"
        >回購物車</RouterLink
      >
    </PageHeader>

    <LoadingState v-if="placed" :label="`訂單 ${placed.number} 已建立，正在前往綠界付款頁`" />
    <ErrorState
      v-else-if="cart.status === 'error'"
      class="px-0!"
      title="讀不到購物車"
      :message="cart.error.message"
      @retry="cart.load()"
    />
    <LoadingState v-else-if="cart.status !== 'ready'" label="正在讀取購物車" />
    <EmptyState
      v-else-if="!bag.items.length && already"
      class="px-0!"
      title="上一張訂單先前就送出了"
      message="收件資料不會再改。請到「我的訂單」看它現在的狀況。"
    >
      <AppButton to="/orders">看我的訂單</AppButton>
      <template #plate><NewestBean /></template>
    </EmptyState>
    <EmptyState
      v-else-if="!bag.items.length && !saving"
      class="px-0!"
      title="沒有要結帳的豆子"
      :message="`${message || '購物車是空的。'}如果你剛才已經送出，訂單會在「我的訂單」裡。`"
    >
      <AppButton to="/beans">找豆子</AppButton>
      <RouterLink to="/orders" class="link">看我的訂單</RouterLink>
      <template #plate><NewestBean /></template>
    </EmptyState>

    <form v-else ref="form" novalidate @submit.prevent="submit">
      <TearSheet stub-label="訂單內容">
        <div class="max-w-[42rem] py-7">
          <div class="mb-5 flex min-h-11 flex-wrap items-center justify-between gap-x-6">
            <h2 class="text-[1.625rem] leading-tight">寄到哪裡</h2>
            <button v-if="offerLast" type="button" class="link min-h-11" @click="useLast">
              填入上次的收件資料
            </button>
          </div>
          <p class="mb-6 bg-huang px-4 py-3 leading-snug">
            這是作品展示，不會真的收款，也不會出貨。請填假的資料，不要留下真的電話和地址。
          </p>
          <RecipientForm :values="values" :errors="errors" />
        </div>
        <template #stub>
          <h2 class="text-[1.625rem] leading-tight">一共 {{ bag.count }} 包</h2>
          <ul class="mt-4 border-y border-mo">
            <li v-for="item in bag.items" :key="item.id" class="flex items-center gap-3 py-2 leading-snug">
              <BeanThumb :bean="item.product" :size="48" />
              <span class="min-w-0 flex-1" :class="{ 'text-zhu-deep': !item.available }"
                ><BeanTitle
                  :name="`${item.product.country} ${item.product.name}`"
                  :roast="item.product.roast"
                /><br />{{ WEIGHTS[item.weight].label }} × {{ item.quantity
                }}{{ item.available ? '' : '，現在買不到' }}</span
              >
              <span class="whitespace-nowrap tabular-nums">{{ price(item.subtotal) }}</span>
            </li>
          </ul>
          <p class="flex justify-between gap-4 pt-3">運費<span>免運費</span></p>
          <p class="flex items-baseline justify-between gap-4 pt-1">
            總計<b class="text-[2.125rem] leading-tight tabular-nums">{{ price(bag.total) }}</b>
          </p>
          <InlineAlert v-if="already" class="mt-4">
            上一張訂單先前就送出了，收件資料不會再改，現在的狀況請看「我的訂單」。購物車裡的還要買的話，可以再送出一張新的。
            <RouterLink to="/orders" class="link inline-flex min-h-11 items-center">看我的訂單</RouterLink>
          </InlineAlert>
          <InlineAlert v-else :message="message" class="mt-4" />
          <AppButton v-if="cart.canCheckout || unsure" type="submit" block :loading="saving" class="mt-5">{{
            saving ? '正在建立訂單' : '送出訂單，去付款'
          }}</AppButton>
          <AppButton v-else to="/cart" block class="mt-5">回購物車修改</AppButton>
          <PaymentNote class="mt-4" />
        </template>
      </TearSheet>
    </form>
  </div>
</template>
