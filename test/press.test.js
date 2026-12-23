import { describe, expect, it } from 'vitest'
import { planPlate } from '@/press/plates'
import { hasOwnMountain, mountainOf } from '@/press/origins'

const shape = (m) => Array.from({ length: 40 }, (_, i) => m.f(i / 39))

describe('圖版構圖', () => {
  it('同一商品永遠一樣', () => {
    expect(planPlate({ id: 7 })).toEqual(planPlate({ id: 7 }))
  })

  it('任兩支豆子的枝條姿態、翻面、日的位置不會全部接近', () => {
    const plans = Array.from({ length: 60 }, (_, i) => planPlate({ id: i + 1 }))
    for (const [i, a] of plans.entries())
      for (const b of plans.slice(i + 1, i + 30)) {
        const same = a.pose === b.pose && a.flip === b.flip
        const near = Math.hypot(a.sun[0] - b.sun[0], a.sun[1] - b.sun[1]) < 0.03
        expect(same && near).toBe(false)
      }
  })

  it('新產地有山，不空白、不超出畫面，且各國不同', () => {
    const names = ['剛果', '泰國', '厄瓜多', 'Ω', '一個非常非常長的產地名稱', '寮國', '中國雲南']
    const shapes = names.map((n) => shape(mountainOf(n)))
    names.forEach((n) => expect(hasOwnMountain(n)).toBe(false))
    shapes.forEach((s) => {
      expect(s.every(Number.isFinite)).toBe(true)
      expect(Math.max(...s)).toBeGreaterThan(0.4)
      expect(Math.max(...s)).toBeLessThan(1.3)
    })
    expect(new Set(shapes.map((s) => s.join())).size).toBe(names.length)
  })
})
