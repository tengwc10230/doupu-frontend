import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { motifOf, pickMotifs } from '@/press/flavors'
import { MOTIFS, drawMotif } from '@/press/motifs'
import { planPlate } from '@/press/plates'
import { render } from '@/press/render'
import { plateFields } from '@/press/studio'

/* 使用者的回饋：豆子並排長得太像。每支豆子的前景要畫出它喝起來的味道。 */

// 2026-12-24 正式資料裡的 29 支豆子
const LIVE = `1 茉莉 檸檬 紅茶|2 草莓 藍莓 蜂蜜|3 水蜜桃 柑橘花 蜂蜜|4 黑醋栗 小番茄 葡萄柚|5 佛手柑 茉莉 白桃
6 蔗糖 杏桃 柑橘|7 紅蘋果 橙花 紅糖|8 桂花 蜜柚 烏龍茶|9 荔枝 玫瑰 紅石榴|10 太妃糖 黃李 奶油|11 焦糖 柑橘 紅茶
12 焦糖 紅蘋果 牛奶巧克力|13 黑糖 橘子 蜂蜜|14 可可 榛果 柑橘|15 太妃糖 青蘋果 杏仁|16 焦糖布丁 葡萄乾 肉桂
17 花生 牛奶巧克力 蔗糖|18 杏仁 可可 柳橙|19 腰果 荳蔻 可可|20 紅酒 無花果 黑巧克力|21 黑巧克力 雪松 胡桃
22 可可 烤麵包 黑糖|23 黑巧克力 烤花生 焦糖|24 焦糖 烤杏仁 可可|25 煙燻 黑可可 核桃|26 黑糖 龍眼乾 焦糖
27 楓糖 烤堅果 可可|28 太妃糖 黑櫻桃 可可|29 藍莓 黑巧克力 紅酒`
  .split(/[|\n]/)
  .map((line) => line.split(' '))
  .map(([id, ...notes]) => ({ id: +id, notes }))

const kind = (word) => motifOf(word)?.kind

describe('風味詞對到圖案', () => {
  it('正式資料裡每一個詞都有圖案，而且真的畫得出來', () => {
    const words = [...new Set(LIVE.flatMap((b) => b.notes))]
    expect(words.filter((w) => !MOTIFS[kind(w)])).toEqual([])
  })

  it('中心詞在後面：看最後說的是什麼', () => {
    expect(kind('花生')).toBe('peanut')
    expect(kind('蜜柚')).toBe('citrus')
    expect(kind('柑橘花')).toBe('blossom')
    expect(kind('焦糖布丁')).toBe('pudding')
    expect(kind('葡萄乾')).toBe('raisin')
    expect(kind('葡萄柚')).toBe('citrus')
    expect(kind('蜜香紅茶')).toBe('tea')
    expect(kind('杏仁巧克力')).toBe('chocolate')
    expect(kind('桂花')).toBe('osmanthus')
    expect(kind('肉桂')).toBe('cinnamon')
  })

  it('同義詞、簡體、英文、多餘的字尾都認得', () => {
    expect(motifOf('士多啤梨')).toEqual(motifOf('草莓'))
    expect(motifOf('草莓果醬')).toEqual(motifOf('草莓'))
    expect(motifOf('蓝莓')).toEqual(motifOf('藍莓'))
    expect(motifOf(' Blueberry ')).toEqual(motifOf('藍莓'))
    expect(motifOf('茉莉花香')).toEqual(motifOf('茉莉'))
    expect(kind('Peanut Butter')).toBe('peanut')
  })

  it('沒聽過的品種退到同類，完全不認得就沒有', () => {
    expect(MOTIFS[kind('月光花')]).toBeTruthy()
    expect(MOTIFS[kind('蔓越莓')]).toBeTruthy()
    for (const word of ['乾淨', '明亮', '???', '', '🫠', 'constructor', '__proto__'])
      expect(motifOf(word)).toBe(null)
  })
})

