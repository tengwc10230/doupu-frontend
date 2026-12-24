import { PAPER, clamp, makeCanvas } from './ink.js'

const LOOSE = [
  [-4, 3],
  [5, -2],
  [-3, -5],
  [0, 0],
] // 套準前的偏移
const REST = [
  [-0.9, 0.6],
  [0.8, 0.5],
  [0.3, -0.8],
  [0, 0],
] // 手工印刷留下的一點不準

const ease = (t) => 1 - (1 - t) ** 3
const inout = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2)
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** 四塊版直接疊成一張成品，用在不需要動畫的地方。show 是哪幾色要印 */
export function composite(plates, scale, rest = 0.5, show = [1, 1, 1, 1]) {
  const c = makeCanvas(plates[0].width, plates[0].height)
  const x = c.getContext('2d')
  x.fillStyle = PAPER
  x.fillRect(0, 0, c.width, c.height)
  x.globalCompositeOperation = 'multiply'
  plates.forEach((p, i) => show[i] && x.drawImage(p, REST[i][0] * rest * scale, REST[i][1] * rest * scale))
  return c
}

export function copy(canvas) {
  const c = makeCanvas(canvas.width, canvas.height)
  c.getContext('2d').drawImage(canvas, 0, 0)
  return c
}

/** 從舊圖 old 淡化到 el 現在的樣子；alive() 變 false 就停 */
export function crossfade(el, old, ms, alive) {
  if (reduced()) return
  const fresh = copy(el)
  const c = el.getContext('2d')
  const draw = (k) => {
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    if (k < 1) c.drawImage(old, 0, 0, el.width, el.height)
    c.globalAlpha = k
    if (k > 0) c.drawImage(fresh, 0, 0)
    c.globalAlpha = 1
  }
  const t0 = performance.now()
  const tick = (t) => {
    if (!alive()) return
    const k = clamp((t - t0) / ms)
    draw(inout(k))
    if (k < 1) requestAnimationFrame(tick)
  }
  draw(0)
  requestAnimationFrame(tick)
}

/** 一張正在印的紙：四塊版各有進度 p、未套準的程度 slip */
export class Sheet {
  constructor(canvas, pad = 0) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.pad = pad
    this.rest = pad ? 1 : 0.5
    this.p = [0, 0, 0, 0]
    this.goal = [1, 1, 1, 1]
    this.slip = 1
    this.run = 0
    this.under = null // 重印時墊在下面的舊圖
    this.first = 0 // 最先滾的那一色
  }

  load({ plates, scale, inks }) {
    this.plates = plates
    this.scale = scale
    this.inks = inks
    this.under = null
    const d = Math.round(this.pad * scale * 2)
    this.canvas.width = plates[0].width + d
    this.canvas.height = plates[0].height + d
  }

  /** rollers：正在滾的是哪幾色 */
  draw(rollers = []) {
    const { ctx: c, canvas, scale: s, plates } = this
    if (!plates) return
    const P = this.pad * s
    const W = plates[0].width
    const H = plates[0].height
    c.globalCompositeOperation = 'source-over'
    c.fillStyle = PAPER
    c.fillRect(0, 0, canvas.width, canvas.height)
    // 第一支滾筒還沒到的地方，舊圖留著
    const left = Math.round(P + W * (1 - this.p[this.first]))
    if (this.under && this.p[this.first] < 1)
      c.drawImage(this.under, 0, 0, left, canvas.height, 0, 0, left, canvas.height)
    c.globalCompositeOperation = 'multiply'
    this.p.forEach((p, i) => {
      if (p <= 0) return
      const ox = P + (LOOSE[i][0] * this.slip + REST[i][0] * this.rest) * s
      const oy = P + (LOOSE[i][1] * this.slip + REST[i][1] * this.rest) * s
      if (p >= 1) return void c.drawImage(plates[i], ox, oy)
      const w = Math.round(W * p) || 1
      const sx = W - w // 都由右往左印，不掉頭
      c.drawImage(plates[i], sx, 0, w, H, ox + sx, oy, w, H)
    })
    c.globalCompositeOperation = 'source-over'
    rollers.forEach((i) => this.drawRoller(i, P, W))
  }

  drawRoller(i, P, W) {
    const { ctx: c, canvas, scale: s } = this
    const x = P + W * (1 - this.p[i])
    const r = Math.min(26 * s, W * 0.06)
    const g = c.createLinearGradient(x - r, 0, x + r, 0)
    const ink = this.inks[i]
    const stops = [
      [0, '#0c0d0f'],
      [0.12, ink],
      [0.36, '#ffffffd0'],
      [0.46, ink],
      [0.86, ink],
      [1, '#0c0d0f'],
    ]
    stops.forEach(([o, v]) => g.addColorStop(o, v))
    c.fillStyle = g
    c.fillRect(x - r, 0, r * 2, canvas.height)
  }

  animate(ms, step, id) {
    return new Promise((done) => {
      const t0 = performance.now()
      const tick = (t) => {
        if (id !== this.run) return done(false)
        const k = clamp((t - t0) / ms)
        step(k)
        k < 1 ? requestAnimationFrame(tick) : done(true)
      }
      requestAnimationFrame(tick)
    })
  }

  /** 直接顯示成品 */
  settle() {
    this.run++
    this.p = [...this.goal]
    this.slip = 0
    this.under = null
    this.draw()
  }

  stop() {
    this.run++
  }

  /** 四色由右往左套印，最後套準。每色滾 pass 毫秒，下一色晚 gap 毫秒進場；gap 是 0 就一趟印完。turns 是印的順序 */
  async print({ pass, gap, turns = [0, 1, 2, 3] }) {
    this.first = turns[0]
    if (reduced()) return this.settle()
    const id = ++this.run
    this.under = copy(this.canvas)
    this.p = [0, 0, 0, 0]
    this.slip = 1
    this.draw()
    const total = pass + gap * 3
    const step = (k) => {
      this.p = this.goal.map((g, i) => g * inout(clamp((k * total - turns.indexOf(i) * gap) / pass)))
      this.draw([0, 1, 2, 3].filter((i) => this.p[i] > 0 && this.p[i] < 1))
    }
    if (!(await this.animate(total, step, id))) return
    this.under = null
    await this.animate(
      420,
      (k) => {
        this.slip = 1 - ease(k) * (1 + 0.35 * Math.sin(k * Math.PI))
        this.draw()
      },
      id,
    )
    if (id === this.run) this.settle()
  }

  /** 抽掉或補上一塊色版 */
  async toggle(i, on) {
    this.goal[i] = +on
    if (reduced()) return this.settle()
    const id = ++this.run
    const from = [...this.p]
    this.slip = 0
    this.under = null
    await this.animate(
      520,
      (k) => {
        this.p = from.map((v, j) => v + (this.goal[j] - v) * inout(k))
        this.draw(k < 1 ? [i] : [])
      },
      id,
    )
  }
}
