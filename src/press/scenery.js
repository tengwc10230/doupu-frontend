import { TAU, clamp, cut, rng, smooth } from './ink.js'

/* ---------- 天空：刻線方向就是處理法 ---------- */
export function sky(P, o) {
  const { w, h } = P,
    all = new Path2D()
  all.rect(0, 0, w, h)
  P.fill(all, o.tones)
  const [sx, sy, sr] = o.sun,
    u = o.u,
    k = new Path2D(),
    r = rng(o.seed)
  if (o.process === 'natural') {
    const n = 150
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        l = (i % 2 ? 0.5 : 1) * Math.hypot(w, h) * (0.8 + r() * 0.2),
        c = Math.cos(a),
        s = Math.sin(a),
        g = sr * (i % 2 ? 1.5 : 1.16),
        t = (i % 2 ? 0.0045 : 0.0062) * l
      k.moveTo(sx + c * g, sy + s * g)
      k.lineTo(sx + c * l - s * t, sy + s * l + c * t)
      k.lineTo(sx + c * l + s * t, sy + s * l - c * t)
      k.closePath()
    }
  } else if (o.process === 'honey') {
    const p = new Path2D()
    for (let R = sr * 1.18, i = 0; R < Math.hypot(w, h); R += 6.5 * u, i++) {
      for (let j = 0; j <= 105; j++) {
        const a = (j / 105) * TAU,
          q = R + Math.sin(a * 3 + i * 0.1) * R * 0.035 + Math.sin(a * 5 - i * 0.13) * R * 0.02
        p[j ? 'lineTo' : 'moveTo'](sx + Math.cos(a) * q, sy + Math.sin(a) * q)
      }
    }
    P.stroke(p, [null, null, null, o.line], 1 * u)
  } else {
    for (let y = 3 * u; y < h * 0.8; y += 6.2 * u) {
      const t = (o.night ? 2.3 : 1.9) * u * (1 - (y / h) * 0.95)
      k.moveTo(-24, y - t / 2)
      for (let x = -24; x <= w + 24; x += 24)
        k.lineTo(x, y - t / 2 + Math.sin((x * 0.011) / u + y * 0.05) * 0.7)
      for (let x = w + 24; x >= -24; x -= 24)
        k.lineTo(x, y + t / 2 + Math.sin((x * 0.011) / u + y * 0.05) * 0.7 + (r() - 0.5) * 0.5)
      k.closePath()
    }
  }
  P.ink(k, o.line)
  const sun = new Path2D()
  sun.arc(sx, sy, sr, 0, TAU)
  P.fill(sun, o.sunTone)
  P.stroke(sun, [null, null, null, 0.9], 1.1 * u)
  if (o.night) {
    const c = new Path2D()
    for (let i = 0; i < 9; i++) {
      const a = -0.5 + i * 0.17
      cut(
        c,
        sx + Math.cos(a) * sr,
        sy + Math.sin(a) * sr,
        sx + Math.cos(a) * sr * 0.8,
        sy + Math.sin(a) * sr * 0.84,
        sx + Math.cos(a) * sr * 0.5,
        sy + Math.sin(a) * sr * 0.7,
        1.3 * u,
      )
    }
    P.ink(c, 0.8)
  }
}
export function smoke(P, x, y, u, dir = 1) {
  const p = new Path2D(),
    l = new Path2D()
  const puffs = [
    [0, -6, 6],
    [5, -16, 9],
    [15, -27, 12],
    [30, -38, 15],
    [50, -46, 17],
    [74, -51, 15],
    [96, -54, 11],
    [114, -55, 7],
  ].map(([a, b, r]) => [a * dir, b, r])
  puffs.forEach(([a, b, r]) => {
    p.moveTo(x + (a + r) * u, y + b * u)
    p.arc(x + a * u, y + b * u, r * u, 0, TAU)
  })
  P.stroke(p, [null, null, null, 0.9], 2 * u)
  P.fill(p, [0, 0, 0.06, 0])
  puffs.forEach(([a, b, r]) => {
    for (let i = 0; i < 4; i++) {
      l.moveTo(
        x + (a + (r - 2 - i * 2.4) * Math.cos(0.1)) * u,
        y + (b + (r - 2 - i * 2.4) * Math.sin(0.1)) * u,
      )
      if (r - 2 - i * 2.4 > 1) l.arc(x + a * u, y + b * u, (r - 2 - i * 2.4) * u, 0.1, 1.25)
    }
  })
  P.stroke(l, [null, null, null, 0.8], 0.8 * u)
}
export function water(P, y0, u, seed, night) {
  const { w, h } = P,
    p = new Path2D()
  p.rect(0, y0, w, h)
  P.fill(p, [
    night ? 0.1 : 0.12,
    0,
    {
      g: [0, y0, 0, h],
      s: [
        [0, 0.25],
        [1, 0.8],
      ],
    },
    0,
  ])
  const r = rng(seed),
    k = new Path2D(),
    g = new Path2D()
  for (let y = y0 + 3 * u, s = 4 * u; y < h + 6; y += s, s *= 1.13)
    for (let x = -r() * 60 * u; x < w;) {
      const l = (26 + r() * 70) * u * (s / (6 * u)),
        a = s * 0.32
      const q = r() < 0.22 ? g : k
      q.moveTo(x, y)
      q.quadraticCurveTo(x + l * 0.25, y - a * 2, x + l * 0.5, y)
      q.quadraticCurveTo(x + l * 0.75, y + a * 2, x + l, y)
      q.quadraticCurveTo(x + l * 0.75, y + a * 2.7, x + l * 0.5, y + a * 0.5)
      q.quadraticCurveTo(x + l * 0.25, y - a * 1.4, x, y)
      x += l + (4 + r() * 16) * u
    }
  P.fill(g, [0, 0, 0, null])
  P.ink(k, 0.88)
}

