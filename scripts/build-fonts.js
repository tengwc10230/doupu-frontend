// 把網站用到的字集中成兩個小字型檔，手機才不會一批一批換字。改了文案或換了展示商品就執行 npm run fonts。
// 沒收進來的字（客人的名字、新商品）由 @fontsource 的分檔補上。字型是 SIL OFL 1.1，可以裁切和重新散布。
import { readdir, readFile, writeFile } from 'node:fs/promises'
import subsetFont from 'subset-font'

const API = process.env.VITE_API_URL ?? 'https://doupu-backend.vercel.app/api'
const SOURCE = 'https://raw.githubusercontent.com/google/fonts/main/ofl'
const FONTS = [
  { out: 'display', url: `${SOURCE}/notoseriftc/NotoSerifTC%5Bwght%5D.ttf`, variationAxes: { wght: 900 } },
  { out: 'text', url: `${SOURCE}/notoseriftc/NotoSerifTC%5Bwght%5D.ttf`, variationAxes: { wght: 500 } },
]
const root = new URL('../', import.meta.url)

async function get(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  return res
}

const files = (await readdir(new URL('src/', root), { recursive: true })).filter((f) => /\.(vue|js)$/.test(f))
const withoutComments = (code) => code.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(^|\s)\/\/.*$/gm, '')
const texts = await Promise.all(
  files.map(async (f) => withoutComments(await readFile(new URL(`src/${f}`, root), 'utf8'))),
)
texts.push(await (await get(`${API}/products?pageSize=48`)).text())
texts.push(await (await get(new URL('/docs/openapi.json', API))).text()) // 錯誤訊息多半寫在合約裡
// 訂單頁都有收件地址
texts.push(
  '臺台北新桃園中南高雄基隆竹嘉義苗栗彰化投雲林屏東宜蘭花蓮澎湖金門連江縣市區鄉鎮村里鄰路街大道段巷弄號樓之室一二三四五六七八九十',
)
const ascii = String.fromCharCode(...Array.from({ length: 95 }, (_, i) => i + 32))
const chars = [...new Set(ascii + texts.join(''))].filter((c) => c >= ' ').join('')

for (const { out, url, variationAxes } of FONTS) {
  const source = Buffer.from(await (await get(url)).arrayBuffer())
  const font = await subsetFont(source, chars, { targetFormat: 'woff2', variationAxes })
  await writeFile(new URL(`src/assets/fonts/${out}.woff2`, root), font)
  console.log(`${out}.woff2：${[...chars].length} 字，${Math.round(font.length / 1024)} KB`)
}
