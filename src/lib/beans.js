import { ROASTS } from './labels'

/* 挑豆規則。都是純函式，資料由呼叫的人給。 */

const STEPS = Object.keys(ROASTS)
export const inStock = (bean) => bean.variants.some((v) => v.stock > 0)
export const variantOf = (bean, weight) => bean.variants.find((v) => v.weight === weight)

const roastGap = (a, b) => Math.abs(STEPS.indexOf(a) - STEPS.indexOf(b))

/** 查無結果時的鄰近選項：有貨、風味優先對上，再來烘焙度最近。都沒貨就回 null。 */
export function nearest(beans, { roast = [], flavor = [] }) {
  const distance = (b) =>
    (flavor.length && !flavor.includes(b.flavor) ? 1.5 : 0) +
    (roast.length ? Math.min(...roast.map((r) => roastGap(r, b.roast))) : 0)
  return beans.filter(inStock).sort((a, b) => distance(a) - distance(b))[0] ?? null
}

/** 同一支生豆的其他烘焙度，由淺到深 */
export const otherRoasts = (beans, bean) =>
  beans
    .filter((b) => b.id !== bean.id && b.country === bean.country && b.name === bean.name)
    .sort((a, b) => STEPS.indexOf(a.roast) - STEPS.indexOf(b.roast))

/** 口味相近、有貨的豆子：同風味優先，再看烘焙度和處理法 */
export function similar(beans, bean, count = 4) {
  const distance = (b) =>
    (b.flavor === bean.flavor ? 0 : 3) +
    roastGap(b.roast, bean.roast) +
    (b.process === bean.process ? 0 : 0.5)
  return beans
    .filter((b) => b.id !== bean.id && inStock(b) && !(b.country === bean.country && b.name === bean.name))
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, count)
}