function noise1(seed) {
  const r = rng(seed),
    k = Array.from({ length: 7 }, (_, i) => [2 ** i * (2.2 + r()), r() * TAU, 0.55 ** i])
  return (x) => k.reduce((s, [f, p, a]) => s + Math.sin(x * f + p) * a, 0) / 2.2
}
export function ridge(P, o) {
  // o: y0 基線, amp, f, n, seed, tones, hatch, u
  const { w, h } = P,
    no = noise1(o.seed),
    asp = o.asp || 1
  const win = (x) => (o.join ? smooth(0, 0.1, x) * smooth(0, 0.1, 1 - x) : 1)
  const y = (px) => {
    const x = px / w
    return o.y0 - win(x) * o.amp * (o.f(x) + o.n * no(x * asp * 2.2))
  }
  const p = new Path2D()
  p.moveTo(-9, h + 9)
  for (let x = -9; x <= w + 9; x += 2.5) p.lineTo(x, y(clamp(x, 0, w)))
  p.lineTo(w + 9, h + 9)
  p.closePath()
  P.fill(p, o.tones)
  if (o.snow) {
    const s = new Path2D(),
      r = rng(o.seed + 5)
    let top = 1e9
    for (let x = 0; x < w; x += 4) top = Math.min(top, y(x))
    const lim = top + o.amp * o.snow
    s.moveTo(0, y(0))
    for (let x = 0; x <= w; x += 3) s.lineTo(x, y(x))
    for (let x = w; x >= 0; x -= 5)
      s.lineTo(x, Math.max(y(x), lim + (r() - 0.5) * o.amp * 0.16 - (x % 25 > 12 ? o.amp * 0.05 : 0)))
    P.fill(s, [0, 0, 0, 0])
  }
  const u = o.u,
    r = rng(o.seed + 9),
    k = new Path2D()
  for (let x = 0; x < w; x += 3.4 * u) {
    const s = (y(x + 5) - y(x - 5)) / 10,
      dark = s > 0
    const L =
      (dark ? 22 + 74 * Math.min(1.1, s) * (0.5 + r() * 0.7) : r() < 0.45 ? 7 + r() * 14 : 0) * u * o.hatch
    if (!L) continue
    const d = clamp(s, -1.2, 1.2) * L * 0.55
    for (let j = 0, yy = y(x); j < (dark ? 2 : 1); j++) {
      const a = j * L * 1.15,
        l = L * (1 - j * 0.35)
      cut(
        k,
        x + d * j * 0.9,
        yy + a,
        x + d * j + d * 0.3,
        yy + a + l * 0.5,
        x + d * j + d,
        yy + a + l,
        (dark ? 1.7 : 1) * u,
      )
    }
  }
  const kc = P.plates[3]
  kc.save()
  kc.clip(p)
  P.ink(k, o.line ?? 0.85)
  kc.restore()
  const e = new Path2D()
  for (let x = 0; x <= w; x += 2.5) x ? e.lineTo(x, y(x)) : e.moveTo(x, y(x))
  P.stroke(e, [null, null, null, o.line ?? 0.85], 1.1 * u)
  return y
}
export function shrubs(P, y, o) {
  // 咖啡園：一列一列的矮樹
  const { w, h } = P,
    r = rng(o.seed),
    body = new Path2D(),
    shade = new Path2D(),
    line = new Path2D()
  const rows = []
  for (let d = 5 * o.u, s = 4.2 * o.u; d < h; d += s * 1.9, s *= 1.17) rows.push([d, s])
  rows.forEach(([d, s], j) => {
    for (let x = -s + (j % 2) * s; x < w + s; x += s * 2.15) {
      const yy = y(clamp(x, 0, w)) + d + (r() - 0.5) * s * 0.3,
        q = s * (0.85 + r() * 0.3)
      if (yy > o.bottom + s) continue
      body.moveTo(x + q, yy)
      body.arc(x, yy, q, 0, Math.PI, true)
      body.closePath()
      shade.moveTo(x + q, yy)
      shade.arc(x, yy, q, 0, -1.9, true)
      shade.quadraticCurveTo(x + q * 0.2, yy - q * 0.3, x + q * 0.1, yy)
      shade.closePath()
      line.moveTo(x + q, yy)
      line.arc(x, yy, q, 0, Math.PI, true)
      if (s > 6)
        for (let i = 1; i < 4; i++)
          cut(
            line,
            x + q * (0.95 - i * 0.2),
            yy - 0.5,
            x + q * (1 - i * 0.16),
            yy - q * 0.5,
            x + q * (0.7 - i * 0.15),
            yy - q * (0.62 + i * 0.06),
            0.9 * o.u,
          )
    }
  })
  P.fill(body, o.tones)
  P.fill(shade, o.dark)
  P.stroke(line, [null, null, null, 0.9], 0.75 * o.u)
}

