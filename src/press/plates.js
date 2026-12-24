import { INKS, Press, rng } from './ink.js'
import { cloud, ridge, shrubs, sky, smoke, water } from './scenery.js'
import { branch, cherry, flower, leaf } from './botany.js'
import { pickMotifs } from './flavors.js'
import { HANGING, drawMotif } from './motifs.js'
import { TITLE, layoutTitle, titleRegion } from './title.js'
import { HERO_MOUNTAIN, mountainOf } from './origins.js'

/* 圖版四層：山形＝產地、天色＝烘焙度、天空刻線＝處理法、枝頭＝風味。
   前景的主角、配角是風味描述裡的東西（草莓、花生……）。
   這些只由商品資料決定；構圖（枝條走向、日、雲、水、山脊）由商品 id 決定。 */

const top = (h, to, stops) => ({ g: [0, 0, 0, h * to], s: stops })

const TIME = {
  light: {
    sky: (h) => [
      top(h, 0.62, [
        [0, 0.05],
        [1, 0.75],
      ]),
      top(h, 0.6, [
        [0, 0.02],
        [0.55, 0.16],
        [1, 0.42],
      ]),
      top(h, 0.4, [
        [0, 0.5],
        [1, 0],
      ]),
      0,
    ],
    sun: [0.9, 0.75, 0, 0],
    line: 0.5,
    far: 0.3,
  },
  medium: {
    sky: (h) => [
      top(h, 0.6, [
        [0, 0.95],
        [1, 0.7],
      ]),
      top(h, 0.6, [
        [0, 0.8],
        [0.5, 0.42],
        [1, 0.05],
      ]),
      0,
      0,
    ],
    sun: [0.25, 0, 0, 0],
    line: 0.62,
    far: 0.42,
  },
  dark: {
    sky: (h) => [
      top(h, 0.6, [
        [0, 0.1],
        [1, 0.55],
      ]),
      top(h, 0.6, [
        [0, 0.25],
        [0.6, 0.4],
        [1, 0.75],
      ]),
      top(h, 0.62, [
        [0, 1],
        [0.6, 0.8],
        [1, 0.2],
      ]),
      0,
    ],
    sun: [0.42, 0, 0, 0],
    line: 0.95,
    far: 0.7,
    night: true,
  },
}

const FRUIT = {
  floral_fruity: { count: 3, flowers: 1, ripe: (q) => (q() < 0.75 ? 0.9 : 0.5), fruit: 11.5 },
  caramel_sweet: { count: 6, ripe: (q) => (q() < 0.8 ? 0.9 : 0.45), fruit: 14 },
  nutty_cocoa: { count: 5, ripe: (q) => (q() < 0.75 ? 1.2 : 0.2), fruit: 13, rust: true },
}

/* 枝條姿態。pts 是三次貝茲（左右翻面前），sun 是日可以出現的範圍，避開枝葉。
   cast 是有風味物時的擺法：主角、配角的 [x, y, 半徑]，枝條退到旁邊。沒有風味物就用大枝條。 */
