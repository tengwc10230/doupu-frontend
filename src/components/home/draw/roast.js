import {
  DRUM,
  HOPPER,
  MO,
  MOUTH,
  PAPER,
  TAU,
  TRAY,
  archPath,
  drawBean,
  drawBlossom,
  drawCherries,
  drawDoor,
  drawFlame,
  drawGate,
  drawLeaf,
  drawNeedle,
  drawRig,
  drawRoom,
  drawWheel,
  mix,
  roastColor,
} from './art'

/**
 * 烘一鍋豆子：倒豆、翻滾、上色、一爆、下豆、卡片掉出來。
 * 時間由自己的時鐘推進（秒），畫面卡住時只會變慢，不會跳過去。
 */
const FULL = {
  pour: 0.1,
  gate: 0.8,
  feed: 0.95,
  roast: 1.5,
  bangs: [4, 4.4, 4.75],
  door: 5.1,
  peek: 5.7,
  drop: 6.3,
  open: 7.25,
}
/** 再抽一次：豆子已經在滾筒裡，直接上色；掉卡和翻開跟第一次一樣快 */
const AGAIN = {
  pour: -9,
  gate: -9,
  feed: -9,
  roast: 0.05,
  bangs: [0.8, 1.02],
  door: 1.15,
  peek: 1.6,
  drop: 2.1,
  open: 3.05,
}
const FLIP = 0.95 // 翻開到看得清楚
const DONE = { light: 0.6, medium: 0.8, dark: 1 }
const COUNT = 46 // 一鍋幾顆
const HEAP = 190 // 冷卻盤裡堆幾顆
const FALL = 1100
const POP = 0.42 // 一顆爆開多久
const REST = 14 // 卡片上緣和出口之間留的縫
const LIFT = 22 // 卡片翻開前從豆堆裡浮起來多少

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2)
const span = (t, a, b) => ease(clamp((t - a) / (b - a)))
const rand = (a, b) => a + Math.random() * (b - a)
const lerp = (a, b, k) => a + (b - a) * k

function sheet(w, h, res) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(w * res)
  canvas.height = Math.ceil(h * res)
  const c = canvas.getContext('2d')
  c?.scale(res, res)
  return [canvas, c]
}

export class Roast {
  /** els：room、rig、live、front 四張 canvas，chute（出口）、ticket（卡片） */
  constructor(els, onPhase) {
    this.els = els
    this.onPhase = onPhase
    this.frame = this.frame.bind(this)
  }

  /** 依視窗和卡片大小算鏡頭，重畫靜態圖。只在開場和改視窗大小時做 */
  layout(ratio) {
    const { room, rig, live, front, ticket } = this.els
    const [w, h] = [innerWidth, innerHeight]
    const tall = ticket.offsetHeight || 460
    // 卡片、關閉鈕、下面的按鈕互相不碰；放不下就整張縮小
    const low = h <= 520
    const top = w / 2 - ticket.offsetWidth / 2 < 72 ? 68 : 22
    const space = h - top - (low ? 14 : 84)
    const zoom = Math.min(low ? 0.66 : 1, space / (tall * 1.1))
    const unit = Math.min((h * 0.665) / 600, (w * 0.975) / 440)
    const foot = TRAY.foot - LIFT
    const close = (tall * zoom + REST) / (foot - MOUTH.y)
    Object.assign(this, { w, h, zoom, tall, unit, close, ratio })
    this.far = { s: unit, y: h * 0.457 - 352 * unit }
    this.near = { s: close, y: top + (space - tall * zoom * 1.1) * 0.45 + tall * zoom - foot * close }
    this.look = Math.max(unit, Math.min(h * 0.58, w * 0.88) / 262) // 靠近觀豆窗

    // 再抽一次：視窗沒變，圖就不用重畫
    const same = `${w}x${h}x${ratio}`
    if (this.size === same) return true
    for (const canvas of [live, front]) {
      canvas.width = w * ratio
      canvas.height = h * ratio
    }
    this.back = live.getContext('2d')
    this.over = front.getContext('2d')
    if (!this.back) return false
    this.sprites = new Map()

    // 房間：放大得比機器少，看起來在後面
    const peak = { s: this.look, y: h * 0.47 - DRUM.y * this.look }
    const views = [this.behind(this.far, 0), this.behind(this.near, 0), this.behind(peak, 1)]
    const box = {
      left: -w / 2 / unit - 12,
      right: w / 2 / unit + 12,
      top: Math.min(...views.map((v) => -v.y / v.s)) - 50,
      bottom: Math.max(...views.map((v) => (h - v.y) / v.s)) + 50,
    }
    this.roomTop = box.top
    this.print(room, box, unit, Math.min(ratio * 1.15, 2.2), (c) => drawRoom(c, box))
    this.rigTop = Math.min(-this.far.y / unit, -40) - 30
    const part = { left: -285, right: 285, top: this.rigTop, bottom: 770 }
    this.print(rig, part, unit, Math.min((close / unit) * ratio, 3), (c) => drawRig(c, this.rigTop))
    this.heaps = [0, 1].map(() => sheet(440, 130, Math.min(close * ratio, 3.4)))
    this.heaps.forEach(([, c]) => c.translate(220, -600))
    const stamped = this.stamped ?? 0
    this.stamped = 0
    this.stamp(stamped)
    this.size = same
    return true
  }
  print(canvas, { left, right, top, bottom }, unit, res, paint) {
    canvas.width = (right - left) * unit * res
    canvas.height = (bottom - top) * unit * res
    canvas.style.width = `${(right - left) * unit}px`
    canvas.style.height = `${(bottom - top) * unit}px`
    canvas.style.left = `${this.w / 2 + left * unit}px`
    const c = canvas.getContext('2d')
    c.scale(unit * res, unit * res)
    c.translate(-left, -top)
    paint(c)
  }
  /** 房間的鏡頭：其他東西動得少。平常對準地板，靠近觀豆窗時對準牆上的光 */
  behind({ s, y }, peak) {
    const own = this.unit * (s / this.unit) ** 0.45
    const at = lerp(600, 292, peak)
    return { s: own, y: y + at * s - at * own }
  }

