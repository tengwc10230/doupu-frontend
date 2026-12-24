import { price } from '@/lib/format'
import { WEIGHTS, beanTitle } from '@/lib/labels'

export const itemLabel = (item) => `${beanTitle(item.product)}，${WEIGHTS[item.weight].label}`

/** 買不到的不算進總計，和購物車一致 */
const sum = (items) => items.reduce((n, i) => n + (i.available ? i.subtotal : 0), 0)

/** 比對客人看過的購物車和現在的，一件事一句話。before、after 是購物車品項的陣列。 */
export function cartChanges(before, after) {
  const find = (items, { variantId }) => items.find((i) => i.variantId === variantId)
  const gone = before.filter((i) => !find(after, i)).map((i) => `「${itemLabel(i)}」已經不在購物車裡了。`)
  const repriced = after.flatMap((now) => {
    const was = find(before, now)
    // 訪客的豆子下架後就讀不到價格，那不是變價
    return was && was.price !== now.price && was.price !== null && now.price !== null
      ? `「${itemLabel(now)}」的價格從 ${price(was.price)}變成 ${price(now.price)}。`
      : []
  })
  const counted = after.flatMap((now) => {
    const was = find(before, now)
    if (!was) return `多了「${itemLabel(now)}」${now.quantity} 包。`
    return was.quantity === now.quantity
      ? []
      : `「${itemLabel(now)}」從 ${was.quantity} 包變成 ${now.quantity} 包。`
  })
  return { gone, repriced, changed: [...counted, ...repriced], from: sum(before), to: sum(after) }
}
