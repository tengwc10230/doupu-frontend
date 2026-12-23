import { drawBean, drawHero, drawKey, drawThumb } from './plates.js'
import { composite } from './sheet.js'

const DRAW = {
  bean: (j) => drawBean(j.bean, j.w, j.h, j.scale),
  thumb: (j) => drawThumb(j.bean, j.w, j.h, j.scale),
  hero: (j) => drawHero(j.w, j.h, j.scale),
  key: (j) => drawKey(j.kind, j.value, j.w, j.h, j.scale),
}

/** 工作單 → 一張成品，或四塊分開的版（separate，給套印動畫用） */
export function render(job) {
  const plates = DRAW[job.type](job)
  return job.separate ? plates : [composite(plates, job.scale, job.type === 'thumb' ? 0 : 0.5)]
}
