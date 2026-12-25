/* 烘豆坊的靜態圖：牆、櫃子、滾筒烘豆機。單位是「圖上的 1 格」，x 以機器中線為 0，y 往下。 */

export const MO = '#17191d'
export const PAPER = '#f3f2ec'
const IRON = { base: '#33454c', light: '#4f666d', hi: '#9db3b2', dark: '#202c31' }
const BRASS = { base: '#d99a1f', light: '#f2be45', hi: '#fbe39a', dark: '#8d5813' }
const COPPER = { base: '#c0602d', light: '#dd8347', hi: '#f6c094', dark: '#7b3417' }

export const DRUM = { x: 0, y: 265, r: 112 }
export const HOPPER = { y: 22, w: 98, h: 15 }
export const MOUTH = { y: 408, w: 99, h: 34 } // y：卡片從這條線下面出來
export const TRAY = { y: 674, rx: 172, ry: 27, foot: 688 } // foot：卡片站的高度
export const GAUGE = { x: 183, y: 166, r: 31 }
export const WHEEL = { x: -184, y: 262, r: 32 }
export const TAU = Math.PI * 2

const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
export const mix = (a, b, k) => {
  const [x, y] = [parse(a), parse(b)]
  return `#${x
    .map((v, i) =>
      Math.round(v + (y[i] - v) * k)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

/** 生豆到深焙的顏色；0.6 淺焙、0.8 中焙、1 深焙 */
const RAMP = [
  [0, '#93ad78'],
  [0.18, '#b5b86c'],
  [0.34, '#dcb95c'],
  [0.48, '#dba04c'],
  [0.6, '#cb8a48'],
  [0.8, '#7c421f'],
  [1, '#35201a'],
]
export function roastColor(p) {
  const i = Math.max(
    1,
    RAMP.findIndex(([at]) => at >= p),
  )
  const [[a, from], [b, to]] = [RAMP[i - 1], RAMP[i]]
  return mix(from, to, Math.min(1, Math.max(0, (p - a) / (b - a))))
}

function fill(c, color, line = 3.4) {
  c.fillStyle = color
  c.fill()
  if (line) stroke(c, MO, line)
}
function stroke(c, color, width) {
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function poly(c, points) {
  c.beginPath()
  points.forEach(([x, y]) => c.lineTo(x, y))
  c.closePath()
}
function round(c, x, y, w, h, r) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}
function disc(c, x, y, r) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
}
function oval(c, x, y, rx, ry, a = 0, b = TAU) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, a, b)
}
/** 刻刀的一刀：一頭粗、一頭尖 */
function cut(c, x1, y1, x2, y2, w, color) {
  const d = Math.hypot(x2 - x1, y2 - y1) || 1
  const nx = (-(y2 - y1) / d) * (w / 2)
  const ny = ((x2 - x1) / d) * (w / 2)
  c.beginPath()
  c.moveTo(x1 + nx, y1 + ny)
  c.lineTo(x2, y2)
  c.lineTo(x1 - nx, y1 - ny)
  c.fillStyle = color
  c.fill()
}
/** 在目前的路徑裡面畫 */
function inside(c, paint) {
  c.save()
  c.clip()
  paint()
  c.restore()
}
const noise = (seed) => {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

/** 一顆豆子，畫在原點 */
export function drawBean(c, color, back, shine) {
  oval(c, 0, 0, 13, 9)
  c.fillStyle = color
  c.fill()
  inside(c, () => {
    c.fillStyle = mix(color, '#120c0c', 0.34)
    c.beginPath()
    c.ellipse(0, 0, 13, 9, 0, 0, TAU)
    c.ellipse(-2.5, -3, 12.5, 8.5, 0, 0, TAU)
    c.fill('evenodd')
    const hi = mix(color, '#fff0d0', shine ? 0.62 : 0.42)
    c.lineCap = 'round'
    c.beginPath()
    c.ellipse(0, 0, 9.6, 6, 0, Math.PI * 1.08, Math.PI * (shine ? 1.5 : 1.4))
    stroke(c, hi, shine ? 2.1 : 1.6)
    if (back) return
    c.beginPath()
    c.moveTo(-13, 1.5)
    c.bezierCurveTo(-5, -4.5, 3, 5, 13, -1)
    stroke(c, mix(color, '#120c0c', 0.78), 2.5)
    c.beginPath()
    c.moveTo(-11, 3.6)
    c.bezierCurveTo(-4, -1.8, 3, 7, 11, 2)
    stroke(c, hi, 0.8)
  })
  oval(c, 0, 0, 13, 9)
  stroke(c, MO, 2)
}

/** 一團煙：雲紋 */
export function drawPuff(c) {
  const lobes = [
    [0, 4, 15],
    [-14, 7, 10],
    [13, 8, 11],
    [-6, -8, 11],
    [8, -5, 10],
  ]
  for (const [x, y, r] of lobes) {
    disc(c, x, y, r + 1.8)
    c.fillStyle = MO
    c.fill()
  }
  for (const [x, y, r] of lobes) {
    disc(c, x, y, r)
    c.fillStyle = '#efe6d3'
    c.fill()
  }
  c.lineCap = 'round'
  c.beginPath()
  c.arc(0, 4, 9, 0.4, 4.6)
  c.arc(1.5, 3, 4.5, 4.6, 8.2)
  stroke(c, '#8d8574', 1.7)
  c.beginPath()
  c.arc(-14, 8, 6, 1, 3.6)
  stroke(c, '#8d8574', 1.5)
  c.beginPath()
  c.arc(13, 9, 7, -0.6, 1.8)
  stroke(c, '#8d8574', 1.5)
}

/** 咖啡花 */
export function drawBlossom(c) {
  for (let i = 0; i < 5; i++) {
    c.save()
    c.rotate((i / 5) * TAU)
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(-6, -5, -4.5, -13, 0, -15)
    c.bezierCurveTo(4.5, -13, 6, -5, 0, 0)
    fill(c, '#fffdf6', 1.7)
    cut(c, 0, -3, 0, -10, 1.4, '#b9b29c')
    c.restore()
  }
  disc(c, 0, 0, 3.2)
  fill(c, BRASS.light, 1.5)
}

/** 咖啡葉，葉柄在原點、往上長 */
export function drawLeaf(c) {
  const edge = () => {
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(-17, -14, -18, -40, 0, -66)
    c.bezierCurveTo(18, -40, 17, -14, 0, 0)
    c.closePath()
  }
  edge()
  fill(c, '#4f8a52', 0)
  inside(c, () => {
    c.fillStyle = '#2f6242'
    c.fillRect(0, -70, 20, 72)
    for (let i = 0; i < 6; i++) {
      cut(c, 0, -8 - i * 9, -14, -18 - i * 9, 2.2, '#a9c777')
      cut(c, 0, -8 - i * 9, 14, -18 - i * 9, 2.2, MO)
    }
  })
  cut(c, 0, 0, 0, -62, 3, MO)
  edge()
  stroke(c, MO, 2.8)
}

/** 三顆咖啡果 */
export function drawCherries(c) {
  for (const [x, y] of [
    [-9, 3],
    [9, 4],
    [0, -9],
  ]) {
    disc(c, x, y, 9)
    fill(c, '#d0341d', 0)
    c.beginPath()
    c.arc(x, y, 6.6, -0.5, 1.5)
    stroke(c, '#8c1f10', 3)
    c.beginPath()
    c.arc(x, y, 5.4, 3.3, 4.5)
    stroke(c, '#f7b3a2', 2.2)
    disc(c, x, y, 9)
    stroke(c, MO, 2.6)
    disc(c, x + 1, y - 1, 1.4)
    c.fillStyle = MO
    c.fill()
  }
}

function bolt(c, x, y, r = 4.6) {
  disc(c, x, y, r)
  fill(c, BRASS.base, 2)
  disc(c, x - r * 0.25, y - r * 0.3, r * 0.4)
  c.fillStyle = BRASS.hi
  c.fill()
}

/* ─── 房間 ─── */

function sack(c, x, y, w, h, beans, rnd) {
  c.save()
  c.translate(x, y)
  c.beginPath()
  c.moveTo(-w * 0.4, -h)
  c.bezierCurveTo(-w * 0.56, -h * 0.6, -w * 0.62, -h * 0.1, -w * 0.46, 0)
  c.lineTo(w * 0.46, 0)
  c.bezierCurveTo(w * 0.62, -h * 0.1, w * 0.56, -h * 0.6, w * 0.4, -h)
  c.closePath()
  fill(c, '#c39a5b', 0)
  inside(c, () => {
    c.fillStyle = '#8f6a38'
    c.beginPath()
    c.moveTo(w * 0.18, -h)
    c.bezierCurveTo(w * 0.36, -h * 0.6, w * 0.3, -h * 0.2, w * 0.1, 0)
    c.lineTo(w, 0)
    c.lineTo(w, -h)
    c.fill()
    for (let i = 0; i < 16; i++) {
      const at = -h + (i + 0.5) * (h / 16)
      cut(c, -w * 0.6, at, -w * (0.05 + rnd() * 0.3), at + 3, 2.2, '#8f6a38')
      cut(c, w * 0.6, at, w * (0.12 + rnd() * 0.2), at + 3, 2.6, '#5d411f')
    }
    disc(c, -w * 0.06, -h * 0.42, w * 0.19)
    stroke(c, '#5d411f', 3)
    c.save()
    c.translate(-w * 0.06, -h * 0.42)
    c.rotate(-0.7)
    c.scale(w / 125, w / 125)
    oval(c, 0, 0, 14, 9.5)
    c.fillStyle = '#5d411f'
    c.fill()
    c.beginPath()
    c.moveTo(-14, 1)
    c.bezierCurveTo(-5, -5, 4, 6, 14, -1)
    stroke(c, '#c39a5b', 2.6)
    c.restore()
  })
  c.beginPath()
  c.moveTo(-w * 0.4, -h)
  c.bezierCurveTo(-w * 0.56, -h * 0.6, -w * 0.62, -h * 0.1, -w * 0.46, 0)
  c.lineTo(w * 0.46, 0)
  c.bezierCurveTo(w * 0.62, -h * 0.1, w * 0.56, -h * 0.6, w * 0.4, -h)
  stroke(c, MO, 3.6)
  oval(c, 0, -h, w * 0.44, w * 0.13)
  fill(c, '#e0bd7f', 3.6)
  oval(c, 0, -h, w * 0.35, w * 0.085)
  fill(c, '#3c2a17', 2)
  for (let i = 0; i < 34; i++) {
    const a = rnd() * TAU
    const r = Math.sqrt(rnd())
    c.save()
    c.translate(Math.cos(a) * r * w * 0.31, -h - 3 + Math.sin(a) * r * w * 0.07 - (1 - r) * w * 0.07)
    c.rotate(rnd() * TAU)
    c.scale(0.62, 0.62)
    drawBean(c, beans, rnd() > 0.6)
    c.restore()
  }
  c.restore()
}

function jar(c, x, y, w, h, beans, rnd) {
  round(c, x - w / 2, y - h, w, h, 7)
  fill(c, '#3c7280', 0)
  inside(c, () => {
    c.fillStyle = mix(beans, MO, 0.35)
    c.fillRect(x - w, y - h * 0.74, w * 2, h)
    for (let row = 0; row < h / 9; row++)
      for (let i = 0; i < w / 13; i++) {
        c.save()
        c.translate(x - w / 2 + i * 14 + (row % 2) * 7, y - h * 0.74 + row * 9)
        c.rotate(rnd() * 3)
        c.scale(0.58, 0.58)
        drawBean(c, beans, rnd() > 0.5)
        c.restore()
      }
    c.globalAlpha = 0.5
    c.fillStyle = PAPER
    c.fillRect(x - w / 2 + 6, y - h + 6, 4, h - 16)
    c.globalAlpha = 1
  })
  round(c, x - w / 2, y - h, w, h, 7)
  stroke(c, MO, 3.4)
  round(c, x - w / 2 - 3, y - h - 13, w + 6, 15, 3)
  fill(c, COPPER.base, 3)
  cut(c, x - w / 2 + 2, y - h - 8, x + w / 4, y - h - 8, 2.4, COPPER.hi)
}

function tin(c, x, y, w, h, color) {
  round(c, x - w / 2, y - h, w, h, 4)
  fill(c, color, 3.4)
  c.fillStyle = mix(color, MO, 0.4)
  c.fillRect(x + w * 0.2, y - h + 2, w * 0.3 - 2, h - 4)
  round(c, x - w * 0.3, y - h * 0.72, w * 0.52, h * 0.44, 2)
  fill(c, PAPER, 2)
  c.save()
  c.translate(x - w * 0.04, y - h * 0.5)
  c.rotate(-0.6)
  c.scale(0.7, 0.7)
  drawBean(c, '#74401f')
  c.restore()
  round(c, x - w / 2 - 2, y - h - 9, w + 4, 11, 3)
  fill(c, mix(color, PAPER, 0.25), 3)
}

function plank(c, x, y, w, h) {
  c.beginPath()
  c.rect(x, y, w, h)
  fill(c, '#a8673a', 3.4)
  for (let i = 0; i < 3; i++)
    cut(c, x + 6, y + 4 + (i * h) / 3.4, x + w * (0.4 + i * 0.22), y + 4 + (i * h) / 3.4, 1.8, '#6b3b1d')
}

/** 牆上的圓窗：外面是黃昏的火山和咖啡園 */
function porthole(c, x, y, r) {
  disc(c, x, y, r + 15)
  fill(c, '#a8673a', 4)
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU
    cut(
      c,
      x + Math.cos(a) * (r + 13),
      y + Math.sin(a) * (r + 13),
      x + Math.cos(a + 0.06) * (r + 4),
      y + Math.sin(a + 0.06) * (r + 4),
      2,
      '#6b3b1d',
    )
  }
  disc(c, x, y, r)
  fill(c, '#d5561f', 0)
  inside(c, () => {
    ;[
      ['#dd7429', -0.25],
      ['#e6963a', 0],
      ['#efb653', 0.22],
    ].forEach(([color, at]) => {
      c.fillStyle = color
      c.fillRect(x - r, y + at * r, r * 2, r * 2)
    })
    disc(c, x + r * 0.32, y - r * 0.12, r * 0.2)
    c.fillStyle = '#fbe39a'
    c.fill()
    for (let i = 0; i < 9; i++)
      cut(c, x - r, y - r * 0.85 + i * 11, x - r * 0.1 + i * 8, y - r * 0.85 + i * 11, 3, '#b8431a')
    poly(c, [
      [x - r, y + r * 0.45],
      [x - r * 0.3, y - r * 0.32],
      [x - r * 0.12, y - r * 0.3],
      [x + r * 0.75, y + r * 0.5],
    ])
    fill(c, '#1d6c86', 3)
    for (let i = 0; i < 6; i++)
      cut(c, x - r * 0.16 + i * 5, y - r * 0.24 + i * 3, x + r * (0.05 + i * 0.1), y + r * 0.42, 5, '#0f3f50')
    for (let row = 0; row < 5; row++) {
      oval(c, x + (row % 2 ? 30 : -30), y + r * (0.62 + row * 0.17), r * 1.15, r * 0.26)
      fill(c, row % 2 ? '#7a9a5a' : '#9db06a', 2.6)
      for (let i = -7; i < 8; i++) {
        disc(c, x + i * 14 + row * 5, y + r * (0.44 + row * 0.17) + Math.abs(i) * 1.5, 6)
        fill(c, '#3e6b48', 1.8)
      }
    }
  })
  c.fillStyle = '#a8673a'
  for (const [bx, by, w, h] of [
    [x - 4, y - r, 8, r * 2],
    [x - r, y - 4, r * 2, 8],
  ]) {
    c.beginPath()
    c.rect(bx, by, w, h)
    fill(c, '#a8673a', 2.6)
  }
  disc(c, x, y, r)
  stroke(c, MO, 4)
}

export function drawRoom(c, { left, right, top, bottom }) {
  const rnd = noise(77)
  c.lineJoin = 'round'
  c.fillStyle = '#0f3f50'
  c.fillRect(left, top, right - left, bottom - top)
  // 爐火照亮的牆：一圈一圈套色
  ;[
    [470, '#14495a'],
    [385, '#1c5661'],
    [312, '#7a7446'],
    [258, '#dba03c'],
  ].forEach(([r, color]) => {
    disc(c, 0, 292, r)
    c.fillStyle = color
    c.fill()
  })
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * TAU
    const far = i % 2 ? 300 : 340
    cut(
      c,
      Math.cos(a) * 250,
      292 + Math.sin(a) * 250,
      Math.cos(a) * far,
      292 + Math.sin(a) * far,
      5,
      '#dba03c',
    )
    cut(
      c,
      Math.cos(a) * 262,
      292 + Math.sin(a) * 262,
      Math.cos(a) * 200,
      292 + Math.sin(a) * 200,
      3,
      '#c27f28',
    )
  }
  // 磚縫：刻掉的線，離火越遠越疏
  for (let row = 0, y = Math.floor(top / 34) * 34; y < 560; y += 34, row++)
    for (let x = Math.floor(left / 86) * 86 + (row % 2) * 43; x < right; x += 86) {
      const d = Math.hypot(x + 40, y - 292)
      if (d < 350) continue
      const color = d < 470 ? '#0f3f50' : '#1b5668'
      if (rnd() > 0.25) cut(c, x + 3, y, x + 78, y + rnd() * 2, 2.6, color)
      if (rnd() > 0.45) cut(c, x, y + 4, x + rnd() * 2, y + 30, 2.6, color)
    }

  porthole(c, -478, 178, 108)
  // 右邊的架子
  for (const y of [178, 330]) {
    plank(c, 322, y, 400, 15)
    for (const x of [356, 676]) {
      poly(c, [
        [x - 6, y + 15],
        [x + 6, y + 15],
        [x + 6, y + 44],
        [x - 2, y + 44],
      ])
      fill(c, IRON.base, 3)
    }
  }
  jar(c, 370, 178, 54, 84, roastColor(0), rnd)
  jar(c, 438, 178, 54, 84, roastColor(0.34), rnd)
  tin(c, 506, 178, 54, 66, '#d0341d')
  jar(c, 576, 178, 58, 96, roastColor(0.6), rnd)
  tin(c, 648, 178, 56, 74, '#1d6c86')
  tin(c, 374, 330, 62, 78, '#d99a1f')
  jar(c, 446, 330, 56, 88, roastColor(0.8), rnd)
  jar(c, 514, 330, 56, 88, roastColor(1), rnd)
  tin(c, 590, 330, 62, 66, '#1d6c86')
  tin(c, 662, 330, 50, 84, '#d0341d')

  // 地板
  c.fillStyle = '#6d3f22'
  c.fillRect(left, 556, right - left, bottom - 556)
  oval(c, 0, 640, 430, 92)
  c.fillStyle = '#8f5629'
  c.fill()
  oval(c, 0, 640, 300, 70)
  c.fillStyle = '#b37434'
  c.fill()
  for (let i = -26; i <= 26; i++) {
    c.beginPath()
    c.moveTo(i * 62, 556)
    c.lineTo(i * 118, bottom)
    stroke(c, '#3a2013', 3)
  }
  for (let i = 0; i < 150; i++) {
    const y = 566 + rnd() * (bottom - 570)
    const x = left + rnd() * (right - left)
    cut(c, x, y, x + (30 + rnd() * 70) * (rnd() > 0.5 ? 1 : -1), y, 2.4, '#4f2b17')
  }
  c.beginPath()
  c.rect(left - 9, 540, right - left + 18, 18)
  fill(c, '#a8673a', 3.6)

  // 地上的麻袋
  sack(c, -598, 640, 150, 170, roastColor(0.05), rnd)
  sack(c, -330, 628, 128, 136, roastColor(0), rnd)
  sack(c, -462, 690, 162, 176, roastColor(0.1), rnd)
  sack(c, 620, 636, 146, 168, roastColor(0), rnd)
  sack(c, 354, 634, 132, 140, roastColor(0.1), rnd)
  sack(c, 490, 692, 164, 172, roastColor(0.02), rnd)
}

/* ─── 烘豆機 ─── */

function pipe(c, top) {
  c.beginPath()
  c.rect(104, top - 10, 40, 170 - top)
  fill(c, COPPER.base, 3.6)
  c.fillStyle = COPPER.dark
  c.fillRect(129, top - 10, 13, 160 - top)
  c.fillStyle = COPPER.hi
  c.fillRect(110, top - 10, 4, 160 - top)
  for (let y = top; y < 150; y += 7) cut(c, 142, y, 122, y + 2, 2, MO)
  for (let y = 40; y > top - 60; y -= 118) {
    round(c, 98, y, 52, 17, 4)
    fill(c, BRASS.base, 3.4)
    cut(c, 102, y + 5, 138, y + 5, 3, BRASS.hi)
  }
}

function hopper(c) {
  const { y, w, h } = HOPPER
  c.beginPath()
  c.moveTo(-w, y)
  c.bezierCurveTo(-w + 4, y + 40, -34, y + 52, -27, y + 86)
  c.lineTo(27, y + 86)
  c.bezierCurveTo(34, y + 52, w - 4, y + 40, w, y)
  c.closePath()
  fill(c, COPPER.base, 0)
  inside(c, () => {
    c.fillStyle = COPPER.dark
    c.beginPath()
    c.moveTo(w, y)
    c.lineTo(w * 0.5, y)
    c.bezierCurveTo(w * 0.42, y + 44, 14, y + 52, 10, y + 90)
    c.lineTo(60, y + 90)
    c.fill()
    c.beginPath()
    c.moveTo(-w * 0.74, y + 12)
    c.bezierCurveTo(-w * 0.64, y + 42, -24, y + 56, -18, y + 86)
    stroke(c, COPPER.hi, 7)
    for (let i = 0; i < 13; i++) cut(c, w, y + 10 + i * 6, 34 - i * 2, y + 14 + i * 6.4, 2.4, MO)
    for (let i = 0; i < 9; i++) cut(c, -w, y + 14 + i * 7, -w * 0.62 + i * 3, y + 17 + i * 7, 2, COPPER.dark)
  })
  c.beginPath()
  c.moveTo(-w, y)
  c.bezierCurveTo(-w + 4, y + 40, -34, y + 52, -27, y + 86)
  c.lineTo(27, y + 86)
  c.bezierCurveTo(34, y + 52, w - 4, y + 40, w, y)
  stroke(c, MO, 3.8)
  oval(c, 0, y, w + 6, h + 3)
  fill(c, BRASS.light, 3.8)
  oval(c, 0, y, w - 3, h - 3)
  fill(c, '#3b2012', 2.6)
  // 玻璃頸：看得到豆子往下掉
  c.beginPath()
  c.rect(-20, 108, 40, 32)
  fill(c, '#e8b765', 3)
  for (const top of [102, 134]) {
    round(c, -34, top, 68, 13, 4)
    fill(c, BRASS.base, 3.4)
    cut(c, -30, top + 4, 18, top + 4, 3, BRASS.hi)
  }
}

function drum(c) {
  const { x, y, r } = DRUM
  // 筒身往右後方退
  disc(c, x + 30, y - 16, 146)
  fill(c, IRON.dark, 4)
  inside(c, () => {
    for (let i = 0; i < 46; i++) {
      const a = -1.9 + i * 0.075
      cut(
        c,
        x + 32 + Math.cos(a) * 146,
        y - 16 + Math.sin(a) * 146,
        x + Math.cos(a) * 146,
        y + Math.sin(a) * 146,
        3.6,
        i % 6 ? IRON.light : IRON.hi,
      )
    }
  })
  disc(c, x, y, 150)
  fill(c, IRON.base, 4)
  inside(c, () => {
    // 左上亮、右下暗，用刻線分
    disc(c, x - 7, y - 8, 149)
    c.fillStyle = IRON.light
    c.fill()
    disc(c, x + 5, y + 6, 146)
    c.fillStyle = IRON.base
    c.fill()
    for (let i = 0; i < 80; i++) {
      const a = -0.6 + i * 0.034
      cut(
        c,
        x + Math.cos(a) * 150,
        y + Math.sin(a) * 150,
        x + Math.cos(a) * (133 - (i % 3) * 4),
        y + Math.sin(a) * (133 - (i % 3) * 4),
        3,
        MO,
      )
    }
    for (let i = 0; i < 44; i++) {
      const a = 2.7 + i * 0.045
      cut(
        c,
        x + Math.cos(a) * 147,
        y + Math.sin(a) * 147,
        x + Math.cos(a) * (138 - (i % 2) * 4),
        y + Math.sin(a) * (138 - (i % 2) * 4),
        2.4,
        IRON.hi,
      )
    }
  })
  disc(c, x, y, 150)
  stroke(c, MO, 4)
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * TAU
    bolt(c, x + Math.cos(a) * 139, y + Math.sin(a) * 139)
  }
  // 黃銅窗框
  disc(c, x, y, r + 16)
  fill(c, BRASS.base, 3.6)
  c.lineCap = 'butt'
  for (const [a, b, color, at, w] of [
    [2.5, 5.3, BRASS.light, 9, 8],
    [2.9, 4.7, BRASS.hi, 11, 3],
    [-0.4, 1.9, BRASS.dark, 11, 7],
  ]) {
    c.beginPath()
    c.arc(x, y, r + at, a, b)
    stroke(c, color, w)
  }
  for (let i = 0; i < 26; i++) {
    const a = -0.5 + i * 0.1
    cut(
      c,
      x + Math.cos(a) * (r + 15),
      y + Math.sin(a) * (r + 15),
      x + Math.cos(a) * (r + 4),
      y + Math.sin(a) * (r + 4),
      2.2,
      MO,
    )
  }
  disc(c, x, y, r + 1)
  fill(c, '#4a1c10', 4)
}

function base(c) {
  c.beginPath()
  c.moveTo(-166, 392)
  c.lineTo(166, 392)
  c.lineTo(186, 592)
  c.lineTo(-186, 592)
  c.closePath()
  fill(c, IRON.base, 0)
  inside(c, () => {
    c.fillStyle = IRON.light
    c.fillRect(-190, 392, 26, 200)
    c.fillStyle = IRON.dark
    c.fillRect(158, 392, 40, 200)
    for (let y = 398; y < 592; y += 6) {
      cut(c, 188, y, 154 - ((y / 6) % 3) * 5, y + 2, 2.8, MO)
      cut(c, -188, y, -166 + ((y / 6) % 2) * 5, y + 1, 1.8, IRON.hi)
    }
  })
  c.beginPath()
  c.moveTo(-166, 392)
  c.lineTo(166, 392)
  c.lineTo(186, 592)
  c.lineTo(-186, 592)
  c.closePath()
  stroke(c, MO, 4)
  // 爐膛
  archPath(c, 9)
  fill(c, BRASS.base, 3.6)
  archPath(c, 7)
  stroke(c, BRASS.hi, 1.6)
  archPath(c)
  fill(c, '#3a130c', 3.6)
  for (const [x, y] of [
    [-164, 420],
    [164, 420],
    [-176, 572],
    [176, 572],
  ])
    bolt(c, x, y, 5)
  round(c, -200, 588, 400, 19, 5)
  fill(c, IRON.light, 4)
  cut(c, -194, 593, 120, 593, 3, IRON.hi)
  for (let i = 0; i < 40; i++) cut(c, -190 + i * 10, 606, -188 + i * 10, 598, 3, MO)
}
export function archPath(c, grow = 0) {
  c.beginPath()
  c.moveTo(-146 - grow, 586)
  c.lineTo(-146 - grow, 512)
  c.bezierCurveTo(-142 - grow, 474 - grow, -90, 464 - grow, 0, 464 - grow)
  c.bezierCurveTo(90, 464 - grow, 142 + grow, 474 - grow, 146 + grow, 512)
  c.lineTo(146 + grow, 586)
  c.closePath()
}

function mouth(c) {
  const { y, w, h } = MOUTH
  round(c, -w - 12, y - 13, w * 2 + 24, h + 22, 7)
  fill(c, BRASS.base, 3.8)
  cut(c, -w - 6, y - 8, w, y - 8, 3.4, BRASS.hi)
  for (let i = 0; i < 12; i++) cut(c, w + 11, y - 6 + i * 4.4, w + 2, y - 5 + i * 4.4, 2.2, MO)
  c.beginPath()
  c.rect(-w, y, w * 2, h)
  fill(c, '#1c0d09', 3.4)
  // 出口的舌板，往外斜
  poly(c, [
    [-w, y + h - 4],
    [w, y + h - 4],
    [w + 14, y + h + 15],
    [-w - 14, y + h + 15],
  ])
  fill(c, COPPER.base, 3.6)
  for (let i = 0; i < 19; i++)
    cut(c, -w + 6 + i * 10.6, y + h - 2, -w - 1 + i * 11.6, y + h + 11, 2.4, i > 11 ? COPPER.dark : COPPER.hi)
}

function gauge(c) {
  const { x, y, r } = GAUGE
  poly(c, [
    [x - 60, y + 26],
    [x - 52, y + 14],
    [x - 18, y + 14],
    [x - 18, y + 28],
  ])
  fill(c, BRASS.dark, 3.2)
  disc(c, x, y, r + 7)
  fill(c, BRASS.base, 3.8)
  c.beginPath()
  c.arc(x, y, r + 3.5, 2.6, 5)
  stroke(c, BRASS.hi, 3)
  disc(c, x, y, r)
  fill(c, PAPER, 2.6)
  for (const [a, b, color] of [
    [0, 0.48, '#a9b878'],
    [0.5, 0.69, roastColor(0.6)],
    [0.71, 0.89, roastColor(0.8)],
    [0.91, 1.07, roastColor(1)],
  ]) {
    c.beginPath()
    c.arc(x, y, r - 8, dial(a), dial(b))
    stroke(c, color, 11)
  }
}
export const dial = (p) => -Math.PI / 2 + (p - 0.535) * 4.7

function tray(c) {
  const { y, rx, ry } = TRAY
  oval(c, 10, y + 47, rx + 26, 20)
  c.fillStyle = '#17191d66'
  c.fill()
  const side = () => {
    c.beginPath()
    c.moveTo(-rx - 13, y)
    c.bezierCurveTo(-rx - 4, y + 46, -rx + 30, y + 58, 0, y + 58)
    c.bezierCurveTo(rx - 30, y + 58, rx + 4, y + 46, rx + 13, y)
    c.closePath()
  }
  side()
  fill(c, COPPER.base, 0)
  inside(c, () => {
    c.fillStyle = COPPER.dark
    c.beginPath()
    c.moveTo(rx * 0.35, y)
    c.bezierCurveTo(rx * 0.4, y + 40, rx * 0.2, y + 60, 0, y + 62)
    c.lineTo(rx + 40, y + 62)
    c.lineTo(rx + 40, y)
    c.fill()
    for (let i = 0; i < 30; i++) {
      const at = rx + 8 - i * 6
      cut(c, at, y + 6, at - 16, y + 52, 3, MO)
    }
    for (let i = 0; i < 9; i++)
      cut(c, -rx + 2 + i * 9, y + 18 + i * 2, -rx + 22 + i * 10, y + 48, 4, COPPER.hi)
  })
  side()
  stroke(c, MO, 4)
  oval(c, 0, y, rx + 14, ry + 8)
  fill(c, COPPER.light, 4)
  c.beginPath()
  c.ellipse(0, y, rx + 9, ry + 4, 0, 2.3, 4.9)
  stroke(c, COPPER.hi, 3)
  oval(c, 0, y, rx + 3, ry)
  fill(c, '#4b2013', 3)
}

export function drawRig(c, top) {
  c.lineJoin = 'round'
  oval(c, 12, 612, 262, 26)
  c.fillStyle = '#17191d80'
  c.fill()
  pipe(c, top)
  // 飛輪的軸
  c.beginPath()
  c.rect(-186, 254, 50, 16)
  fill(c, IRON.dark, 3.4)
  gauge(c)
  base(c)
  drum(c)
  hopper(c)
  mouth(c)
  tray(c)
}

/* ─── 會動的零件 ─── */

export function drawWheel(c, turn) {
  const { x, y, r } = WHEEL
  c.save()
  c.translate(x, y)
  disc(c, 0, 0, r)
  c.arc(0, 0, r - 9, 0, TAU, true)
  fill(c, '#d0341d', 0)
  disc(c, 0, 0, r)
  stroke(c, MO, 3.6)
  c.rotate(turn)
  for (let i = 0; i < 5; i++) {
    c.rotate(TAU / 5)
    c.beginPath()
    c.rect(-3.4, 5, 6.8, r - 13)
    fill(c, '#d0341d', 2.4)
  }
  disc(c, 0, 0, r - 9)
  stroke(c, MO, 3)
  bolt(c, 0, 0, 7.5)
  c.restore()
  c.beginPath()
  c.arc(x, y, r - 4.5, 3, 4.7)
  stroke(c, '#f2917f', 2.4)
}

export function drawNeedle(c, p) {
  c.save()
  c.translate(GAUGE.x, GAUGE.y)
  c.rotate(dial(p))
  poly(c, [
    [-9, -2.6],
    [GAUGE.r - 4, 0],
    [-9, 2.6],
  ])
  fill(c, '#d0341d', 1.8)
  c.restore()
  disc(c, GAUGE.x, GAUGE.y, 4.6)
  fill(c, MO, 0)
}

/** 豆槽的閘門把手，out：拉出來多少 0–1 */
export function drawGate(c, out) {
  const x = 30 + out * 24
  c.beginPath()
  c.rect(8, 121, x, 6)
  fill(c, IRON.hi, 2.4)
  disc(c, x + 12, 124, 7.5)
  fill(c, '#d0341d', 3)
}

/** 下豆門，往外往上掀 */
export function drawDoor(c, open) {
  const { y, w, h } = MOUTH
  const tall = Math.cos(open * 2.15) * (h + 3)
  const wide = w + Math.sin(Math.min(1, open) * Math.PI * 0.65) * 7
  poly(c, [
    [-w, y - 1],
    [w, y - 1],
    [wide, y - 1 + tall],
    [-wide, y - 1 + tall],
  ])
  fill(c, tall > 0 ? IRON.light : IRON.dark, 3.4)
  if (Math.abs(tall) > 9) {
    cut(c, -w + 6, y + tall * 0.2, w * 0.6, y + tall * 0.2, 3, IRON.hi)
    for (let i = 0; i < 17; i++)
      cut(c, wide - 4 - i * 5, y + tall * 0.94, wide - i * 5, y + tall * 0.5, 2.4, MO)
    round(c, -26, y + tall * 0.46, 52, Math.max(3, Math.abs(tall) * 0.24), 2)
    fill(c, BRASS.light, 2.6)
  }
}

/** 一道火舌，三層套色；h 是高度 */
export function drawFlame(c, x, y, w, h, lean) {
  for (const [k, color] of [
    [1, '#d0341d'],
    [0.68, '#ee7f22'],
    [0.38, '#fbd35c'],
  ]) {
    const [a, b] = [w * k, h * k]
    c.beginPath()
    c.moveTo(x - a / 2, y)
    c.bezierCurveTo(x - a * 0.75, y - b * 0.42, x - a * 0.05 + lean * 0.3, y - b * 0.55, x + lean * k, y - b)
    c.bezierCurveTo(x + a * 0.3 + lean * 0.4, y - b * 0.6, x + a * 0.8, y - b * 0.36, x + a / 2, y)
    c.closePath()
    fill(c, color, k === 1 ? 2.8 : 0)
  }
}
