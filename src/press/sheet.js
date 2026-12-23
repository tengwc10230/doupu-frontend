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

/** 四塊版直接疊成一張成品，用在不需要動畫的地方 */
export function composite(plates, scale, rest = 0.5) {
  const c = makeCanvas(plates[0].width, plates[0].height)
  const x = c.getContext('2d')
  x.fillStyle = PAPER
  x.fillRect(0, 0, c.width, c.height)
  x.globalCompositeOperation = 'multiply'
  plates.forEach((p, i) => x.drawImage(p, REST[i][0] * rest * scale, REST[i][1] * rest * scale))
  return c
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
  }

  load({ plates, scale, inks }) {
    this.plates = plates
    this.scale = scale
    this.inks = inks
    const d = Math.round(this.pad * scale * 2)
    this.canvas.width = plates[0].width + d
    this.canvas.height = plates[0].height + d
  }

  draw(roller = -1) {
    const { ctx: c, canvas, scale: s, plates } = this
    if (!plates) return
    const P = this.pad * s
    const W = plates[0].width
    const H = plates[0].height
    c.globalCompositeOperation = 'source-over'
    c.fillStyle = PAPER
    c.fillRect(0, 0, canvas.width, canvas.height)
    c.globalCompositeOperation = 'multiply'
    this.p.forEach((p, i) => {
      if (p <= 0) return
      const ox = P + (LOOSE[i][0] * this.slip + REST[i][0] * this.rest) * s
      const oy = P + (LOOSE[i][1] * this.slip + REST[i][1] * this.rest) * s
      if (p >= 1) return void c.drawImage(plates[i], ox, oy)
      const w = Math.round(W * p) || 1
      const sx = i % 2 ? 0 : W - w
      c.drawImage(plates[i], sx, 0, w, H, ox + sx, oy, w, H)
    })
    c.globalCompositeOperation = 'source-over'
    if (roller >= 0) this.drawRoller(roller, P, W)
  }

  drawRoller(i, P, W) {
    const { ctx: c, canvas, scale: s } = this
    const x = P + (i % 2 ? W * this.p[i] : W * (1 - this.p[i]))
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
    this.draw()
  }

  stop() {
    this.run++
  }

  /** 四色依序套印，最後套準 */
  async print(ms) {
    if (reduced()) return this.settle()
    const id = ++this.run
    this.p = [0, 0, 0, 0]
    this.slip = 1
    this.draw()
    for (let i = 0; i < 4; i++) {
      if (!this.goal[i]) continue
      const step = (k) => {
        this.p[i] = inout(k)
        this.draw(k < 1 ? i : -1)
      }
      if (!(await this.animate(ms, step, id))) return
    }
    if (!(await this.animate(ms * 0.4, () => {}, id))) return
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
    await this.animate(
      520,
      (k) => {
        this.p = from.map((v, j) => v + (this.goal[j] - v) * inout(k))
        this.draw(k < 1 ? i : -1)
      },
      id,
    )
  }
}