const POSES = [
  {
    name: '斜上',
    cast: {
      hero: [0.67, 0.71, 0.33],
      second: [0.19, 0.86, 0.175],
      sprigs: [
        {
          pts: [
            [-0.06, 0.74],
            [0.08, 0.7],
            [0.2, 0.64],
            [0.36, 0.5],
          ],
          nodes: 2,
          leaf: 0.24,
        },
      ],
    },
    sun: [
      [0.2, 0.6],
      [0.16, 0.28],
    ],
    sprigs: [
      {
        pts: [
          [-0.06, 0.97],
          [0.22, 0.84],
          [0.45, 0.8],
          [0.8, 0.56],
        ],
        nodes: 3,
        leaf: 0.38,
      },
    ],
  },
  {
    name: '垂枝',
    cast: {
      hero: [0.36, 0.72, 0.34],
      hanging: [0.3, 0.33, 0.3],
      second: [0.79, 0.83, 0.2],
      sprigs: [
        {
          pts: [
            [-0.06, 0.07],
            [0.12, 0.04],
            [0.3, 0.07],
            [0.48, 0.15],
          ],
          nodes: 2,
          leaf: 0.25,
        },
      ],
    },
    sun: [
      [0.62, 0.8],
      [0.3, 0.36],
    ],
    sprigs: [
      {
        pts: [
          [-0.06, 0.07],
          [0.2, 0.05],
          [0.45, 0.1],
          [0.72, 0.2],
        ],
        nodes: 3,
        leaf: 0.31,
      },
    ],
  },
  {
    name: '臥枝',
    cast: {
      hero: [0.44, 0.67, 0.34],
      second: [0.84, 0.86, 0.175],
      sprigs: [
        {
          pts: [
            [1.06, 0.72],
            [0.98, 0.64],
            [0.92, 0.52],
            [0.88, 0.38],
          ],
          nodes: 2,
          leaf: 0.23,
        },
      ],
    },
    sun: [
      [0.24, 0.78],
      [0.15, 0.3],
    ],
    sprigs: [
      {
        pts: [
          [-0.06, 0.8],
          [0.25, 0.93],
          [0.6, 0.95],
          [0.96, 0.8],
        ],
        nodes: 4,
        leaf: 0.33,
      },
    ],
  },
  {
    name: '直立',
    cast: {
      hero: [0.64, 0.74, 0.32],
      second: [0.21, 0.87, 0.18],
      sprigs: [
        {
          pts: [
            [0.12, 1.07],
            [0.08, 0.85],
            [0.13, 0.62],
            [0.1, 0.4],
          ],
          nodes: 3,
          leaf: 0.23,
        },
      ],
    },
    sun: [
      [0.56, 0.8],
      [0.15, 0.26],
    ],
    sprigs: [
      {
        pts: [
          [0.26, 1.07],
          [0.2, 0.85],
          [0.27, 0.6],
          [0.2, 0.32],
        ],
        nodes: 4,
        leaf: 0.34,
      },
    ],
  },
  {
    name: '對生',
    cast: {
      hero: [0.58, 0.71, 0.32],
      second: [0.17, 0.87, 0.17],
      sprigs: [
        {
          pts: [
            [1.06, 0.98],
            [0.98, 0.9],
            [0.9, 0.78],
            [0.86, 0.6],
          ],
          nodes: 2,
          leaf: 0.25,
        },
      ],
    },
    sun: [
      [0.3, 0.7],
      [0.14, 0.24],
    ],
    sprigs: [
      {
        pts: [
          [-0.06, 0.8],
          [0.08, 0.8],
          [0.22, 0.74],
          [0.36, 0.62],
        ],
        nodes: 2,
        leaf: 0.31,
      },
      {
        pts: [
          [1.06, 1.0],
          [0.92, 0.95],
          [0.74, 0.92],
          [0.56, 0.8],
        ],
        nodes: 2,
        leaf: 0.33,
      },
    ],
  },
]

const GOLDEN = 0.6180339887
const frac = (x) => x - Math.floor(x)

/**
 * 由商品決定構圖。id 相鄰的豆子姿態一定不同；同姿態、同翻面的兩支（id 差 10 的倍數），
 * 日、雲、水位和山脊仍由黃金比例錯開。
 */
export function planPlate({ id }) {
  const pose = POSES[id % POSES.length]
  const t = (k) => frac(id * GOLDEN + k * 0.377)
  const range = ([a, b], v) => a + (b - a) * v
  const flip = Math.floor(id / POSES.length) % 2 === 1
  const x = range(pose.sun[0], t(0))
  return {
    pose: pose.name,
    sprigs: pose.sprigs,
    cast: pose.cast,
    flip,
    sun: [flip ? 1 - x : x, range(pose.sun[1], t(1))],
    sunSize: 0.88 + t(2) * 0.36,
    ridge: [t(3), t(4), t(5)],
    // 近景、中景、遠景：主角的大小
    zoom: [1, 1.18, 0.9][Math.floor(id / POSES.length) % 3],
    mirror: Math.floor(id / 3) % 2 === 1,
    waterline: 0.76 + t(6) * 0.09,
    clouds: Math.floor(t(7) * 3),
    seed: 101 + id * 37,
  }
}