  start(roast, again = false) {
    const T = (this.T = again ? AGAIN : FULL)
    this.again = again
    this.stop()
    this.done = DONE[roast]
    this.glossy = roast === 'dark'
    this.t = 0
    this.cues = [
      [T.feed, () => (this.toFeed = again ? 0 : COUNT)],
      ...T.bangs.map((at, i) => [at, () => this.bang(1 - i * 0.2)]),
      [T.door, () => this.puff(0, MOUTH.y + 20, 1, 3, 1.1)],
      [T.peek, () => this.phase('peek')],
      [T.drop, () => this.phase('drop')],
      [T.open, () => this.phase('open')],
      [T.open + FLIP, () => this.onPhase('ready')],
    ]
    this.state = 'roast'
    this.drum = [] // 滾筒裡的
    this.flying = [] // 從出口出來、還在飛的
    this.puffs = []
    this.sparks = []
    this.toFeed = 0
    this.fed = 0
    this.let = 0
    this.turn = 0
    this.shake = 0
    this.flash = 0
    this.card = { y: 0, v: 0, a: 0, hits: 0, lift: 0 }
    this.opened = 0
    this.stamped = 0
    this.heap = this.pile()
    if (again) {
      while (this.drum.length < COUNT) this.feed()
      for (const b of this.drum) {
        const at = [rand(-70, 70), rand(0, 85)]
        Object.assign(b, { x: DRUM.x + at[0], y: DRUM.y + at[1], in: true })
        b.px = b.x
        b.py = b.y
      }
      for (let i = 0; i < 90; i++) this.tumble(1 / 120, 1.65)
    } else this.sweep()
    this.hopper = Array.from({ length: 27 }, (_, i) => {
      const a = i * 2.4
      const r = Math.sqrt(i / 27)
      return {
        x: Math.cos(a) * r * 78,
        y: Math.sin(a) * r * 9 - (1 - r) * 25,
        a: rand(0, TAU),
        late: rand(0, 0.36),
        back: i % 3 === 0,
      }
    }).sort((a, b) => a.y - b.y)
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.frame)
  }
  /** 清空冷卻盤 */
  sweep() {
    this.heaps.forEach(([canvas, c]) => {
      c.save()
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, canvas.width, canvas.height)
      c.restore()
    })
  }
  stop() {
    cancelAnimationFrame(this.raf)
  }
  phase(name) {
    this.state = name
    if (name === 'open') this.burst()
    this.onPhase(name)
  }
  /** 跳到結果 */
  skip() {
    if (this.state === 'open') return
    this.cues = []
    this.t = Math.max(this.t, this.T.open)
    if (this.again && !this.stamped) this.sweep()
    this.drum = []
    this.hopper = []
    this.toFeed = 0
    this.stamp(HEAP)
    this.card = { y: 1, v: 0, a: 0, hits: 3, lift: 1 }
    this.phase('open')
    this.onPhase('ready')
  }
  /** 不要動畫的人：只畫一張結果 */
  still(roast) {
    this.start(roast)
    this.stop()
    this.skip()
    this.flying = []
    this.puffs = []
    this.opened = 1
    this.draw()
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    this.t += dt
    if (this.state === 'open') this.opened += dt
    while (this.cues.length && this.t >= this.cues[0][0]) this.cues.shift()[1]()
    this.move(dt)
    this.draw()
    // 安靜下來以後就不再畫，省電
    if (this.opened < 4) this.raf = requestAnimationFrame(this.frame)
  }

  /** 溫度針和豆色：在每一種烘焙度的門口都猶豫一下，再決定要不要往上 */
  heat() {
    const { t, done, T } = this
    if (this.again) {
      const p = lerp(0.08, done, span(t, T.roast, T.bangs[1]))
      return [p, p]
    }
    let p = 0.6 * clamp((t - T.roast) / 2.15) ** 1.15
    if (done > 0.6) p += 0.2 * span(t, 3.85, 4.4)
    if (done > 0.8) p += 0.2 * span(t, 4.5, 5.05)
    const wait = Math.max(0, 1 - Math.abs(t - (3.95 + (done - 0.6) * 3.2)) / 0.45)
    return [p, p + wait * 0.045 * Math.sin(t * 17)]
  }

  /* ─── 會動的東西 ─── */

  move(dt) {
    const { t, T } = this
    const speed =
      1.65 * span(t, T.feed - 0.5, T.feed + 0.55) * (1 - 0.7 * span(t, T.door - 0.1, T.door + 0.5))
    this.turn += speed * dt
    this.wheel = (this.wheel ?? 0) + speed * 2.4 * dt
    this.shake *= Math.exp(-dt * 9)
    this.flash *= Math.exp(-dt * 6)
    if (this.again && !this.stamped && t > 0.3) this.sweep()

    const goal = t - T.feed
    while (this.toFeed && this.fed < (goal / 0.95) * COUNT) this.feed()
    const steps = Math.max(1, Math.round(dt * 120))
    for (let i = 0; i < steps; i++) this.tumble(dt / steps, speed)

    // 下豆
    if (t > T.door + 0.06 && this.drum.length) {
      this.let += dt * (this.again ? 72 : 56)
      while (this.let > 1) {
        this.let--
        const low = this.drum.reduce(
          (a, b) => (b.y - Math.abs(b.x) * 0.4 > a.y - Math.abs(a.x) * 0.4 ? b : a),
          this.drum[0],
        )
        if (!low) break
        this.drum.splice(this.drum.indexOf(low), 1)
        this.pourOut(2)
      }
    }
    this.fly(dt)
    this.dropCard(dt)
    for (const p of this.puffs) {
      p.age += dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vx *= Math.exp(-dt * 1.6)
      p.vy = lerp(p.vy, -16, dt * 1.6)
    }
    this.puffs = this.puffs.filter((p) => p.age < p.life)
    if (t > T.door + 0.8 && this.state !== 'open' && Math.random() < dt * 4)
      this.puff(rand(-130, 130), TRAY.y - 26, 0.8, 1, 1.1)
    if (this.sparks.length < 9 && t < T.door && Math.random() < dt * 9)
      this.sparks.push({ x: rand(-125, 125), y: 575, v: rand(50, 110), age: 0, a: rand(0, 6) })
    for (const s of this.sparks) {
      s.age += dt
      s.y -= s.v * dt
      s.x += Math.sin(s.age * 6 + s.a) * 22 * dt
    }
    this.sparks = this.sparks.filter((s) => s.y > 470)
  }

  feed() {
    this.fed++
    this.toFeed--
    const x = rand(-9, 9)
    const y = 100
    this.drum.push({
      x,
      y,
      px: x - rand(-0.15, 0.15),
      py: y - 1.4,
      a: rand(0, TAU),
      w: rand(-6, 6),
      tone: rand(-0.035, 0.035),
      back: Math.random() < 0.4,
      pop: 0,
      size: rand(0.9, 1.06),
    })
  }

  /** 滾筒裡的物理：重力、豆子互擠、筒壁帶著走、葉片往上撈 */
  tumble(dt, speed) {
    const { x: cx, y: cy, r: R } = DRUM
    const beans = this.drum
    for (const b of beans) {
      const vx = (b.x - b.px) * 0.998
      const vy = (b.y - b.py) * 0.998
      b.px = b.x
      b.py = b.y
      b.x += vx
      b.y += vy + 820 * dt * dt
      b.a += b.w * dt
      b.pop = Math.max(0, b.pop - dt)
    }
    for (let round = 0; round < 2; round++) {
      for (let i = 0; i < beans.length; i++)
        for (let j = i + 1; j < beans.length; j++) {
          const [a, b] = [beans[i], beans[j]]
          const dx = b.x - a.x
          const dy = b.y - a.y
          const d2 = dx * dx + dy * dy
          if (d2 > 380 || d2 === 0) continue
          const d = Math.sqrt(d2)
          const push = ((19.5 - d) / d) * 0.36
          a.x -= dx * push
          a.y -= dy * push
          b.x += dx * push
          b.y += dy * push
        }
      for (const b of beans) {
        const dx = b.x - cx
        const dy = b.y - cy
        const d = Math.hypot(dx, dy)
        if (!b.in) {
          if (d < R - 14) b.in = true
          else {
            b.x = clamp(b.x, -13, 13)
            continue
          }
        }
        for (let k = 0; k < 4; k++) {
          const a = this.turn + (k / 4) * TAU
          const [ux, uy] = [Math.cos(a), Math.sin(a)]
          const along = dx * ux + dy * uy
          const off = -dx * uy + dy * ux
          if (along < R - 40 || Math.abs(off) > 11) continue
          const push = (off < 0 ? -1 : 1) * 11 - off
          b.x -= uy * push * 0.6
          b.y += ux * push * 0.6
        }
        if (d < R - 9) continue
        const [nx, ny] = [dx / d, dy / d]
        b.x = cx + nx * (R - 9)
        b.y = cy + ny * (R - 9)
        // 貼著筒壁的豆子被帶著轉
        const slip = speed * R * dt - ((b.x - b.px) * -ny + (b.y - b.py) * nx)
        b.px += ny * slip * 0.075
        b.py -= nx * slip * 0.075
        b.w = lerp(b.w, speed * 2, 0.05)
      }
    }
    // 位置修正不能把豆子彈飛
    const most = 620 * dt
    for (const b of beans) {
      const v = Math.hypot(b.x - b.px, b.y - b.py)
      if (v <= most) continue
      b.px = b.x - ((b.x - b.px) / v) * most
      b.py = b.y - ((b.y - b.py) / v) * most
    }
  }

  bang(force) {
    const calm = this.drum.filter((b) => b.in && !b.pop && b.y > DRUM.y - 20)
    for (let i = 0; i < 5 && calm.length; i++) {
      const [b] = calm.splice(Math.floor(Math.random() * calm.length), 1)
      b.pop = POP * rand(0.8, 1.15)
      b.px = b.x - rand(-1.6, 1.6)
      b.py = b.y + rand(3.4, 5)
      b.w = rand(-16, 16)
      if (i < 2)
        this.puffs.push({
          x: b.x,
          y: b.y - 8,
          vx: rand(-14, 14),
          vy: -30,
          age: 0,
          life: 0.9,
          size: 0.6,
          glass: true,
          a: rand(0, 6),
        })
    }
    this.shake = 7 * force
    this.flash = force
  }

  pourOut(n) {
    for (let i = 0; i < n; i++) {
      if (this.flying.length > 62) return
      const x = rand(-78, 78)
      this.flying.push({
        x,
        y: MOUTH.y + rand(8, 24),
        vx: x * 0.5 + rand(-40, 40),
        vy: rand(20, 150),
        a: rand(0, TAU),
        w: rand(-9, 9),
        land: TRAY.y + rand(-22, 14),
        tone: rand(-0.03, 0.03),
        back: Math.random() < 0.4,
        size: rand(0.92, 1.05),
        front: Math.random() < 0.25,
      })
    }
  }

  fly(dt) {
    let landed = 0
    for (const b of this.flying) {
      if (b.flower) {
        b.age += dt
        b.vx *= Math.exp(-dt * 1.9)
        b.vy = lerp(b.vy, 62, dt * 2.1)
        b.x += (b.vx + Math.sin(b.age * 2.6 + b.a) * 26) * dt
      } else {
        b.vy += FALL * dt
        b.x += b.vx * dt
      }
      b.y += b.vy * dt
      b.a += b.w * dt
      if (b.vy < 0 || b.y < b.land) continue
      b.y = b.land
      if (b.floor) {
        if (b.vy > 170) {
          b.vy *= -0.32
          b.vx *= 0.5
          b.w *= 0.5
        } else b.gone = true
      } else if (!b.hop && Math.random() < 0.3) {
        b.hop = true
        b.vy = -rand(90, 190)
        b.vx = b.x * 0.7
      } else {
        b.gone = true
        landed++
      }
    }
    this.flying = this.flying.filter((b) => !b.gone)
    if (landed && this.state !== 'open') this.stamp(this.stamped + landed * 3)
    if (this.t > this.T.drop && this.stamped < HEAP) this.stamp(this.stamped + 6)
  }

  /** 卡片：探頭、卡住抖兩下、掉下去彈幾下。y：0 藏在裡面，1 站在豆子上 */
  dropCard(dt) {
    const { card, t, T } = this
    if (this.state === 'peek') {
      const k = clamp((t - T.peek) / 0.34)
      const jam = t > T.peek + 0.3 ? 1 : 0
      card.y = 0.27 * (1 - (1 - k) ** 3) + jam * 0.012 * Math.sin(t * 58)
      card.a = jam * 0.7 * Math.sin(t * 47)
    } else if (this.state === 'drop' && card.hits < 3) {
      card.v += 8.6 * dt
      card.y += card.v * dt
      card.a = lerp(card.a, card.hits ? 0 : 1.6, dt * 8)
      if (card.y >= 1 && card.v > 0) {
        card.y = 1
        card.v *= -[0.3, 0.3, 0][card.hits]
        card.a = [-1.3, 0.6, 0][card.hits]
        if (!card.hits) this.land()
        card.hits++
      }
    } else if (card.hits >= 3) {
      card.a = 0
      card.lift = span(t, T.open - 0.24, T.open)
    }
  }
  land() {
    this.shake = 11
    this.stamp(HEAP)
    for (const side of [-1, 1]) {
      this.puff(side * 112, TRAY.y - 14, 1, 2, 0.9, side * 90)
      for (let i = 0; i < 9; i++)
        this.toss({
          x: side * rand(60, 130),
          vx: side * rand(20, 190),
          vy: -rand(190, 430),
        })
    }
  }
  /** 從盤子裡彈起來的豆子 */
  toss(more) {
    const wide = Math.abs(more.x + more.vx * 0.7) > TRAY.rx
    this.flying.push({
      y: TRAY.y - 14,
      a: rand(0, TAU),
      w: rand(-13, 13),
      tone: rand(-0.03, 0.03),
      back: Math.random() < 0.4,
      size: rand(0.95, 1.12),
      floor: wide,
      land: wide ? rand(706, 742) : TRAY.y + rand(-12, 10),
      ...more,
    })
  }
  /** 翻開：盤裡的豆子彈起來，夾著幾朵咖啡花；一秒內全部退場，留下安靜的卡片 */
  burst() {
    const half = Math.min(this.w / 2 / this.close, 330)
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1
      this.toss({ x: side * rand(60, 130), vx: side * rand(0.35, 1.1) * half, vy: -rand(300, 620) })
    }
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1
      this.toss({
        x: side * rand(50, 90),
        y: TRAY.y - rand(60, 200),
        vx: side * rand(1, 2.4) * half,
        vy: -rand(120, 380),
        w: rand(-1.6, 1.6),
        size: rand(0.7, 1),
        flower: true,
        floor: true,
        age: 0,
        land: 760,
      })
    }
    for (const side of [-1, 1]) this.puff(side * 112, TRAY.y - 24, 1.2, 2, 0.95, side * 60)
  }
  puff(x, y, size, n, life = 1.3, push = 0) {
    for (let i = 0; i < n && this.puffs.length < 14; i++)
      this.puffs.push({
        x: x + (i - (n - 1) / 2) * 34 + rand(-9, 9),
        y: y + rand(-6, 6),
        vx: push * rand(0.6, 1.4) + rand(-10, 10),
        vy: rand(-46, -22),
        age: -i * 0.07,
        life: life * rand(0.85, 1.1),
        size: size * rand(0.8, 1.15),
        a: rand(0, 6),
      })
  }

  /* ─── 冷卻盤裡的豆堆 ─── */

  pile() {
    const beans = []
    const back = HEAP - 44
    for (let i = 0; i < back; i++) {
      const up = i / back
      const a = i * 2.39996
      const r = Math.sqrt((i * 0.618034) % 1) * (1 - up * 0.45)
      beans.push({
        x: Math.cos(a) * r * 162,
        y: TRAY.y + Math.sin(a) * r * 19 - up * 40 * (1 - r * r) + 2,
        a: a * 3.7,
        back: i % 5 < 2,
      })
    }
    // 最前面幾排：卡片插在豆子裡
    for (let i = 0; i < 44; i++) {
      const x = (((i * 0.618034) % 1) * 2 - 1) * 146
      beans.push({
        x,
        y: TRAY.foot + 9 - (x / 146) ** 2 * 13 - (i % 4) * 2 + (Math.abs(x) > 96 ? -4 : 0),
        a: i * 2.1,
        back: i % 5 < 2,
        front: true,
      })
    }
    return beans
  }
  stamp(upto) {
    if (!this.heap) return
    const end = Math.min(HEAP, upto)
    for (; this.stamped < end; this.stamped++) {
      const b = this.heap[this.stamped]
      const tone = this.done + ((this.stamped * 0.37) % 1) * 0.06 - 0.04
      for (const [, c] of b.front ? this.heaps : [this.heaps[0]]) this.bean(c, b, tone, 0.86)
    }
  }

  /* ─── 畫 ─── */

  sprite(key, w, h, paint) {
    let image = this.sprites.get(key)
    if (!image) {
      const [canvas, c] = sheet(w, h, Math.min(this.close * this.ratio * 1.1, 4))
      c.translate(w / 2, h / 2)
      c.lineJoin = 'round'
      paint(c)
      this.sprites.set(key, (image = { canvas, w, h }))
    }
    return image
  }
  put(c, { canvas, w, h }, x, y, a, size) {
    c.save()
    c.translate(x, y)
    c.rotate(a)
    c.scale(size, size)
    c.drawImage(canvas, -w / 2, -h / 2, w, h)
    c.restore()
  }
  bean(c, b, tone, size = 1) {
    const step = Math.round(clamp(tone) * 30)
    const image = this.sprite(step * 2 + (b.back ? 1 : 0), 30, 22, (s) =>
      drawBean(s, roastColor(step / 30), b.back, this.glossy && step > 27),
    )
    this.put(c, image, b.x, b.y, b.a, size * (b.size ?? 1))
  }
  flyer(c, b) {
    c.globalAlpha = 1 - clamp((this.opened - 0.5) / 0.4)
    if (b.flower) this.put(c, this.sprite('flower', 36, 36, drawBlossom), b.x, b.y, b.a, b.size)
    else this.bean(c, b, this.done + b.tone)
    c.globalAlpha = 1
  }
  drawPuffs(c, glass) {
    c.fillStyle = '#f3e7cd'
    for (const p of this.puffs) {
      if (!!p.glass !== glass || p.age < 0) continue
      const k = p.age / p.life
      c.globalAlpha = 0.62 * Math.min(1, k * 5) * (1 - k)
      const tall = (30 + 74 * k) * p.size
      const sway = (5 + 15 * k) * p.size
      for (const [dx, up, w] of [
        [0, 1, 3],
        [7, 0.72, 1.9],
        [-6, 0.5, 1.4],
      ]) {
        // 一縷煙：兩頭尖、中間寬，越往上越彎
        const edge = (u, side) => {
          const x = p.x + dx * p.size * (1 + k) + Math.sin(u * 5.4 + p.a + dx - p.age * 3) * sway * u
          c.lineTo(
            x + side * w * p.size * Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.04)),
            p.y - tall * up * u,
          )
        }
        c.beginPath()
        for (let i = 0; i <= 14; i++) edge(i / 14, 1)
        for (let i = 14; i >= 0; i--) edge(i / 14, -1)
        c.fill()
      }
    }
    c.globalAlpha = 1
  }

  camera() {
    const { far, near, t, T, again } = this
    // 慢慢推近觀豆窗，爆完停一下，不拉遠，直接跟著豆子往下
    this.peak = again ? 0.35 * (1 - span(t, 0.95, 1.4)) : span(t, 1.2, 3.7)
    const s0 = far.s * (this.look / far.s) ** this.peak
    const y0 = lerp(far.y + DRUM.y * far.s, this.h * 0.47, this.peak) - DRUM.y * s0
    const k = again ? 1 - span(t, 0, 0.6) + span(t, 1.3, 2.5) : span(t, 4.8, 6.6)
    const s = s0 * (near.s / s0) ** k
    const at = lerp(y0 + MOUTH.y * s0, near.y + MOUTH.y * near.s, k)
    this.peak = this.state === 'open' ? 0 : this.peak * (1 - k) // 房間也跟著回到地板
    return { s, y: at - MOUTH.y * s + Math.sin(t * 74) * this.shake }
  }

  draw() {
    const { back: c, over: f, els, t, T, w, h, ratio } = this
    const cam = this.camera()
    const place = (el, { s, y }, top) => {
      const k = s / this.unit
      el.style.transform = `translate(0, ${y + top * s}px) scale(${k})`
    }
    place(els.room, this.behind(cam, this.peak), this.roomTop)
    place(els.rig, cam, this.rigTop)
    els.chute.style.transform = `translate(-50%, ${cam.y + MOUTH.y * cam.s}px) scale(${(cam.s / this.close) * this.zoom})`
    const { tall } = this
    els.ticket.style.transform = `translateY(${lerp(-tall - 12, (REST + LIFT * (1 - this.card.lift) * this.close) / this.zoom, this.card.y)}px) rotate(${this.card.a}deg)`

    for (const layer of [c, f]) {
      layer.setTransform(1, 0, 0, 1, 0, 0)
      layer.clearRect(0, 0, w * ratio, h * ratio)
      layer.setTransform(cam.s * ratio, 0, 0, cam.s * ratio, (w / 2) * ratio, cam.y * ratio)
      layer.lineJoin = 'round'
    }
    const [tone, needle] = this.heat()
    this.drawFire(c)
    this.drawHopper(c)
    this.drawDrum(c, tone)
    drawWheel(c, this.wheel)
    drawNeedle(c, needle)
    drawGate(c, span(t, T.gate, T.gate + 0.16) - span(t, T.feed + 1.35, T.feed + 1.65))
    drawDoor(c, t < T.door ? 0 : 1 - Math.exp(-(t - T.door) * 11) * Math.cos((t - T.door) * 17))
    if (this.state === 'open') this.drawHalo(c)
    // 卡片浮起來以後，什麼都不能擋在它前面
    const top = this.state === 'open' ? c : f
    if (this.again && !this.stamped) c.globalAlpha = f.globalAlpha = 1 - clamp(t / 0.3)
    c.drawImage(this.heaps[0][0], -220, 600, 440, 130)
    top.drawImage(this.heaps[1][0], -220, 600, 440, 130)
    c.globalAlpha = f.globalAlpha = 1
    if (this.opened < 0.9) for (const b of this.flying) this.flyer(b.front ? top : c, b)
    this.drawPuffs(c, false)
  }

  drawFire(c) {
    const { t, T } = this
    // 下豆前把火轉小，剩餘燼
    const low = span(t, T.door - 0.25, T.door + 0.4)
    const power = lerp(0.5 + 0.5 * span(t, T.feed - 0.35, T.feed + 1.25), 0.1, low)
    c.save()
    archPath(c)
    c.clip()
    c.fillStyle = '#3a130c'
    c.fillRect(-160, 455, 320, 140)
    const beat = 1 + 0.03 * Math.sin(t * 9) + 0.02 * Math.sin(t * 23)
    for (const [r, color] of [
      [175, '#5d1d0f'],
      [135, '#8b2f12'],
      [96, '#b94f17'],
    ]) {
      c.beginPath()
      c.ellipse(0, 590, r * beat * (0.7 + 0.3 * power), r * 0.68 * beat * power, 0, 0, TAU)
      c.fillStyle = color
      c.fill()
    }
    for (let i = 0; i < 15; i++) {
      c.beginPath()
      c.ellipse(-133 + i * 19, 575 - (i % 3) * 3, 13, 9, i, 0, TAU)
      c.fillStyle = mix('#7d2412', '#e2641f', 0.5 + 0.5 * Math.sin(t * 2.6 + i * 2.2))
      c.fill()
      c.strokeStyle = MO
      c.lineWidth = 2.4
      c.stroke()
    }
    for (let i = 0; i < 9; i++) {
      const x = -128 + i * 32
      const wide = 27 + ((i * 5) % 4) * 5
      const a = Math.sin(t * (7 + (i % 3) * 1.7) + i * 2.1)
      const b = Math.sin(t * 13 + i * 4.3)
      drawFlame(c, x, 582, wide, (50 + ((i * 7) % 5) * 11 + a * 11 + b * 6) * power, a * 7 + b * 3)
    }
    for (const s of this.sparks) {
      c.beginPath()
      c.arc(s.x, s.y, 2, 0, TAU)
      c.fillStyle = '#fbd35c'
      c.fill()
    }
    c.beginPath()
    c.rect(-150, 576, 300, 14)
    c.fillStyle = '#26343a'
    c.fill()
    c.strokeStyle = MO
    c.lineWidth = 3
    c.stroke()
    for (let i = 0; i < 9; i++) {
      c.fillStyle = '#fbd35c'
      c.fillRect(-131 + i * 32, 579, 7, 4)
    }
    c.restore()
  }

  drawHopper(c) {
    const { t, T } = this
    const sink = clamp((t - T.feed) / 1.05)
    if (sink >= 1) return
    c.save()
    c.beginPath()
    c.rect(-150, -700, 300, 700 + HOPPER.y)
    c.ellipse(0, HOPPER.y, HOPPER.w - 5, HOPPER.h - 4, 0, 0, Math.PI)
    c.clip()
    for (const b of this.hopper) {
      const k = (t - T.pour - b.late) / 0.34
      if (k <= 0) continue
      const hop = k > 1 && k < 1.6 ? Math.sin(((k - 1) / 0.6) * Math.PI) * 9 : 0
      const y = HOPPER.y + b.y - (1 - Math.min(1, k) ** 2) * 330 - hop + sink ** 1.3 * 46
      this.bean(
        c,
        { ...b, x: b.x * (1 - sink * 0.45), y, a: b.a + Math.min(1, k) * 3 + sink * 4 },
        0.02 + (b.late % 0.05),
      )
    }
    c.restore()
  }

  drawDrum(c, tone) {
    const { x, y, r } = DRUM
    const { t, T } = this
    // 玻璃頸裡的豆子
    c.save()
    c.beginPath()
    c.rect(-18, 115, 36, 19)
    c.clip()
    for (const b of this.drum) if (b.y < 150) this.bean(c, b, 0.03 + b.tone, 0.9)
    c.restore()

    c.save()
    c.beginPath()
    c.arc(x, y, r - 1, 0, TAU)
    c.clip()
    c.fillStyle = '#54200f'
    c.fillRect(x - r, y - r, r * 2, r * 2)
    const glow =
      span(t, T.feed - 0.45, T.feed + 1.65) * (1 + 0.04 * Math.sin(t * 8)) +
      (this.state === 'open' ? 0.12 : 0)
    for (const [size, color] of [
      [150, '#7a3012'],
      [112, '#a84c18'],
      [72, '#d57a26'],
    ]) {
      c.beginPath()
      c.arc(x, y + 74, size * glow, 0, TAU)
      c.fillStyle = color
      c.fill()
    }
    if (this.flash > 0.02) {
      c.globalAlpha = Math.min(1, this.flash * 1.4)
      c.fillStyle = '#ffd772'
      c.fillRect(x - r, y - r, r * 2, r * 2)
      c.globalAlpha = 1
    }
    // 筒底的孔和四片葉片，跟著轉
    c.translate(x, y)
    c.rotate(this.turn)
    for (let i = 0; i < 24; i++) {
      c.rotate(TAU / 24)
      c.fillStyle = '#3a140b'
      c.beginPath()
      c.arc(i % 2 ? 64 : 40, 0, 3.4, 0, TAU)
      c.fill()
    }
    for (let k = 0; k < 4; k++) {
      c.beginPath()
      c.moveTo(r, -7)
      c.lineTo(r - 34, -3.6)
      c.lineTo(r - 38, 0)
      c.lineTo(r - 34, 3.6)
      c.lineTo(r, 7)
      c.closePath()
      c.fillStyle = '#8fa5a6'
      c.fill()
      c.strokeStyle = MO
      c.lineWidth = 3
      c.stroke()
      c.rotate(TAU / 4)
    }
    c.beginPath()
    c.arc(0, 0, 13, 0, TAU)
    c.fillStyle = '#5d747a'
    c.fill()
    c.stroke()
    c.rotate(-this.turn)
    c.translate(-x, -y)

    for (const b of this.drum) if (b.y >= 130 && !b.pop) this.bean(c, b, tone + b.tone * (tone > 0.1))
    // 爆開的豆子畫在最前面，背後一顆星芒
    for (const b of this.drum) {
      if (!b.pop) continue
      const k = clamp(1 - b.pop / POP)
      const pop = Math.sin(k ** 0.6 * Math.PI)
      if (pop > 0.3) {
        c.beginPath()
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * TAU + b.px * 0.01
          const far = i % 2 ? 13 : 24 + (i % 4) * 4
          c.lineTo(b.x + Math.cos(a) * far * pop * 1.15, b.y + Math.sin(a) * far * pop * 1.15)
        }
        c.closePath()
        c.fillStyle = '#fff1c4'
        c.fill()
        c.strokeStyle = MO
        c.lineWidth = 2.2 * pop
        c.stroke()
      }
      this.bean(c, b, tone + b.tone, 1 + pop * 0.3)
    }
    this.drawPuffs(c, true)
    // 玻璃反光
    c.fillStyle = PAPER
    c.globalAlpha = 0.17
    for (const [at, wide] of [
      [-78, 30],
      [-36, 9],
    ]) {
      c.beginPath()
      c.moveTo(x + at, y - r)
      c.lineTo(x + at + wide, y - r)
      c.lineTo(x + at + wide - 96, y + r)
      c.lineTo(x + at - 96, y + r)
      c.fill()
    }
    c.globalAlpha = 0.85
    c.strokeStyle = PAPER
    c.lineWidth = 4
    c.lineCap = 'round'
    c.beginPath()
    c.arc(x, y, r - 10, 3.5, 4.25)
    c.stroke()
    c.beginPath()
    c.arc(x, y, r - 10, 4.38, 4.48)
    c.stroke()
    c.restore()
  }

  /** 翻開那一刻：卡片後面透出爐光，一圈咖啡枝葉長出來 */
  drawHalo(c) {
    const { opened } = this
    const k = 1 - (1 - clamp(opened / 0.8)) ** 3
    const y = TRAY.foot - LIFT - (this.tall * this.zoom) / this.close / 2
    c.save()
    c.beginPath()
    c.rect(-500, -400, 1000, 400 + TRAY.y)
    c.clip()
    c.translate(0, y)
    c.save()
    c.scale(k, k)
    for (const [r, color] of [
      [166, '#8a4a1c'],
      [155, '#c67c2a'],
      [142, '#e8ab3f'],
    ]) {
      c.fillStyle = color
      c.beginPath()
      c.arc(0, 0, r, 0, TAU)
      c.fill()
    }
    // 內圈的刻線
    c.fillStyle = '#c67c2a'
    c.beginPath()
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * TAU
      const far = [92, 118, 106][i % 3]
      c.moveTo(Math.cos(a - 0.011) * 143, Math.sin(a - 0.011) * 143)
      c.lineTo(Math.cos(a) * far, Math.sin(a) * far)
      c.lineTo(Math.cos(a + 0.011) * 143, Math.sin(a + 0.011) * 143)
    }
    c.fill()
    c.restore()
    const leaf = this.sprite('leaf', 44, 140, drawLeaf)
    const [rx, ry] = [
      (this.els.chute.offsetWidth * this.zoom) / this.close / 2,
      (TRAY.foot - LIFT - y) * 0.98,
    ]
    for (let i = 0; i < 28; i++) {
      // 從下面兩側往上長，最後在頂上會合
      const side = i % 2 ? 1 : -1
      const up = (i >> 1) / 13
      const [m, n] = [(i * 0.618034) % 1, (i * 0.7548777) % 1] // 固定的參差
      const a = Math.PI / 2 - side * (0.6 + up * 2.5)
      const grow = clamp((opened - 0.12 - up * 0.6) / 0.5)
      if (!grow) continue
      const size = 1 + 2.4 * (grow - 1) ** 3 + 1.4 * (grow - 1) ** 2
      const sway = Math.sin(opened * 1.3 + i) * 0.05 * (1 - clamp(opened / 3.6)) ** 2
      const [cos, sin] = [Math.cos(a), Math.sin(a)]
      const edge = 0.92 / Math.max(Math.abs(cos) / rx, Math.abs(sin) / ry)
      const lean = side * (0.95 - n * 1.3)
      this.put(c, leaf, cos * edge, sin * edge, a + Math.PI / 2 - lean + sway, size * (0.54 + m * 0.32))
      const far = edge + 10 + n * 12
      if (i % 9 === 2)
        this.put(
          c,
          this.sprite('cherry', 44, 40, drawCherries),
          cos * far,
          sin * far,
          n * 3 + sway * 4,
          size * (0.62 + m * 0.2),
        )
      else if (i % 9 === 7)
        this.put(
          c,
          this.sprite('flower', 36, 36, drawBlossom),
          cos * far,
          sin * far,
          i + sway * 3,
          size * (0.85 + n * 0.3),
        )
    }
    c.restore()
  }
}
