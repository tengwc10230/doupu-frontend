import { ROASTS } from './labels'

/* 挑豆規則。都是純函式，資料由呼叫的人給。 */

const STEPS = Object.keys(ROASTS)
export const inStock = (bean) => bean.variants.some((v) => v.stock > 0)
export const variantOf = (bean, weight) => bean.variants.find((v) => v.weight === weight)

/** 買 1 磅比兩包半磅省多少；其中一種沒貨，或沒有比較便宜，就是 0 */
export function saving(bean) {
  const [half, one] = ['half_pound', 'one_pound'].map((w) => variantOf(bean, w))
  return half?.stock && one?.stock ? Math.max(0, half.price * 2 - one.price) : 0
}

/** 首頁預覽一開始放哪一支：有貨，而且不在旁邊的最新上架裡 */
export const firstPick = (beans, newest) =>
  beans.find((b) => inStock(b) && !newest.includes(b)) ?? beans.find(inStock) ?? beans[0] ?? null

/** 「抽」：隨機一支有貨的，名字不和上一次一樣，也不能長到排不進首頁大圖 */
export function pickNext(beans, last, random = Math.random) {
  const fits = (b) => b.name.replace(/\s/g, '').length <= 10 && b.name.trim().split(/\s+/).length <= 3
  const pool = beans.filter((b) => inStock(b) && fits(b) && b.name !== last?.name)
  return pool[Math.floor(random() * pool.length)] ?? null
}

/** 抽豆機的一條轉輪，由上到下：第 1 格是要停的，其餘隨機，相鄰不重複 */
export function reel(values, final, length, random = Math.random) {
  const cells = [final]
  const next = () => {
    const others = values.filter((v) => v !== cells.at(-1))
    return others[Math.floor(random() * others.length)] ?? final
  }
  const above = next()
  while (cells.length < length - 1) cells.push(next())
  return [above, ...cells]
}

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
