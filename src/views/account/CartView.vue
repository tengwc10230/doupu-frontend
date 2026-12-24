<script setup>
import { computed, reactive, ref, watch } from 'vue'
import BeanTitle from '@/components/account/BeanTitle.vue'
import { cartChanges, itemLabel as label } from '@/components/account/cartChanges'
import CartLine from '@/components/account/CartLine.vue'
import NewestBean from '@/components/account/NewestBean.vue'
import TearSheet from '@/components/account/TearSheet.vue'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ErrorState from '@/components/ui/ErrorState.vue'
import LoadingState from '@/components/ui/LoadingState.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { api } from '@/lib/api'
import { cartSeen } from '@/lib/draft'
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

// 不管是按加減、重新整理還是切回分頁才發現的，豆子不見或價格變了都要說；數量自己看得到
const owner = auth.user?.id ?? null // 訪客是 null
const sameOwner = () => (auth.user?.id ?? null) === owner
const removing = new Set() // 自己按移除的不用說
let seen = cartSeen.read(owner)
watch(
  () => cart.status === 'ready' && cart.items,
  (items) => {
    if (!items || !sameOwner()) return
    if (seen) {
      const { gone, repriced } = cartChanges(
        seen.filter((i) => !removing.has(i.variantId)),
        items,
      )
      const why = !gone.length
        ? ''
        : owner
          ? '可能是店家刪除了、在別處移除了，或剛才已經下單。'
          : '可能是在別的分頁移除了。'
      const news = [...gone, why, ...repriced].join('')
      if (news) toast.show(news, { duration: 10_000 })
    }
    seen = items
    cartSeen.write(owner, items)
  },
  { immediate: true, flush: 'sync' },
)

// 從綠界退回來的人會以為豆子不見了
const unpaid = ref(null)
watch(
  () => cart.status === 'ready' && !cart.items.length,
  async (empty) => {
    if (!empty || !owner) return
    const { items } = await api
      .get('/orders', { query: { page: 1, pageSize: 5 } })
      .catch(() => ({ items: [] }))
    unpaid.value = items.find((o) => o.status === 'pending_payment') ?? null
  },
  { immediate: true },
)

const next = owner
  ? { label: '填收件資料', to: '/checkout' }
  : { label: '登入後結帳', to: { name: 'login', query: { redirect: '/checkout' } } }
const blocked = computed(() => cart.items.filter((i) => !i.available).length)

/** 說明留在那一列；那一列已經不在就用提示訊息。登入過期由 App 處理。 */
function explain(item, text) {
  if (!sameOwner()) return
  if (cart.items.some((i) => i.id === item.id)) errors[item.id] = text
  else toast.error(text)
}

/** 那一項已經不在了，上面已經說過 */
const vanished = (e, item) => e.status === 404 && !cart.items.some((i) => i.id === item.id)

async function setQuantity(item, quantity) {
  delete errors[item.id]
  try {
    await cart.setQuantity(item.id, quantity)
  } catch (e) {
    if (vanished(e, item)) return
    const now = cart.items.find((i) => i.id === item.id)?.quantity
    if (e.unsure) return explain(item, `${e.message}不確定數量改了沒有，連線恢復後請重新整理看看。`)
    if (now && e.code === 'CHANGED_ELSEWHERE')
      return explain(item, `${e.message}，現在是 ${now} 包。還要改的話，請再按一次。`)
    explain(
      item,
      now ? `${e.message.replace(/。$/, '')}。數量還是 ${now} 包。` : `${label(item)}：${e.message}`,
    )
  }
}

// 移除後下一樣會補到同一個位置，連點的第二下不能算數
let last = { at: -Infinity }
async function remove(item, { clientX: x, clientY: y }) {
  const again = performance.now() - last.at < 600 && Math.hypot(x - last.x, y - last.y) < 24
  if (again) return
  delete errors[item.id]
  removing.add(item.variantId)
  try {
    await cart.remove(item.id)
    last = { at: performance.now(), x, y }
    list.value?.focus()
    toast.show(`已移除 ${label(item)}。`, { action: { label: '放回去', run: () => putBack(item) } })
  } catch (e) {
    if (vanished(e, item)) return
    explain(item, `${e.unsure ? '不確定移除了沒有' : '沒有移除'}：${e.message}`)
  } finally {
    removing.delete(item.variantId)
  }
}

async function putBack(item) {
  try {
    await cart.add(item.variantId, item.quantity, item.product.id)
  } catch (e) {
    if (sameOwner()) toast.error(`${e.unsure ? '不確定放回去了沒有' : '沒有放回去'}：${e.message}`)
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
      :message="
        owner
          ? '先挑一支今天想沖的。加入的豆子，換一台裝置登入也看得到。'
          : '先挑一支今天想沖的，不用登入也能加入。以前用帳號加入的豆子，登入後就看得到。'
      "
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
          @remove="remove(item, $event)"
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
            <dt class="min-w-0 [overflow-wrap:anywhere]">
              <BeanTitle :name="item.product.name" :roast="item.product.roast" />，{{
                WEIGHTS[item.weight].label
              }}
              × {{ item.quantity }}
            </dt>
            <dd class="whitespace-nowrap tabular-nums">{{ price(item.subtotal) }}</dd>
          </div>
        </dl>
        <p class="flex justify-between gap-4 pt-3">運費<span>免運費</span></p>
        <p class="flex items-baseline justify-between gap-4 pt-1">
          總計<b class="text-[2.125rem] leading-tight tabular-nums">{{ price(cart.total) }}</b>
        </p>
        <p v-if="blocked" class="mt-3 text-zhu-deep">
          有 {{ blocked }} 項現在買不到，沒有算進總計。處理好才能往下填。
        </p>
        <AppButton v-if="cart.canCheckout" :to="next.to" block class="mt-5">{{ next.label }}</AppButton>
        <AppButton v-else block disabled class="mt-5">{{
          cart.syncing ? '正在存數量' : next.label
        }}</AppButton>
        <p class="mt-3">
          <template v-if="!owner">登入或註冊後，購物車會留著。</template>這是作品展示，不會真的收款或出貨。
        </p>
      </template>
    </TearSheet>
  </div>
</template>
