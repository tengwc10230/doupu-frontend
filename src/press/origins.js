import { clamp, rng, smooth } from './ink.js'

/* 山形就是產地。每個國家給一種輪廓；v 是同國不同豆的小變化（0–1），讓山脊不會疊在一起。 */

const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2))
const cone = (x, c, w) => Math.pow(clamp(1 - Math.abs(x - c) / w), 1.75)
const spire = (x, c, w) => Math.pow(clamp(1 - Math.abs(x - c) / w), 1.1)
const mesa = (x, a, b, s = 0.09) => smooth(a, a + s, x) * (1 - smooth(b - s, b, x))
const tower = (x, c, w) => Math.pow(clamp(1 - Math.abs(x - c) / w), 0.42)

const ORIGINS = {
  // 高原上的桌山
  衣索比亞: (v) => {
    const l = 0.08 + v[0] * 0.1
    const r = 0.44 + v[1] * 0.18
    return { f: (x) => 0.66 * mesa(x, l, r) + (0.3 + v[2] * 0.2) * mesa(x, r + 0.05, 0.99, 0.12), n: 0.05 }
  },
  // 肯亞山：碎裂的主峰帶雪
  肯亞: (v) => {
    const c = 0.36 + v[0] * 0.24
    return {
      f: (x) => 0.95 * cone(x, c, 0.5) + 0.42 * cone(x, c + 0.12, 0.16) + 0.2 * cone(x, c - 0.11, 0.1),
      n: 0.1,
      snow: 0.22,
    }
  },
  哥斯大黎加: (v) => ({
    f: (x) =>
      0.3 +
      0.34 * Math.abs(Math.sin(x * (8.2 + v[0] * 2) + v[1] * 3)) * (1 - 0.4 * x) +
      0.2 * bump(x, 0.3 + v[2] * 0.4, 0.2),
    n: 0.05,
  }),
  // 安地斯三峰
  哥倫比亞: (v) => {
    const c = 0.44 + v[0] * 0.14
    return {
      f: (x) =>
        0.62 * bump(x, c, 0.36) +
        (0.14 + v[1] * 0.16) * cone(x, c - 0.2, 0.15) +
        0.27 * cone(x, c + 0.02, 0.15) +
        (0.1 + v[2] * 0.18) * cone(x, c + 0.2, 0.13),
      n: 0.06,
      snow: 0.2,
    }
  },
  // 獨立的活火山
  瓜地馬拉: (v) => {
    const c = 0.36 + v[0] * 0.14
    return {
      f: (x) => 1.05 * cone(x, c, 0.5) + (0.35 + v[1] * 0.3) * cone(x, 0.86, 0.26),
      n: 0.018,
      smoke: c,
    }
  },
  // 低緩的塞拉多高原
  巴西: (v) => ({
    f: (x) =>
      0.2 +
      0.17 * mesa(x, 0.12 + v[0] * 0.2, 0.5 + v[1] * 0.18, 0.07) +
      0.12 * smooth(0.68, 0.74, x) +
      0.1 * bump(x, 0.1 + v[2] * 0.8, 0.12),
    n: 0.025,
  }),
  // 成對的火山
  印尼: (v) => {
    const c = 0.26 + v[0] * 0.08
    return { f: (x) => 0.88 * cone(x, c, 0.42) + (0.5 + v[1] * 0.2) * cone(x, 0.74, 0.32), n: 0.05, smoke: c }
  },
  // 巴魯火山：寬肩、頂上一道缺口
  巴拿馬: (v) => {
    const c = 0.46 + v[0] * 0.12
    return {
      f: (x) => 0.86 * bump(x, c, 0.24) - 0.2 * bump(x, c + 0.02, 0.05) + 0.18 * bump(x, 0.95, 0.14),
      n: 0.05,
    }
  },
  // 千丘之國
  盧安達: (v) => ({
    f: (x) =>
      0.22 + 0.24 * Math.abs(Math.sin(x * 11 + v[0] * 3)) + 0.22 * Math.abs(Math.sin(x * 4.6 + v[1] * 3)),
    n: 0.012,
  }),
  蒲隆地: (v) => ({
    f: (x) => 0.2 + 0.3 * Math.abs(Math.sin(x * 7 + v[0] * 3)) + 0.16 * smooth(0, 1, v[1] > 0.5 ? x : 1 - x),
    n: 0.02,
  }),
  // 吉力馬札羅：平頂帶雪
  坦尚尼亞: (v) => {
    const c = 0.44 + v[0] * 0.14
    return {
      f: (x) => Math.min(0.74, 1.12 * cone(x, c, 0.66)) + 0.24 * cone(x, c + 0.36, 0.14),
      n: 0.012,
      snow: 0.2,
    }
  },
  // 一階一階的梯田
  葉門: (v) => ({
    f: (x) => {
      const h = 0.95 * cone(x, 0.4 + v[0] * 0.2, 0.62) + 0.3 * cone(x, 0.92, 0.3)
      return Math.floor(h * 8) / 8 + 0.03
    },
    n: 0.008,
  }),
  // 馬丘比丘式的尖峰
  秘魯: (v) => {
    const c = 0.62 + v[0] * 0.12
    return {
      f: (x) => 0.98 * spire(x, c, 0.2) + 0.5 * spire(x, c - 0.3, 0.2) + 0.36 * spire(x, 0.1, 0.22) + 0.12,
      n: 0.06,
      snow: 0.16,
    }
  },
  // 玉山：稜線連綿、主峰尖
  台灣: (v) => {
    const c = 0.42 + v[0] * 0.18
    return {
      f: (x) =>
        0.4 * bump(x, 0.5, 0.42) +
        0.5 * spire(x, c, 0.17) +
        0.26 * spire(x, c - 0.2, 0.13) +
        0.3 * spire(x, c + 0.21, 0.14),
      n: 0.09,
    }
  },
  // 石灰岩峰林
  越南: (v) => ({
    f: (x) =>
      0.05 +
      0.66 * tower(x, 0.2 + v[0] * 0.08, 0.09) +
      0.42 * tower(x, 0.42 + v[1] * 0.06, 0.08) +
      0.78 * tower(x, 0.66 + v[2] * 0.06, 0.1) +
      0.36 * tower(x, 0.9, 0.07),
    n: 0.03,
  }),
  // 藍山：一層層長坡
  牙買加: (v) => ({ f: (x) => 0.72 * bump(x, 0.7 - v[0] * 0.3, 0.34) + 0.28 * bump(x, 0.12, 0.2), n: 0.035 }),
  薩爾瓦多: (v) => {
    const c = 0.54 + v[0] * 0.14
    return { f: (x) => Math.min(0.62, 0.98 * cone(x, c, 0.56)) + 0.46 * cone(x, 0.12, 0.26), n: 0.02 }
  },
  宏都拉斯: (v) => ({
    f: (x) => 0.34 + 0.2 * Math.sin(x * 5 + v[0] * 6) + 0.2 * spire(x, 0.3 + v[1] * 0.4, 0.2),
    n: 0.09,
  }),
  尼加拉瓜: (v) => {
    const c = 0.6 + v[0] * 0.1
    return { f: (x) => 0.8 * cone(x, c, 0.36) + 0.62 * cone(x, 0.18 + v[1] * 0.08, 0.3), n: 0.02, smoke: c }
  },
  墨西哥: (v) => {
    const c = 0.66 - v[0] * 0.12
    return { f: (x) => 1.0 * cone(x, c, 0.6) + 0.34 * mesa(x, 0.02, 0.34, 0.1), n: 0.03, snow: 0.18 }
  },
  印度: (v) => ({
    f: (x) => 0.56 * (1 - smooth(0.05 + v[0] * 0.3, 0.95, x)) + 0.12 * Math.abs(Math.sin(x * 9)),
    n: 0.05,
  }),
}

