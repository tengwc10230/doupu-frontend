import { drawBean, drawHero, drawKey, drawThumb } from './plates.js'
import { composite } from './sheet.js'
import { makeCanvas } from './ink.js'

const DRAW = {
  bean: (j) => drawBean(j.bean, j.w, j.h, j.scale),
  thumb: (j) => drawThumb(j.bean, j.w, j.h, j.scale),
  hero: (j) => drawHero(j.w, j.h, j.scale, j.title),
  key: (j) => drawKey(j.kind, j.value, j.w, j.h, j.scale),
}

function cropped(plate, [x, y, w, h]) {
  const c = makeCanvas(w, h)
  c.getContext('2d').drawImage(plate, -x, -y)
  return c
}

/** 工作單 → 一張成品，或四塊分開的版（separate，給套印動畫用）。crop 只留一塊 */
export function render(job) {
  const plates = DRAW[job.type](job)
  if (job.crop) return plates.map((p) => cropped(p, job.crop))
  return job.separate ? plates : [composite(plates, job.scale, job.type === 'thumb' ? 0 : 0.5)]
}
