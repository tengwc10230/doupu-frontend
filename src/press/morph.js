import { clamp } from './ink.js'

/* 字形變形：先算出每一點離筆畫邊緣多遠，再把兩個字的距離慢慢調過去。
   筆畫會像墨一樣收攏、相連、再長成新的字。 */

const FAR = 1e10

/** 一維的平方距離（Felzenszwalb 的拋物線包絡），結果寫回 grid */
function pass(grid, offset, stride, n, f, v, z) {
  for (let q = 0; q < n; q++) f[q] = grid[offset + q * stride]
  let k = 0
  v[0] = 0
  z[0] = -Infinity
  z[1] = Infinity
  for (let q = 1; q < n; q++) {
    let s
    do {
      const r = v[k]
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2
    } while (s <= z[k] && --k > -1)
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = Infinity
  }
  for (let q = 0, j = 0; q < n; q++) {
    while (z[j + 1] < q) j++
    grid[offset + q * stride] = f[v[j]] + (q - v[j]) ** 2
  }
}
function spread(grid, w, h) {
  const n = Math.max(w, h)
  const [f, v, z] = [new Float64Array(n), new Uint16Array(n), new Float64Array(n + 1)]
  for (let x = 0; x < w; x++) pass(grid, x, w, h, f, v, z)
  for (let y = 0; y < h; y++) pass(grid, y * w, 1, w, f, v, z)
}

/** 濃淡（0–255）→ 到邊緣的距離，字裡面是正的，最遠只算到 reach */
export function distance(alpha, w, h, reach) {
  const outside = new Float64Array(w * h)
  const inside = new Float64Array(w * h)
  alpha.forEach((v, i) => {
    const a = v / 255
    outside[i] = a === 1 ? 0 : a === 0 ? FAR : Math.max(0, 0.5 - a) ** 2
    inside[i] = a === 0 ? 0 : a === 1 ? FAR : Math.max(0, a - 0.5) ** 2
  })
  spread(outside, w, h)
  spread(inside, w, h)
  return Float32Array.from(outside, (d, i) => {
    const out = Math.sqrt(d)
    const into = Math.sqrt(inside[i])
    // 剛好整格的邊，兩邊都是 1，各退半格
    return clamp(into > 0 && out === 0 ? into - 0.5 : into === 0 ? 0.5 - out : into - out, -reach, reach)
  })
}

const inout = (t) => t * t * (3 - 2 * t)
const LAG = 0.7 // 右邊先變，最左邊晚這麼多

/** 變到 k（0 舊字、1 新字）時的樣子，寫進 rgba 的透明度 */
export function blend(from, to, w, k, rgba) {
  const at = Array.from({ length: w }, (_, x) => inout(clamp(k * (1 + LAG) - LAG * (1 - (x + 0.5) / w))))
  const reach = from.reduce((m, v) => Math.max(m, Math.abs(v)), 1)
  // 中途兩個字都不在的地方會空掉，讓筆畫先胖起來接住
  const swell = at.map((t) => Math.sin(t * Math.PI) * reach * SWELL)
  for (let i = 0; i < from.length; i++) {
    const x = i % w
    const t = at[x]
    rgba[i * 4 + 3] = clamp(from[i] + (to[i] - from[i]) * t + swell[x] + 0.5) * 255
  }
  return rgba
}
const SWELL = 0.28
