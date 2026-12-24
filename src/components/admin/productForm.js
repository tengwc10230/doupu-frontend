/* 商品表單的資料轉換：畫面上一格一個值，後端要的是巢狀的商品 */
import { tooLong } from '@/lib/tooLong'
import { ROASTS, WEIGHTS } from '@/lib/labels'

export const MAX_STOCK = 1_000_000 // 和 API 合約一致
export const SIZES = Object.keys(WEIGHTS)

export const blankProduct = () => ({
  country: '',
  name: '',
  roast: 'light',
  flavor: 'floral_fruity',
  process: 'washed',
  notes: '',
  description: '',
  active: true,
  ...Object.fromEntries(SIZES.flatMap((w) => [`price_${w}`, `stock_${w}`]).map((key) => [key, ''])),
})

export const fromProduct = (p) => ({
  country: p.country,
  name: p.name,
  roast: p.roast,
  flavor: p.flavor,
  process: p.process,
  notes: p.notes.join('、'),
  description: p.description,
  active: p.active,
  ...Object.fromEntries(
    p.variants.flatMap((v) => [
      [`price_${v.weight}`, v.price],
      [`stock_${v.weight}`, v.stock],
    ]),
  ),
})

/** 重量 → 讀到的庫存；送出時帶著，後端才知道中間有沒有賣掉 */
export const stocksOf = (p) => Object.fromEntries(p.variants.map((v) => [v.weight, v.stock]))

export const splitNotes = (text) =>
  text
    .split(/[、,，;；\n]/)
    .map((s) => s.trim())
    .filter(Boolean)

function checkNumber(value, min, max) {
  if (value === '' || value === null) return '必填'
  const n = Number(value)
  if (!Number.isInteger(n)) return '請填整數'
  return n < min ? `不能小於 ${min}` : n > max ? `不能大於 ${max}` : ''
}

export function checkProduct(v) {
  const notes = splitNotes(v.notes)
  const errors = {
    country: v.country.trim() ? tooLong(v.country, 30) : '必填',
    name: v.name.trim() ? tooLong(v.name, 50) : '必填',
    notes: !notes.length
      ? '至少寫一個'
      : notes.length > 5
        ? `最多 5 個，現在有 ${notes.length} 個`
        : notes.some((n) => n.length > 12)
          ? `「${notes.find((n) => n.length > 12).slice(0, 12)}…」太長，一個最多 12 個字`
          : '',
    description: v.description.trim() ? tooLong(v.description, 1000) : '必填',
  }
  for (const w of SIZES) {
    errors[`price_${w}`] = checkNumber(v[`price_${w}`], 1, 100000)
    errors[`stock_${w}`] = checkNumber(v[`stock_${w}`], 0, MAX_STOCK)
  }
  return Object.fromEntries(Object.entries(errors).filter(([, text]) => text))
}

/** stocks 是編輯時讀到的庫存；新增時不用給 */
export const toInput = (v, stocks) => ({
  country: v.country.trim(),
  name: v.name.trim(),
  roast: v.roast,
  flavor: v.flavor,
  process: v.process,
  notes: splitNotes(v.notes),
  description: v.description.trim(),
  active: v.active,
  variants: SIZES.map((weight) => ({
    weight,
    price: Number(v[`price_${weight}`]),
    stock: Number(v[`stock_${weight}`]),
    ...(stocks && { previousStock: stocks[weight] }),
  })),
})

/** 後端的欄位名稱（notes.1、variants.0.price）→ 畫面上的格子 */
export const toFormErrors = (fields) =>
  Object.fromEntries(
    Object.entries(fields).map(([key, text]) => {
      const [name, index, part] = key.split('.')
      return [name === 'variants' && part ? `${part}_${SIZES[index]}` : name, text]
    }),
  )

/** 還沒填完也能顯示的品名 */
export const draftName = (v) => `${v.country.trim() || '產地'} ${v.name.trim() || '豆名'}`
