import { onBeforeUnmount, onMounted } from 'vue'
import { CART_CHANGED, useCartStore } from '@/stores/cart'
import { cartChanges } from '@/components/account/cartChanges'

/**
 * 切回這個分頁，或別的分頁剛改完時，重讀購物車。只靠切回不夠：那時別的分頁可能還在存。
 * onChange({ gone, changed })：內容和剛才看到的不一樣時說明；skip() 回傳 true 就先不讀。
 */
export function useFreshCart(onChange, skip = () => false) {
  const cart = useCartStore()

  async function refresh() {
    if (document.visibilityState === 'hidden' || skip()) return
    const before = cart.status === 'ready' && cart.items
    await cart.refresh()
    if (!before || skip() || cart.status !== 'ready') return
    const changes = cartChanges(before, cart.items)
    if (changes.gone.length || changes.changed.length) onChange(changes)
  }

  const onStorage = (e) => e.key === CART_CHANGED && refresh()
  onMounted(() => {
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('focus', refresh)
    document.removeEventListener('visibilitychange', refresh)
  })
}
