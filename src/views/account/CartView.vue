<script setup>
import { computed, reactive, ref, watch } from 'vue'
import BeanTitle from '@/components/account/BeanTitle.vue'
import { itemLabel as label } from '@/components/account/cartChanges'
import CartLine from '@/components/account/CartLine.vue'
import NewestBean from '@/components/account/NewestBean.vue'
import TearSheet from '@/components/account/TearSheet.vue'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useFreshCart } from '@/composables/useFreshCart'
import { api } from '@/lib/api'
import { formatDate, price } from '@/lib/format'
import { WEIGHTS } from '@/lib/labels'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { useToastStore } from '@/stores/toast'

const auth = useAuthStore()
const cart = useCartStore()
const toast = useToastStore()
const errors = reactive({}) // 品項 id → 說明
const list = ref(null)

if (cart.status !== 'loading') cart.load() // 價格和庫存可能變了

// 數量看得到；豆子不見、價格變了要說
useFreshCart(({ gone, repriced }) => {
  const news = [...gone, ...repriced].join('')
  if (news) toast.show(news)
})

// 從綠界退回來的人會以為豆子不見了
const unpaid = ref(null)
watch(
  () => cart.status === 'ready' && !cart.items.length,
  async (empty) => {
    if (!empty) return
    const { items } = await api
      .get('/orders', { query: { page: 1, pageSize: 5 } })
      .catch(() => ({ items: [] }))
    unpaid.value = items.find((o) => o.status === 'pending_payment') ?? null
  },
  { immediate: true },
)

const blocked = computed(() => cart.items.filter((i) => !i.available).length)

/** 說明留在那一列；那一列已經不在就用提示訊息。登入過期由 App 處理。 */
function explain(item, text) {
  if (!auth.isLoggedIn) return
  if (cart.items.some((i) => i.id === item.id)) errors[item.id] = text
  else toast.error(text)
}

const gone = (item) => `${label(item)}已經不在購物車裡，可能剛才下單了，或在別的分頁移除了。`

async function setQuantity(item, quantity) {
  delete errors[item.id]
  try {
    await cart.setQuantity(item.id, quantity)
  } catch (e) {
    if (e.status === 404) return explain(item, gone(item))
    const now = cart.items.find((i) => i.id === item.id)?.quantity
    if (now && e.code === 'CHANGED_ELSEWHERE')
      return explain(item, `${e.message}，現在是 ${now} 包。還要改的話，請再按一次。`)
    explain(
      item,
      now ? `${e.message.replace(/。$/, '')}。數量還是 ${now} 包。` : `${label(item)}：${e.message}`,
    )
  }
}

async function remove(item) {
  delete errors[item.id]
  try {
    await cart.remove(item.id)
    list.value?.focus()
    toast.show(`已移除 ${label(item)}。`, { action: { label: '放回去', run: () => putBack(item) } })
  } catch (e) {
    if (e.status === 404) return explain(item, gone(item))
    explain(item, `沒有移除：${e.message}`)
  }
}

async function putBack(item) {
  try {
    await cart.add(item.variantId, item.quantity)
  } catch (e) {
    if (auth.isLoggedIn) toast.error(`沒有放回去：${e.message}`)
  }
}
</script>

<template>
  <div class="page pb-20">
    <PageHeader title="購物車">
      <template #note>這是還沒寄出的訂購單。數量改了就會存好。</template>
      <RouterLink to="/beans" class="link inline-flex min-h-11 items-center">繼續找豆子</RouterLink>
    </PageHeader>

    <ErrorState
      v-if="cart.status === 'error'"
      class="px-0!"
      title="讀不到購物車"
      :message="cart.error.message"
      @retry="cart.load()"
    />
    <LoadingState v-else-if="cart.status !== 'ready'" label="正在讀取購物車" />
    <EmptyState
      v-else-if="!cart.items.length"
      class="px-0!"
      title="購物車是空的"
      message="先挑一支今天想沖的。放進來的豆子，換一台裝置登入也看得到。"
    >
      <p v-if="unpaid" class="w-full border-l-8 border-huang bg-white px-4 py-3">
        你剛才送出的豆子在訂單裡，還沒付款，保留到 {{ formatDate(unpaid.expiresAt) }}。
        <RouterLink :to="`/orders/${unpaid.id}`" class="link inline-flex min-h-11 items-center"
          >去看訂單 {{ unpaid.number }}</RouterLink
        >
      </p>
      <AppButton to="/beans">找豆子</AppButton>
      <template #plate><NewestBean /></template>
    </EmptyState>

    <TearSheet v-else stub-label="金額">
      <ul ref="list" tabindex="-1" aria-label="購物車裡的豆子" class="outline-none">
        <CartLine
          v-for="item in cart.items"
          :key="item.id"
          :item="item"
          :error="errors[item.id]"
          @quantity="setQuantity(item, $event)"
          @remove="remove(item)"
        />
      </ul>
      <template #stub>
        <h2 class="text-[1.625rem] leading-tight">一共 {{ cart.count }} 包</h2>
        <dl class="mt-4 border-y border-mo max-lg:hidden">
          <div
            v-for="item in cart.items.filter((i) => i.available)"
            :key="item.id"
            class="flex justify-between gap-4 py-1.5 leading-snug"
          >
            <dt>
              <BeanTitle :name="item.product.name" :roast="item.product.roast" />，{{
                WEIGHTS[item.weight].label
              }}
              × {{ item.quantity }}
            </dt>
            <dd class="whitespace-nowrap tabular-nums">{{ price(item.subtotal) }}</dd>
          </div>
        </dl>
        <p class="flex items-baseline justify-between gap-4 pt-3">
          總計，含運費<b class="text-[2.125rem] leading-tight tabular-nums">{{ price(cart.total) }}</b>
        </p>
        <p v-if="blocked" class="mt-3 text-zhu-deep">
          有 {{ blocked }} 項現在買不到，沒有算進總計。處理好才能往下填。
        </p>
        <AppButton v-if="cart.canCheckout" to="/checkout" block class="mt-5">填收件資料</AppButton>
        <AppButton v-else block disabled class="mt-5">{{
          cart.syncing ? '正在存數量' : '填收件資料'
        }}</AppButton>
      </template>
    </TearSheet>
  </div>
</template>
