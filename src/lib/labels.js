/* 後端用英文代碼，畫面用中文。順序就是畫面上的順序。 */

export const ROASTS = {
  light: { label: '淺焙', say: '亮、酸、香，適合手沖喝原味' },
  medium: { label: '中焙', say: '酸甜平衡，手沖、美式都順' },
  dark: { label: '深焙', say: '厚、苦、回甘，適合加奶' },
}
export const FLAVORS = {
  floral_fruity: { label: '花果香', say: '像花、莓果或柑橘' },
  caramel_sweet: { label: '焦糖甜感', say: '像紅糖、蜂蜜或太妃糖' },
  nutty_cocoa: { label: '堅果可可', say: '像花生、榛果或黑巧克力' },
}
export const PROCESSES = {
  washed: { label: '水洗', say: '先洗掉果肉再曬，味道乾淨' },
  natural: { label: '日曬', say: '帶著整顆果實曬乾，果味濃' },
  honey: { label: '蜜處理', say: '留一層果膠去曬，甜感厚' },
}
export const WEIGHTS = {
  half_pound: { label: '半磅', grams: '227 公克' },
  one_pound: { label: '1 磅', grams: '454 公克' },
}
export const ORDER_STATUS = {
  pending_payment: { label: '待付款', tone: 'accent' },
  paid: { label: '已付款', tone: 'solid' },
  shipped: { label: '已出貨', tone: 'solid' },
  completed: { label: '已完成', tone: 'plain' },
  cancelled: { label: '已取消', tone: 'muted' },
}
export const PAYMENT_STATUS = {
  unpaid: { label: '尚未付款', tone: 'plain' },
  pending: { label: '還沒收到', tone: 'accent' },
  failed: { label: '付款失敗', tone: 'accent' },
  paid: { label: '已付款', tone: 'solid' },
}

/** { light: {label} } → [{ value: 'light', label, say }]，給選項元件用 */
export const toOptions = (map) => Object.entries(map).map(([value, o]) => ({ value, ...o }))

/** 國家＋豆名｜烘焙度 */
export const beanTitle = (b) => `${b.country} ${b.name}｜${ROASTS[b.roast].label}`
