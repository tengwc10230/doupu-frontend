import { render } from './render.js'

/* 圖版在 worker 裡畫，主執行緒只負責貼上，捲動時才不會卡住。
   worker 不能用時退回主執行緒，結果相同。 */

const CACHE_SIZE = 80
const cache = new Map()
const waiting = new Map()
let worker
let nextId = 0

function getWorker() {
  if (worker !== undefined) return worker
  try {
    if (typeof OffscreenCanvas === 'undefined') throw new Error('no OffscreenCanvas')
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      const job = waiting.get(data.id)
      waiting.delete(data.id)
      job?.resolve(data.error ? render(job.spec) : data.images)
    }
    worker.onerror = () => {
      worker = null
      for (const job of waiting.values()) job.resolve(render(job.spec))
      waiting.clear()
    }
  } catch {
    worker = null
  }
  return worker
}

const splitNotes = (notes) =>
  (Array.isArray(notes) ? notes : String(notes ?? '').split(/[、,，;；\n]/))
    .map((s) => String(s).trim())
    .filter(Boolean)

/** 圖版只需要這幾個欄位；價格或庫存變了不用重畫。後台校樣的風味還是一整串字，在這裡拆開 */
export const plateFields = ({ id, country, roast, flavor, process, notes }) => ({
  id,
  country,
  roast,
  flavor,
  process,
  notes: splitNotes(notes),
})

/** 回傳 Promise<影像陣列>。同樣的成品只畫一次。 */
export function order(spec) {
  const job = spec.bean ? { ...spec, bean: plateFields(spec.bean) } : spec
  const key = JSON.stringify(job)
  if (cache.has(key)) return cache.get(key)
  const result = new Promise((resolve) => {
    const w = getWorker()
    if (!w) return void setTimeout(() => resolve(render(job)), 0)
    const id = ++nextId
    waiting.set(id, { resolve, spec: job })
    w.postMessage({ id, job })
  })
  // 分開的四塊版很大，用完就丟，不放快取
  if (!job.separate) {
    cache.set(key, result)
    if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value)
  }
  return result
}

/** 螢幕像素比，最多 2 倍：再高肉眼分不出來，記憶體卻是平方成長 */
export const pixelRatio = () => Math.min(globalThis.devicePixelRatio || 1, 2)
