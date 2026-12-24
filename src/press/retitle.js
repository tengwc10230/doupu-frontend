import { makeCanvas } from './ink.js'
import { blend, distance } from './morph.js'
import { order } from './studio.js'
import { copy, composite, crossfade } from './sheet.js'
import { FACE, drawGlyph, layoutTitle, titleRegion } from './title.js'

/* 首頁大字換成別的名字。大字是「沒上墨的紙」，所以只要兩份版：完全沒有字的、整塊挖空的，
   照字形決定哪裡用哪一份。枝葉一樣蓋在字前面。 */

const FINE = 340 // 變形時的格數上限（長邊），完成後換成原解析度
const EDGE = 4 // 版沒套準會露出幾像素的邊，拼回去時不取

export class Retitle {
  constructor(sheet, name) {
    this.sheet = sheet
    this.name = name
  }

  /** 準備兩份底版；大圖換尺寸後要再叫一次 */
  async load({ w, h, scale }) {
    this.ready = false
    const crop = titleRegion(w, h).map((v) => Math.round(v * scale))
    crop[2] = Math.min(crop[2], Math.round(w * scale) - crop[0])
    crop[3] = Math.min(crop[3], Math.round(h * scale) - crop[1])
    const job = { type: 'hero', w, h, scale, separate: true, crop }
    const [plain, bare] = await Promise.all([
      order({ ...job, title: 'none' }),
      order({ ...job, title: 'all' }),
    ])
    Object.assign(this, { w, h, scale, crop, plain, bare, ready: true })
  }

  /** 名字的形狀：白底透明、字不透明。ratio 是相對成品的縮小倍數 */
  mask(name, ratio = 1) {
    const [x, y, cw, ch] = this.crop
    const c = makeCanvas(Math.ceil(cw * ratio), Math.ceil(ch * ratio))
    const g = c.getContext('2d', { willReadFrequently: ratio < 1 })
    g.scale(ratio, ratio)
    g.translate(-x, -y)
    g.scale(this.scale, this.scale)
    for (const glyph of layoutTitle(name, this.w, this.h)) drawGlyph(g, glyph)
    return c
  }

  /** 四塊版都換上這個名字，下次畫就是新的 */
  apply(name) {
    const [x, y, w, h] = this.crop
    const mask = this.mask(name)
    const cut = makeCanvas(w, h)
    const c = cut.getContext('2d')
    this.sheet.plates = this.sheet.plates.map((plate, i) => {
      c.globalCompositeOperation = 'copy'
      c.drawImage(mask, 0, 0)
      c.globalCompositeOperation = 'source-in'
      c.drawImage(this.bare[i], 0, 0)
      const own = plate.getContext ? plate : copy(plate)
      if (own !== plate) plate.close?.()
      const g = own.getContext('2d')
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.drawImage(this.plain[i], x, y)
      g.drawImage(cut, x, y)
      return own
    })
    this.name = name
  }

  /** 從現在的名字慢慢變成 name */
  async morph(name, ms) {
    const { sheet, scale } = this
    await document.fonts?.load(`900 100px ${FACE}`, name).catch(() => {})
    if (!this.ready) return
    sheet.settle()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.apply(name)
      return sheet.settle()
    }
    const id = ++sheet.run
    const [x, y, w, h] = this.crop
    const ratio = FINE / Math.max(w, h)
    const small = this.mask(name, ratio)
    const [sw, sh] = [small.width, small.height]
    const field = (mask) => {
      const { data } = mask.getContext('2d').getImageData(0, 0, sw, sh)
      return distance(
        Uint8ClampedArray.from({ length: sw * sh }, (_, i) => data[i * 4 + 3]),
        sw,
        sh,
        FINE * 0.03,
      )
    }
    const from = field(this.mask(this.name, ratio))
    const to = field(small)
    const ink = small.getContext('2d')
    ink.setTransform(1, 0, 0, 1, 0, 0)
    const pixels = ink.createImageData(sw, sh)

    // 客人抽掉的色版，變形時也不要出現
    const flat = (plates) => composite(plates, scale, sheet.rest, sheet.goal)
    const [plain, bare] = [flat(this.plain), flat(this.bare)]
    const cut = makeCanvas(w, h)
    const c = cut.getContext('2d')
    c.imageSmoothingQuality = 'high'
    const screen = sheet.ctx
    const P = sheet.pad * scale
    const e = Math.ceil(EDGE * scale)
    const paste = (img) => screen.drawImage(img, e, 0, w - e, h, P + x + e, P + y, w - e, h)
    const done = await sheet.animate(
      ms,
      (k) => {
        blend(from, to, sw, k, pixels.data)
        ink.putImageData(pixels, 0, 0)
        c.globalCompositeOperation = 'copy'
        c.drawImage(small, 0, 0, w, h)
        c.globalCompositeOperation = 'source-in'
        c.drawImage(bare, 0, 0)
        screen.globalCompositeOperation = 'source-over'
        paste(plain)
        paste(cut)
      },
      id,
    )
    this.apply(name)
    if (!done) return
    const last = copy(sheet.canvas)
    sheet.settle()
    const now = sheet.run
    crossfade(sheet.canvas, last, 260, () => now === sheet.run)
  }
}
