const number = new Intl.NumberFormat('zh-TW')
const dateTime = new Intl.DateTimeFormat('zh-TW', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export const price = (n) => `${number.format(n)} 元`
export const formatDate = (iso) => (iso ? dateTime.format(new Date(iso)) : '—')

/** 地址裡的「1 號」「3 樓」數字和單位不拆成兩行 */
export const address = (text) => text.replace(/(\d) +(?=[段巷弄號樓])/g, '$1\u00a0')

const DIGITS = '零一二三四五六七八九'
/** 0–99 用中文數字，再大就用阿拉伯數字 */
export function hanNumber(n) {
  if (!Number.isInteger(n) || n < 0 || n > 99) return String(n)
  if (n < 10) return DIGITS[n]
  const [ten, one] = [Math.floor(n / 10), n % 10]
  return `${ten > 1 ? DIGITS[ten] : ''}十${one ? DIGITS[one] : ''}`
}