export function drawBean(bean, w, h, scale) {
  const plan = planPlate(bean)
  const time = TIME[bean.roast]
  const fruit = FRUIT[bean.flavor]
  const mount = mountainOf(bean.country, plan.ridge, plan.mirror)
  const { seed } = plan
  const r = rng(seed)
  // 直幅以寬為準、橫幅以高為準，線條粗細才不會走樣
  const m = Math.min(w, h * 0.86)
  const u = m / 340
  const night = time.night ? 0.3 : 0
  const wet = bean.process === 'washed'
  const P = new Press(w, h, scale, INKS[bean.flavor])

  const sun = [
    w * plan.sun[0],
    h * plan.sun[1],
    m * (bean.process === 'natural' ? 0.13 : 0.088) * plan.sunSize,
  ]
  sky(P, {
    tones: time.sky(h),
    sun,
    sunTone: time.sun,
    process: bean.process,
    line: time.line,
    night: time.night,
    u: u * 0.85,
    seed,
  })
  for (let i = 0; i < plan.clouds; i++) {
    const left = i ? plan.sun[0] >= 0.5 : plan.sun[0] < 0.5
    cloud(
      P,
      w * (left ? 0.5 + r() * 0.1 : 0.04 + r() * 0.1),
      h * (0.1 + i * 0.12 + r() * 0.13),
      w * (0.3 + r() * 0.14),
      u * 0.9,
      seed + i,
    )
  }

  const base = h * 0.56
  const amp = h * 0.27
  ridge(P, {
    join: 1,
    y0: h * 0.5,
    amp: h * 0.1,
    f: (x) => 0.5 + 0.3 * Math.sin(x * 7 + seed),
    n: 0.5,
    seed: seed + 1,
    u: u * 0.7,
    hatch: 0.5,
    line: 0.5,
    tones: [
      0.1,
      time.night ? 0.25 : 0.2,
      {
        g: [0, h * 0.4, 0, h * 0.56],
        s: [
          [0, time.far],
          [1, 0.06],
        ],
      },
      0,
    ],
  })
  if (mount.smoke != null) {
    smoke(P, w * mount.smoke, base - amp * mount.f(mount.smoke) * 0.97, u * 0.8, mount.smoke > 0.52 ? -1 : 1)
  }
  ridge(P, {
    join: 1,
    y0: base,
    amp,
    f: mount.f,
    n: mount.n,
    snow: mount.snow,
    seed: seed + 2,
    u: u * 0.85,
    hatch: 1,
    tones: [
      {
        g: [0, base - amp, 0, base],
        s: [
          [0, 0],
          [1, 0.34],
        ],
      },
      time.night
        ? 0.15
        : {
            g: [0, base - amp, 0, base],
            s: [
              [0, 0.35],
              [1, 0.02],
            ],
          },
      {
        g: [0, base - amp, 0, base + h * 0.06],
        s: [
          [0, 0.8],
          [1, 0.22 + night],
        ],
      },
      0,
    ],
  })
  const hill = ridge(P, {
    join: 1,
    y0: h * 0.63,
    amp: h * 0.06,
    f: (x) => Math.sin(x * 5 + seed * 1.7) * 0.6,
    n: 0.3,
    seed: seed + 3,
    u: u * 0.8,
    hatch: 0.3,
    tones: [0.62, 0, 0.16 + night, 0],
  })
  const shore = wet ? h * plan.waterline : h
  shrubs(P, hill, {
    u: u * 0.92,
    seed,
    bottom: shore,
    tones: [0.8, 0, 0.3 + night, 0],
    dark: [null, null, 0.72 + night, null],
  })
  if (wet) water(P, shore, u, seed, time.night)

  const X = (v) => w * (plan.flip ? 1 - v : v)
  const motifs = pickMotifs(bean.notes)
  const sprigs = motifs.length ? plan.cast.sprigs : plan.sprigs
  sprigs.forEach((s, i) => {
    const lift = (r() - 0.5) * 0.08
    branch(P, {
      ...fruit,
      seed: seed + i * 11,
      u: u * 0.85,
      fruit: fruit.fruit * u,
      nodes: s.nodes,
      from: 0.16,
      pts: s.pts.map(([x, y], j) => [X(x), h * (y + (j % 2 ? lift : -lift * 0.6))]),
      leaf: m * (s.leaf + (r() - 0.5) * 0.04),
      spread: 0.72,
      phase: (seed + i) % 2,
      deep: time.night ? 0.14 : 0,
      veins: 7 + (seed % 3),
      hatch: 4,
    })
  })
  const [star, extra] = motifs
  if (star) {
    const { hero, second, hanging } = plan.cast
    const [x, y, size] = (HANGING.has(star.kind) && hanging) || hero
    drawMotif(P, star, X(x), h * y + m * (plan.zoom - 1) * 0.25, m * size * plan.zoom, u)
    if (extra) drawMotif(P, extra, X(second[0]), h * second[1], m * second[2], u)
  }
  return P.finish()
}