/** 雲：橫過天空的留白，只有底緣刻線 */
export function cloud(P, x, y, len, u, seed) {
  const r = rng(seed),
    body = new Path2D(),
    line = new Path2D()
  const rows = 2 + ((r() * 2) | 0)
  for (let i = 0; i < rows; i++) {
    const l = len * (0.55 + r() * 0.45),
      x0 = x + (len - l) * r(),
      yy = y + i * 9 * u,
      t = 5.2 * u
    // 兩端半圓的長條；不用 roundRect，Firefox 111 以前沒有
    const cap = Math.min(t * 1.9, l) / 2
    body.moveTo(x0 + l - cap, yy)
    body.arc(x0 + l - cap, yy + cap, cap, -Math.PI / 2, Math.PI / 2)
    body.arc(x0 + cap, yy + cap, cap, Math.PI / 2, Math.PI * 1.5)
    body.closePath()
    line.moveTo(x0 + t, yy + t * 1.9)
    line.lineTo(x0 + l - t, yy + t * 1.9)
    line.moveTo(x0 + l * 0.2, yy + t * 1.25)
    line.lineTo(x0 + l * 0.72, yy + t * 1.25)
  }
  P.stroke(body, [null, null, null, 0.9], 1.6 * u)
  P.fill(body, [0.06, 0.03, 0.05, 0])
  P.stroke(line, [null, null, null, 0.75], 0.9 * u)
}
