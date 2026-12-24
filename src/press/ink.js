/* 印刷機：每張圖拆成四塊版（黃、朱、青、墨），各自以單一油墨的濃淡作畫，再用 multiply 疊印。
   綠色不是綠色墨，是黃版疊青版得到的。 */
export const PAPER = '#f3f2ec'
export const INKS = {
  base: ['#f4b60d', '#dd3a22', '#1d6c86', '#17191d'],
  floral_fruity: ['#f6c21c', '#e0385a', '#17798a', '#1b1c28'],
  caramel_sweet: ['#f3a712', '#d8481c', '#22647c', '#211a18'],
  nutty_cocoa: ['#dfa325', '#b4442a', '#255a5c', '#171816'],
}
export const rng = (s) => () => {
  s |= 0
  s = (s + 0x6d2b79f5) | 0
  let t = Math.imul(s ^ (s >>> 15), 1 | s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const smooth = (a, b, x) => {
  x = clamp((x - a) / (b - a))
  return x * x * (3 - 2 * x)
}
export const TAU = Math.PI * 2

/** worker 裡沒有 document，所以優先用 OffscreenCanvas */
export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

let grainTile
function grain() {
  if (grainTile) return grainTile
  const c = makeCanvas(256, 256)
  const x = c.getContext('2d'),
    r = rng(7)
  for (let i = 0; i < 5200; i++) {
    x.fillStyle = `rgba(255,255,255,${r() * 0.34})`
    const s = r() < 0.93 ? 1 : 2
    x.fillRect((r() * 256) | 0, (r() * 256) | 0, s, s)
  }
  // 木紋
  for (let i = 0; i < 26; i++) {
    x.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.06})`
    x.fillRect(0, (r() * 256) | 0, 256, 1 + r() * 2)
  }
  return (grainTile = c)
}

export class Press {
  constructor(w, h, scale, inks) {
    this.w = w
    this.h = h
    this.scale = scale
    this.inks = inks.map(rgb)
    this.plates = inks.map(() => {
      const c = makeCanvas(Math.round(w * scale), Math.round(h * scale))
      const x = c.getContext('2d')
      x.scale(scale, scale)
      x.fillStyle = '#fff'
      x.fillRect(0, 0, w, h)
      x.lineCap = 'round'
      x.lineJoin = 'round'
      return x
    })
  }
  tone(i, t) {
    const mix = (v) => {
      const k = this.inks[i]
      return `rgb(${k.map((c) => Math.round(255 + (c - 255) * clamp(v)))})`
    }
    if (typeof t === 'number') return mix(t)
    const g = t.r ? this.plates[i].createRadialGradient(...t.r) : this.plates[i].createLinearGradient(...t.g)
    t.s.forEach(([o, v]) => g.addColorStop(o, mix(v)))
    return g
  }
  fill(path, tones) {
    tones.forEach((t, i) => {
      if (t == null) return
      this.plates[i].fillStyle = this.tone(i, t)
      this.plates[i].fill(path)
    })
  }
  stroke(path, tones, w) {
    tones.forEach((t, i) => {
      if (t == null) return
      const c = this.plates[i]
      c.strokeStyle = this.tone(i, t)
      c.lineWidth = w
      c.stroke(path)
    })
  }
  ink(path, v = 1) {
    this.fill(path, [null, null, null, v])
  }
  /** 整塊版都不上墨，露出紙色 */
  knock(path) {
    this.fill(path, [0, 0, 0, 0])
  }
  /** 四塊版一起換到以 (x, y) 為原點、放大 s 倍、轉 rot 的小座標，畫完換回來 */
  place(x, y, s, rot, draw) {
    for (const c of this.plates) {
      c.save()
      c.translate(x, y)
      c.rotate(rot)
      c.scale(s, s)
    }
    draw()
    for (const c of this.plates) c.restore()
  }
  finish() {
    this.plates.forEach((c, i) => {
      c.save()
      c.scale(1 / this.scale, 1 / this.scale)
      c.translate(i * 71, i * 37)
      c.fillStyle = c.createPattern(grain(), 'repeat')
      c.fillRect(-i * 71, -i * 37, this.w * this.scale, this.h * this.scale)
      c.restore()
    })
    return this.plates.map((c) => c.canvas)
  }
}
/* 雕線：頭粗尾細的一刀 */
export function cut(p, x0, y0, cx, cy, x1, y1, w) {
  const dx = x1 - x0,
    dy = y1 - y0,
    l = Math.hypot(dx, dy) || 1,
    nx = ((-dy / l) * w) / 2,
    ny = ((dx / l) * w) / 2
  p.moveTo(x0 + nx, y0 + ny)
  p.quadraticCurveTo(cx + nx * 0.7, cy + ny * 0.7, x1, y1)
  p.quadraticCurveTo(cx - nx * 0.7, cy - ny * 0.7, x0 - nx, y0 - ny)
  p.closePath()
}
