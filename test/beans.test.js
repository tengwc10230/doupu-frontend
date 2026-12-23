import { describe, expect, it } from 'vitest'
import { nearest, otherRoasts, similar } from '@/lib/beans'

const bean = (id, roast, flavor, { stock = 5, name = `豆${id}`, process = 'washed' } = {}) => ({
  id,
  country: '某國',
  name,
  roast,
  flavor,
  process,
  variants: [{ stock }, { stock: 0 }],
})
const ids = (list) => list.map((b) => b.id)

describe('挑豆規則', () => {
  const beans = [
    bean(1, 'light', 'floral_fruity'),
    bean(2, 'medium', 'nutty_cocoa', { stock: 0 }),
    bean(3, 'dark', 'nutty_cocoa'),
    bean(4, 'medium', 'nutty_cocoa'),
  ]
  it('查無結果時推薦風味相同、烘焙度最近而且有貨的', () => {
    expect(nearest(beans, { roast: ['light'], flavor: ['nutty_cocoa'] }).id).toBe(4)
    expect(nearest(beans, { roast: ['light'] }).id).toBe(1)
    expect(nearest([beans[1]], {})).toBeNull()
  })
  it('同一支豆子的其他烘焙度由淺到深', () => {
    const same = [
      bean(1, 'dark', 'caramel_sweet', { name: 'A' }),
      bean(2, 'light', 'caramel_sweet', { name: 'A' }),
      bean(3, 'medium', 'caramel_sweet', { name: 'A' }),
    ]
    expect(ids(otherRoasts([...same, ...beans], same[2]))).toEqual([2, 1])
  })
  it('相近的豆子不含自己、不含缺貨', () => {
    expect(ids(similar(beans, beans[2]))).toEqual([4, 1])
  })
})