/** 小縮圖：同樣四層，但只留一座山、一顆日、一片葉、一樣風味物，線條加粗 */
export function drawThumb(bean, w, h, scale) {
  const plan = planPlate(bean)
  const time = TIME[bean.roast]
  const mount = mountainOf(bean.country, plan.ridge, plan.mirror)
  const P = new Press(w, h, scale, INKS[bean.flavor])
  const u = w / 64
  const X = (v) => w * (plan.flip ? 1 - v : v)
  const side = plan.flip ? -1 : 1
  sky(P, {
    tones: time.sky(h * 1.25),
    sun: [X(0.7), h * 0.24, w * 0.12],
    sunTone: time.sun,
    process: bean.process,
    line: time.line,
    night: false,
    u: u * 0.95,
    seed: plan.seed,
  })
  const base = h * 0.7
  const amp = h * 0.44
  ridge(P, {
    y0: base,
    amp,
    f: mount.f,
    n: 0,
    seed: 1,
    u: u * 0.8,
    hatch: 0,
    snow: mount.snow,
    tones: [
      0.2,
      0,
      {
        g: [0, base - amp, 0, base],
        s: [
          [0, 0.95],
          [1, 0.4],
        ],
      },
      0,
    ],
  })
  ridge(P, { y0: h * 0.76, amp: h * 0.04, f: () => 0, n: 0, seed: 2, u, hatch: 0, tones: [0.9, 0, 0.3, 0] })
  leaf(P, X(-0.04), h, side > 0 ? -0.42 : Math.PI + 0.42, w * 0.86, w * 0.2, -0.3 * side, u * 0.8, {
    veins: 4,
    hatch: 1,
    deep: 0.1,
  })
  const [hero] = pickMotifs(bean.notes)
  if (hero) {
    drawMotif(P, hero, X(0.52), h * 0.65, w * 0.38, u * 0.75)
  } else if (bean.flavor === 'floral_fruity') {
    flower(P, X(0.36), h * 0.72, w * 0.24, 0.4, u * 0.8)
    cherry(P, X(0.18), h * 0.87, w * 0.11, 0.5, 0.9, u * 0.8)
  } else {
    const sweet = bean.flavor === 'caramel_sweet'
    const at = sweet
      ? [
          [0.2, 0.7],
          [0.42, 0.76],
          [0.26, 0.88],
        ]
      : [
          [0.22, 0.78],
          [0.44, 0.82],
        ]
    at.forEach(([x, y], i) => cherry(P, X(x), h * y, w * 0.13, 0.5 + i, sweet ? 0.9 : 1.2, u * 0.8))
  }
  return P.finish()
}

export function drawHero(w, h, scale, title = '豆譜') {
  const P = new Press(w, h, scale, INKS.base)
  const wide = w > h * 1.15
  // 直幅的枝葉不能長到蓋住書名
  const m = Math.min(w, h * 0.64)
  const u = wide ? h / 720 : m / 350
  const asp = wide ? 2 : 0.9
  sky(P, {
    tones: [
      top(h, 0.66, [
        [0, 0.75],
        [1, 0.95],
      ]),
      top(h, 0.66, [
        [0, 1],
        [0.45, 0.82],
        [1, 0.12],
      ]),
      top(h, 0.25, [
        [0, 0.28],
        [1, 0],
      ]),
      0,
    ],
    sun: wide ? [w * 0.52, h * 0.3, h * 0.1] : [w * 0.27, h * 0.2, w * 0.12],
    sunTone: [0.5, 0, 0, 0],
    process: 'washed',
    line: 0.82,
    u,
    seed: 3,
  })
  const y1 = h * (wide ? 0.66 : 0.6)
  const amp = h * (wide ? 0.36 : 0.24)
  ridge(P, {
    asp,
    y0: h * (wide ? 0.56 : 0.52),
    amp: h * 0.12,
    f: (x) => 0.5 + 0.3 * Math.sin(x * 9 + 2),
    n: 0.55,
    seed: 21,
    u: u * 0.9,
    hatch: 0.6,
    line: 0.55,
    tones: [
      0.35,
      0.3,
      {
        g: [0, h * 0.42, 0, h * 0.6],
        s: [
          [0, 0.4],
          [1, 0.04],
        ],
      },
      0,
    ],
  })
  // 直幅的煙往左飄，避開書名
  smoke(P, w * (wide ? 0.36 : 0.3), y1 - amp * 0.98, u * (wide ? 1.25 : 0.8), wide ? 1 : -1)
  const slope = (stops, pad = 0) => ({ g: [0, y1 - amp, 0, y1 + pad], s: stops })
  ridge(P, {
    asp,
    y0: y1,
    amp,
    f: wide ? HERO_MOUNTAIN.wide : HERO_MOUNTAIN.tall,
    n: 0.036,
    seed: 22,
    u: u * 1.15,
    hatch: 1.5,
    tones: [
      slope([
        [0, 0],
        [1, 0.6],
      ]),
      slope([
        [0, 0.4],
        [1, 0.04],
      ]),
      slope(
        [
          [0, 0.95],
          [1, 0.2],
        ],
        h * 0.05,
      ),
      0,
    ],
  })
  const hill = ridge(P, {
    asp,
    y0: h * (wide ? 0.74 : 0.67),
    amp: h * 0.07,
    f: (x) => Math.sin(x * (wide ? 8 : 4) + 1) * 0.6,
    n: 0.3,
    seed: 23,
    u,
    hatch: 0.3,
    tones: [0.85, 0.02, 0.12, 0],
  })
  shrubs(P, hill, {
    u: u * 1.15,
    seed: 5,
    bottom: h,
    tones: [0.95, 0, 0.26, 0],
    dark: [null, null, 0.7, null],
  })

  // 書名是挖空的紙：沒有上墨，靠四周的墨現形
  // title 是 'none' 不挖字、'all' 整塊挖空，兩份給「抽」換字用
  if (title === 'all') {
    const all = new Path2D()
    all.rect(...titleRegion(w, h))
    P.knock(all)
  } else if (title !== 'none') {
    for (const { ch, x, y, size } of layoutTitle(title, w, h)) {
      const path = new Path2D()
      path.addPath(new Path2D(TITLE[ch]), { a: size / 1000, d: size / 1000, e: x, f: y })
      P.knock(path)
    }
  }

  const shared = {
    ripe: (q) => {
      const v = q()
      return v < 0.74 ? 0.9 : v < 0.9 ? 0.5 : 0.1
    },
    seed: 44,
    from: 0.1,
    spread: 0.75,
    flowers: 2,
  }
  const pts = (list) => list.map(([x, y]) => [w * x, h * y])
  if (wide) {
    branch(P, {
      ...shared,
      u: u * 1.05,
      count: 7,
      fruit: h * 0.034,
      nodes: 5,
      leaf: h * 0.43,
      veins: 10,
      hatch: 7,
      pts: pts([
        [-0.02, 0.5],
        [0.14, 0.72],
        [0.36, 0.92],
        [0.66, 0.74],
      ]),
    })
  } else {
    branch(P, {
      ...shared,
      u,
      count: 6,
      fruit: m * 0.046,
      nodes: 4,
      leaf: m * 0.38,
      veins: 8,
      hatch: 5,
      pts: pts([
        [-0.06, 0.72],
        [0.16, 0.88],
        [0.42, 0.97],
        [0.8, 0.88],
      ]),
    })
  }
  return P.finish()
}

