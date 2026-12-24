// 分享預覽圖：首頁一張、每支豆子一張，1200×630。改了 src/press 的畫法、上架新豆子或改了產地等欄位就執行 npm run og。
// 用本機的 Chrome 跑網站自己的圖版程式，所以和網頁上的畫法相同。只讀後端，不會改資料。
import { createHash } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { plateKey } from '../server/share.js'

const API = process.env.VITE_API_URL ?? 'https://doupu-backend.vercel.app/api'
const PORT = Number(process.env.OG_PORT ?? 4302)
const LIMIT = 190 * 1024
const root = new URL('../', import.meta.url)

async function allBeans() {
  const beans = []
  for (let page = 1, last = 1; page <= last; page++) {
    const res = await fetch(`${API}/products?pageSize=48&page=${page}`)
    if (!res.ok) throw new Error(`後端回應 ${res.status}`)
    const { items, pageInfo } = await res.json()
    beans.push(...items)
    last = pageInfo.totalPages
  }
  return beans
}

/** 在 Chrome 裡執行：畫一張，品質由高往低試到不超過 limit */
async function draw({ job, limit }) {
  const { render } = await import('/src/press/render.js')
  const [canvas] = render({ ...job, w: 1200, h: 630, scale: 1 })
  for (let quality = 0.92; quality > 0.3; quality -= 0.04) {
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality })
    if (blob.size > limit) continue
    const url = await new Promise((done) => {
      const reader = new FileReader()
      reader.onload = () => done(reader.result)
      reader.readAsDataURL(blob)
    })
    return { data: url.split(',')[1], quality: quality.toFixed(2) }
  }
  throw new Error('壓到最低品質還是太大')
}

const beans = await allBeans()
const jobs = [
  { name: 'home', job: { type: 'hero' } },
  ...beans.map((bean) => ({ name: `bean-${bean.id}`, bean, job: { type: 'bean', bean } })),
]
const server = await createServer({
  root: root.pathname,
  logLevel: 'error',
  server: { port: PORT, strictPort: true },
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage()
  await page.goto(`http://localhost:${PORT}/robots.txt`) // 只要同一個來源的空白頁
  // 全部畫成功才換掉舊的
  const done = []
  for (const { name, bean, job } of jobs) {
    const { data, quality } = await page.evaluate(draw, { job, limit: LIMIT })
    const file = Buffer.from(data, 'base64')
    done.push({ name, bean, file })
    console.log(`${name}.jpg：${Math.round(file.length / 1024)} KB，品質 ${quality}`)
  }
  const out = new URL('public/og/', root)
  await rm(out, { recursive: true, force: true })
  await mkdir(out)
  const plates = {}
  for (const { name, bean, file } of done) {
    await writeFile(new URL(`${name}.jpg`, out), file)
    // 網址帶內容的指紋：圖換了，LINE 和 Facebook 才會重新抓
    const v = createHash('sha256').update(file).digest('hex').slice(0, 8)
    if (bean) plates[bean.id] = { key: plateKey(bean), image: `/og/${name}.jpg?v=${v}` }
  }
  await writeFile(new URL('server/plates.json', root), `${JSON.stringify(plates, null, 2)}\n`)
} finally {
  await browser?.close()
  await server.close()
}