export const hash = (text) => {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619)
  return h >>> 0
}

/** 沒有專屬山形的產地：由國名長出一種固定的山，三到五個山頭，種類也由國名決定 */
function generic(country, v) {
  const r = rng(hash(country))
  const kinds = [cone, spire, bump, (x, c, w) => mesa(x, c - w * 0.6, c + w * 0.6, w * 0.4)]
  const peaks = Array.from({ length: 3 + ((r() * 3) | 0) }, (_, i) => ({
    kind: kinds[(r() * 4) | 0],
    at: 0.1 + r() * 0.8 + (v[0] - 0.5) * 0.12,
    width: 0.14 + r() * 0.24,
    height: (i ? 0.22 : 0.62) + r() * 0.24,
  }))
  const highest = (x) => Math.max(...peaks.map((p) => p.height * p.kind(x, p.at, p.width)))
  return { f: (x) => 0.1 + highest(x), n: 0.03 + r() * 0.05, snow: r() < 0.3 ? 0.18 : 0 }
}

// 同一個國家的另一種寫法
ORIGINS.祕魯 = ORIGINS.秘魯
ORIGINS.臺灣 = ORIGINS.台灣

export const hasOwnMountain = (country) => Object.hasOwn(ORIGINS, country)

export function mountainOf(country, v = [0.5, 0.5, 0.5], flip = false) {
  const m = hasOwnMountain(country) ? ORIGINS[country](v) : generic(country, v)
  if (!flip) return m
  return { ...m, f: (x) => m.f(1 - x), smoke: m.smoke == null ? undefined : 1 - m.smoke }
}

export const HERO_MOUNTAIN = {
  wide: (x) =>
    cone(x, 0.36, 0.3) + 0.5 * bump(x, 0.1, 0.12) + 0.62 * cone(x, 0.68, 0.28) + 0.3 * bump(x, 0.95, 0.12),
  tall: (x) => cone(x, 0.3, 0.55) + 0.5 * cone(x, 0.95, 0.5),
}
