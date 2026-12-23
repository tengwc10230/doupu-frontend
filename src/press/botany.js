import { TAU, clamp, cut, rng } from './ink.js'

/* ---------- 枝葉 ---------- */
export function leaf(P, x, y, ang, len, wid, bend, u, o = {}) {
  const N = 40,
    M = []
  let cx = x,
    cy = y
  for (let i = 0; i <= N; i++) {
    const a = ang + bend * (i / N)
    M.push([cx, cy, a])
    cx += (Math.cos(a) * len) / N
    cy += (Math.sin(a) * len) / N
  }
  const prof = (t) => (Math.pow(t, 0.65) * Math.pow(1 - t, 1.05)) / 0.3226,
    nv = o.veins || 8
  const at = (t, v) => {
    t = clamp(t, 0, 1)
    const i = Math.min(N - 1, (t * N) | 0),
      f = t * N - i,
      A = M[i],
      B = M[i + 1],
      px = A[0] + (B[0] - A[0]) * f,
      py = A[1] + (B[1] - A[1]) * f,
      a = A[2] + (B[2] - A[2]) * f,
      W = wid * prof(t) * v * (1 + 0.05 * Math.abs(v) * Math.sin(t * nv * TAU + (v > 0 ? 0 : 2)))
    return [px - Math.sin(a) * W, py + Math.cos(a) * W]
  }
  const half = (s) => {
    const p = new Path2D()
    p.moveTo(x, y)
    for (let i = 1; i <= 60; i++) p.lineTo(...at(i / 60, s))
    for (let i = N; i >= 0; i--) p.lineTo(M[i][0], M[i][1])
    p.closePath()
    return p
  }
  // 光從左上來：法線朝上的半邊亮
  const lit = Math.cos(ang + bend / 2) > 0 ? -1 : 1,
    d = o.deep || 0,
    up = half(lit),
    dn = half(-lit),
    tip = at(1, 0)
  const g = (a, b) => ({
    g: [x, y, tip[0], tip[1]],
    s: [
      [0, a],
      [1, b],
    ],
  })
  P.fill(up, [g(0.7, 0.85), o.rust ? g(0, 0.5) : 0, g(0.74 + d, 0.5 + d), 0])
  P.fill(dn, [0.8, o.rust ? 0.15 : 0, g(1, 0.86 + d), 0])
  const vw = new Path2D(),
    vi = new Path2D(),
    ht = new Path2D()
  for (const s of [-1, 1])
    for (let i = 0; i < nv; i++) {
      const t0 = 0.06 + (i / nv) * 0.84,
        sweep = 0.13,
        pt = (v) => at(t0 + sweep * Math.pow(v, 1.15), v * s)
      vw.moveTo(...pt(0))
      vw.quadraticCurveTo(...pt(0.5), ...pt(0.93))
      vi.moveTo(...pt(0))
      vi.quadraticCurveTo(...pt(0.5), ...pt(0.9))
      const n = o.hatch || 5,
        dark = s === -lit
      for (let j = 1; j <= n; j++) {
        const tt = t0 + ((j / (n + 1)) * 0.84) / nv,
          e = (dark ? 0.86 : 0.42) * (1 - 0.45 * Math.abs(j / (n + 1) - 0.28))
        const q = (v) => at(tt + sweep * Math.pow(v, 1.15), v * s)
        cut(ht, ...q(0.03), ...q(e * 0.5), ...q(e), (dark ? 1.55 : 1.05) * u)
      }
    }
  P.stroke(vw, [null, null, 0.12, null], 2.4 * u)
  P.ink(ht, 0.92)
  P.stroke(vi, [null, null, null, 0.9], 0.7 * u)
  const mid = new Path2D()
  M.forEach((m, i) => (i ? mid.lineTo(m[0], m[1]) : mid.moveTo(m[0], m[1])))
  P.stroke(mid, [0.7, 0, 0.1, 0.95], 4.4 * u)
  P.stroke(mid, [0.7, 0, 0.1, 0], 2.1 * u)
  P.stroke(up, [null, null, null, 1], 1 * u)
  P.stroke(dn, [null, null, null, 1], 1.7 * u)
}
export function cherry(P, x, y, r, ang, ripe, u) {
  const c = Math.cos(ang),
    s = Math.sin(ang),
    T = (a, b) => [x + a * c - b * s, y + a * s + b * c],
    e = new Path2D()
  e.ellipse(x, y, r * 1.1, r * 0.95, ang, 0, TAU)
  const lx = x - r * 0.35,
    ly = y - r * 0.4,
    sh = (a, b) => ({
      r: [lx, ly, r * 0.1, x, y, r * 1.15],
      s: [
        [0, a],
        [0.55, a],
        [1, b],
      ],
    })
  const tn =
    ripe > 0.66
      ? [0.9, sh(0.86, 1), sh(0, 0.5), 0]
      : ripe > 0.33
        ? [1, sh(0.35, 0.75), sh(0, 0.15), 0]
        : [0.95, 0, sh(0.2, 0.7), 0]
  if (ripe > 1) {
    tn[1] = 1
    tn[2] = sh(0.35, 0.85)
  }
  P.fill(e, tn)
  const k = new Path2D()
  // 經線
  for (let i = 0; i < 6; i++) {
    const b = 0.28 + i * 0.115,
      m = (v) => T(Math.cos(v) * r * 1.06, Math.sin(v) * r * 0.95 * b * 1.05)
    const v0 = 2.75 - i * 0.1,
      v1 = 0.5 - i * 0.03
    cut(
      k,
      ...m(v0),
      ...m((v0 + v1) / 2).map((q, j) => q * 2 - (m(v0)[j] + m(v1)[j]) / 2),
      ...m(v1),
      (1 + i * 0.28) * u,
    )
  }
  P.ink(k, 0.95)
  const hl = new Path2D()
  hl.ellipse(lx, ly, r * 0.24, r * 0.13, -0.7, 0, TAU)
  P.fill(hl, [0.15, 0, 0, 0])
  P.stroke(e, [null, null, null, 1], 1.5 * u)
  const [nx, ny] = T(r * 0.86, 0),
    nv = new Path2D()
  nv.ellipse(nx, ny, r * 0.15, r * 0.27, ang, 0, TAU)
  P.fill(nv, [0.8, 0.3, 0.35, 0])
  P.stroke(nv, [null, null, null, 1], 1.1 * u)
}
export function flower(P, x, y, R, rot, u) {
  const k = new Path2D()
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * TAU,
      c = Math.cos(a),
      s = Math.sin(a),
      T = (l, w) => [x + (l * c - w * s) * R, y + (l * s + w * c) * R],
      p = new Path2D()
    p.moveTo(...T(0.08, 0))
    p.bezierCurveTo(...T(0.35, -0.3), ...T(0.8, -0.26), ...T(1, 0.02))
    p.bezierCurveTo(...T(0.8, 0.24), ...T(0.35, 0.24), ...T(0.08, 0))
    P.fill(p, [0.04, 0, 0.05, 0])
    P.stroke(p, [null, null, null, 1], 1.15 * u)
    cut(k, ...T(0.14, 0), ...T(0.4, 0.03), ...T(0.72, 0.01), 1.1 * u)
    cut(k, ...T(0.16, 0.03), ...T(0.35, 0.1), ...T(0.55, 0.1), 0.9 * u)
  }
  P.ink(k, 0.8)
  const c = new Path2D()
  c.arc(x, y, R * 0.15, 0, TAU)
  P.fill(c, [1, 0.25, 0, 0])
  P.stroke(c, [null, null, null, 1], u)
  for (let i = 0; i < 5; i++) {
    const a = rot + ((i + 0.5) / 5) * TAU,
      s = new Path2D(),
      q = new Path2D()
    s.moveTo(x, y)
    s.lineTo(x + Math.cos(a) * R * 0.42, y + Math.sin(a) * R * 0.42)
    P.stroke(s, [null, null, null, 1], u)
    q.ellipse(x + Math.cos(a) * R * 0.46, y + Math.sin(a) * R * 0.46, R * 0.11, R * 0.05, a, 0, TAU)
    P.fill(q, [1, 0.3, 0, 0])
    P.stroke(q, [null, null, null, 1], 0.8 * u)
  }
}
export function branch(P, o) {
  // pts: 三次貝茲
  const [a, b, c, d] = o.pts,
    r = rng(o.seed),
    u = o.u,
    B = (t) => {
      const m = 1 - t
      return [0, 1].map((i) => m ** 3 * a[i] + 3 * m * m * t * b[i] + 3 * m * t * t * c[i] + t ** 3 * d[i])
    },
    A = (t) => {
      const p = B(t - 0.01),
        q = B(t + 0.01)
      return Math.atan2(q[1] - p[1], q[0] - p[0])
    }
  const nodes = Array.from({ length: o.nodes }, (_, i) => o.from + ((i + 0.15) / o.nodes) * (1 - o.from))
  const lv = (t, i, side) => {
    const [x, y] = B(t),
      k = 1 - (0.42 * i) / o.nodes,
      L = o.leaf * k * (0.88 + r() * 0.26)
    leaf(
      P,
      x,
      y,
      A(t) + side * (o.spread + r() * 0.3),
      L,
      L * (0.2 + r() * 0.035),
      -side * (0.25 + r() * 0.5),
      u,
      { rust: o.rust && r() < 0.4, deep: o.deep, veins: o.veins, hatch: o.hatch },
    )
  }
  nodes.forEach((t, i) => lv(t, i, -1))
  const st = new Path2D()
  st.moveTo(...a)
  st.bezierCurveTo(...b, ...c, ...d)
  P.stroke(st, [0.6, 0.4, 0.5, 1], 8.5 * u)
  P.stroke(st, [0.75, 0.35, 0.25, 0], 5.6 * u)
  const tk = new Path2D()
  for (let t = 0.01; t < 1; t += 0.008) {
    const [x, y] = B(t),
      n = A(t) + Math.PI / 2
    cut(
      tk,
      x + Math.cos(n) * 3.4 * u,
      y + Math.sin(n) * 3.4 * u,
      x,
      y,
      x - Math.cos(n) * (r() * 3 - 1) * u,
      y - Math.sin(n) * (r() * 3 - 1) * u,
      1.2 * u,
    )
  }
  P.ink(tk, 0.9)
  {
    const t = 0.985,
      [x, y] = B(t)
    leaf(P, x, y, A(t) - 0.3, o.leaf * 0.56, o.leaf * 0.1, 0.3, u, { deep: o.deep, veins: 7, hatch: 3 })
    leaf(P, x, y, A(t) + 0.35, o.leaf * 0.46, o.leaf * 0.08, -0.2, u, { deep: o.deep, veins: 7, hatch: 3 })
  }
  nodes.forEach((t, i) => {
    if ((i + (o.phase || 0)) % 2 === 0) lv(t, i, 1)
  })
  nodes.forEach((t, i) => {
    const [x, y] = B(t),
      n = A(t),
      R = o.fruit * (1 - (0.3 * i) / o.nodes)
    const list = []
    const cnt = Math.round(o.count * (0.8 + r() * 0.5))
    for (let j = 0; j < cnt; j++) {
      const q = (j / cnt) * TAU + r() * 0.5,
        rad = R * (j ? 1.05 + r() * 0.75 : 0.1)
      list.push([x + Math.cos(q) * rad * 1.15, y + Math.sin(q) * rad * 0.95 + R * 0.35, q])
    }
    list
      .sort((m, n) => m[1] - n[1])
      .forEach(([cx, cy, q]) =>
        cherry(P, cx, cy, R * (0.86 + r() * 0.2), Math.atan2(cy - y + R * 0.3, cx - x), o.ripe(r, i), u),
      )
    if (o.flowers && (i + 1) % o.flowers === 0)
      for (let j = 0; j < 3; j++) {
        const q = n - 1.5 + j * 1.3 + r() * 0.4
        flower(P, x + Math.cos(q) * R * 1.9, y + Math.sin(q) * R * 1.9, R * (1.35 + r() * 0.35), r() * 6, u)
      }
    if ((i + (o.phase || 0)) % 2 === 1) lv(t, i, 1)
  })
}