/** 商品頁圖說的小版：一次只示範一層 */
export function drawKey(kind, value, w, h, scale) {
  const P = new Press(w, h, scale, INKS.base)
  const u = h / 150
  const sun = [w * 0.5, h * 0.5, h * 0.17]
  const plain = (tones) =>
    sky(P, { tones, sun: [-99, -99, 1], sunTone: [0, 0, 0, 0], process: 'washed', line: 0, u, seed: 1 })
  if (kind === 'roast') {
    const t = TIME[value]
    sky(P, {
      tones: t.sky(h * 1.5),
      sun,
      sunTone: t.sun,
      process: 'washed',
      line: t.line,
      night: t.night,
      u: u * 0.8,
      seed: 2,
    })
  } else if (kind === 'process') {
    sky(P, {
      tones: [0.75, 0, 0, 0],
      sun,
      sunTone: [0, 0.95, 0, 0],
      process: value,
      line: 0.95,
      u: u * 1.1,
      seed: 2,
    })
  } else if (kind === 'origin') {
    const m = mountainOf(value)
    plain([0.12, 0, 0.16, 0])
    if (m.smoke != null) smoke(P, w * m.smoke, h * (0.95 - 0.72 * m.f(m.smoke) * 0.97), u * 0.8)
    ridge(P, {
      y0: h * 0.95,
      amp: h * 0.72,
      f: m.f,
      n: m.n,
      snow: m.snow,
      seed: 9,
      u: u * 1.1,
      hatch: 1,
      tones: [
        0.4,
        0,
        {
          g: [0, h * 0.2, 0, h],
          s: [
            [0, 0.95],
            [1, 0.35],
          ],
        },
        0,
      ],
    })
  } else {
    plain([0.2, 0, 0.05, 0])
    const f = FRUIT[value]
    const wide = w > h
    branch(P, {
      ...f,
      count: f.count + (wide ? 1 : -1),
      seed: 12,
      u: w / 200,
      fruit: (f.fruit * w) / 210,
      pts: [
        [-0.05, 0.7],
        [0.3, 0.45],
        [0.6, 0.5],
        [1.12, 0.42],
      ].map(([x, y]) => [w * x, h * y]),
      nodes: wide ? 3 : 2,
      from: 0.16,
      leaf: Math.max(w * 0.33, h * 0.42),
      spread: 0.8,
      veins: 6,
      hatch: 4,
    })
  }
  return P.finish()
}