describe('挑主角', () => {
  const kinds = (...notes) => pickMotifs(notes).map((m) => m.kind)
  it('前兩個認得的詞，不重複', () => {
    expect(kinds('草莓', '藍莓', '蜂蜜')).toEqual(['strawberry', 'blueberry'])
    expect(kinds('乾淨', '草莓', '蜂蜜')).toEqual(['strawberry', 'honey'])
    expect(kinds('草莓', '草莓果醬', '蜂蜜')).toEqual(['strawberry', 'honey'])
    expect(kinds('乾淨')).toEqual([])
    expect(pickMotifs(undefined)).toEqual([])
    expect(pickMotifs(['乾淨', '烤花生'])[0].note).toBe('烤花生') // 報讀用原本的詞
  })
  it('焦糖、可可這類大家都有的底味讓位給有特色的那一個', () => {
    expect(kinds('焦糖', '紅蘋果', '牛奶巧克力')).toEqual(['apple', 'caramel'])
    expect(kinds('可可', '榛果')).toEqual(['hazelnut', 'cocoa'])
    expect(kinds('焦糖', '可可')).toEqual(['caramel', 'cocoa'])
  })
  it('正式資料裡任兩支的主角、配角、擺法不會全都一樣，主角重複不超過三支', () => {
    const look = ({ kind, tint }) => `${kind} ${tint}`
    const looks = LIVE.map((b) => {
      const { pose, flip } = planPlate(b)
      return JSON.stringify([pickMotifs(b.notes).map(look), pose, flip])
    })
    expect(new Set(looks).size).toBe(LIVE.length)
    const heroes = LIVE.map((b) => look(pickMotifs(b.notes)[0]))
    const count = heroes.map((h) => heroes.filter((x) => x === h).length)
    expect(Math.max(...count)).toBeLessThanOrEqual(3)
  })
})

describe('畫出來', () => {
  let bad, ops
  const spy = (extra = {}) =>
    new Proxy(extra, {
      get: (t, k) =>
        k in t
          ? t[k]
          : (...a) => {
              ops++
              if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) bad.push([k, a])
            },
      set: (t, k, v) => ((t[k] = v), true),
    })
  beforeEach(() => {
    bad = []
    ops = 0
    vi.stubGlobal(
      'Path2D',
      class {
        constructor(d) {
          if (d && /NaN|undefined|Infinity/.test(d)) bad.push(['d', d])
          return spy()
        }
      },
    )
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        constructor(width, height) {
          this.width = width
          this.height = height
          const gradient = () => ({ addColorStop() {} })
          this.ctx = spy({
            canvas: this,
            createLinearGradient: gradient,
            createRadialGradient: gradient,
            createPattern: () => ({}),
          })
        }
        getContext() {
          return this.ctx
        }
      },
    )
  })
  afterEach(() => vi.unstubAllGlobals())

  const bean = (o) => ({
    id: 3,
    country: '肯亞',
    roast: 'dark',
    flavor: 'nutty_cocoa',
    process: 'honey',
    ...o,
  })
  const job = (o, type = 'bean') => ({ type, bean: bean(o), w: 230, h: 270, scale: 1 })

  it('每一種圖案都畫得出來，沒有壞掉的座標', async () => {
    const { Press, INKS } = await import('@/press/ink')
    for (const name of Object.keys(MOTIFS)) {
      const P = new Press(100, 100, 1, INKS.base)
      ops = 0
      drawMotif(P, { kind: name }, 50, 50, 40, 1, 7)
      expect(ops, name).toBeGreaterThan(10)
      expect(bad, name).toEqual([])
    }
  })

  it('任何文字、沒有文字都有圖：大圖、縮圖、分開的四塊版', () => {
    for (const notes of [['草莓', '花生'], ['草莓'], ['乾淨', '???'], [], undefined])
      for (const type of ['bean', 'thumb']) {
        ops = 0
        expect(render(job({ notes }, type)).length).toBe(1)
        expect(ops).toBeGreaterThan(200)
        expect(render({ ...job({ notes }, type), separate: true }).length).toBe(4)
        expect(bad).toEqual([])
      }
  })
})

it('風味詞要送進工作單；校樣表單裡還是一整串字也行，沒有也行', () => {
  expect(plateFields({ id: 1, notes: ['草莓', '藍莓'], price: 9 }).notes).toEqual(['草莓', '藍莓'])
  expect(plateFields({ id: 1, notes: '草莓、 藍莓,' }).notes).toEqual(['草莓', '藍莓'])
  expect(plateFields({ id: 1 }).notes).toEqual([])
})
