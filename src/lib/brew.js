/* 沖煮建議：從商品介紹裡找出店主寫過的數字和器具，整理成一張小表。
   沒寫的就不列，也不用通則去補；店主改了介紹，表就跟著變。 */

const TOOLS = /冰手沖|手沖|法式濾壓|美式咖啡機|義式機|摩卡壺|愛樂壓|虹吸壺|瓷濾杯|冰滴|冷萃|拿鐵/g
const COUNT = '[一二兩三四五六七八九十\\d]+'
const find = (text, re) => text.match(re)

const FINDERS = [
  ['沖法', (t) => [...new Set(t.replace(/[^。]*(不適合|不要用|別用)[^。]*/g, '').match(TOOLS))].join('、')],
  // 水溫只認 80 到 99，介紹裡別的「度」不算
  ['水溫', (t) => find(t, /[89]\d(?: ?到 ?[89]\d)? ?度/)?.[0]],
  [
    '粉水比',
    (t) => {
      const ratio = find(t, /1[:：](\d+)/)
      const grams = find(t, /(\d+) ?克粉[^。\d]{0,3}(\d+) ?克(冷水|水)/)
      return ratio ? `1:${ratio[1]}` : grams && `${grams[1]} 克粉、${grams[2]} 克${grams[3]}`
    },
  ],
  ['時間', (t) => find(t, new RegExp(`${COUNT} ?(?:分鐘|小時)(?:左右)?`))?.[0]],
  ['養豆', (t) => find(t, new RegExp(`養到(第${COUNT}天)`))?.[1]],
  ['賞味', (t) => find(t, new RegExp(`開封後${COUNT}(?:週|天)內`))?.[0]],
]

/** 商品介紹 → [{ label, value }] */
export const brewTips = (description) =>
  FINDERS.map(([label, look]) => ({ label, value: look(description ?? '') })).filter((t) => t.value)
