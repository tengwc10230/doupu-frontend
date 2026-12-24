/* 分享預覽和網站地圖。vercel.json 只把爬蟲的 /beans/{id} 和 /sitemap.xml 送到這裡，客人拿的是靜態檔。
   回的仍是完整的首頁檔案，只換掉標題和分享標籤，所以就算把客人誤認成爬蟲，頁面一樣能用。 */
import { beanTitle } from '../src/lib/labels.js'

const SITE = 'https://doupu-frontend.vercel.app'
const API = (process.env.VITE_API_URL || 'https://doupu-backend.vercel.app/api').replace(/\/+$/, '')
const TIMEOUT = 5000 // 爬蟲等不久，後端太慢就先給首頁的標題和圖

const HOME = {
  title: '豆譜｜咖啡豆圖鑑，也是一間豆店',
  tab: '豆譜｜咖啡豆圖鑑，也是一間豆店',
  description: '依烘焙度和風味，挑到你今天要沖的那一支咖啡豆。每支豆子一張套色圖版。',
  image: '/og/home.jpg',
}

/** 圖版由這幾個欄位決定；和畫圖當時不同，就表示預先畫好的圖過期了 */
export const plateKey = (b) => [b.country, b.roast, b.flavor, b.process, ...b.notes].join('|')

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escape = (text) => String(text).replace(/[&<>"']/g, (c) => ENTITIES[c])

async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) })
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  return res
}

function describeBean(bean, plates) {
  const title = beanTitle(bean)
  const text = `${bean.notes.join('、')}。${bean.description}`.replace(/\s+/g, ' ').trim()
  const chars = [...text]
  const plate = plates[bean.id]
  return {
    title,
    tab: `${title}｜豆譜`,
    description: chars.length > 90 ? `${chars.slice(0, 89).join('')}…` : text,
    image: plate?.key === plateKey(bean) ? plate.image : HOME.image,
  }
}

const tags = ({ title, tab, description, image }, url) =>
  [
    `<title>${escape(tab)}</title>`,
    ...[
      ['name', 'description', description],
      ['property', 'og:title', title],
      ['property', 'og:description', description],
      ['property', 'og:image', SITE + image],
      ['property', 'og:image:width', 1200],
      ['property', 'og:image:height', 630],
      ['property', 'og:type', 'website'],
      ['property', 'og:url', url],
      ['property', 'og:site_name', '豆譜'],
      ['property', 'og:locale', 'zh_TW'],
      ['name', 'twitter:card', 'summary_large_image'],
    ].map(([kind, key, value]) => `<meta ${kind}="${key}" content="${escape(value)}" />`),
  ].join('\n    ')

const OLD_TAGS = /<title>[^<]*<\/title>|<meta\s+(?:property="og:|name="(?:twitter:|description"))[^>]*>/g
const BARE =
  '<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8" /></head><body><a href="/">豆譜</a></body></html>'

async function beanPage(id, plates) {
  const [page, info] = await Promise.all([
    get(`${SITE}/index.html`)
      .then((r) => r.text())
      .catch(() => BARE),
    get(`${API}/products/${id}`)
      .then((r) => r.json())
      .then((bean) => describeBean(bean, plates))
      .catch(() => HOME),
  ])
  const head = tags(info, `${SITE}/beans/${id}`)
  // 用函式當替換值，商品文字裡的 $& 才不會被當成指令
  const html = page.replace(OLD_TAGS, '').replace('</head>', () => `${head}\n  </head>`)
  // 不讓 CDN 記住：同一個網址客人拿的是靜態檔
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  })
}

async function sitemap() {
  try {
    const paths = ['/', '/beans']
    for (let page = 1, last = 1; page <= last; page++) {
      const { items, pageInfo } = await (await get(`${API}/products?pageSize=48&page=${page}`)).json()
      paths.push(...items.map((b) => `/beans/${b.id}`))
      last = pageInfo.totalPages
    }
    const urls = paths.map((p) => `  <url><loc>${escape(SITE + p)}</loc></url>`).join('\n')
    return new Response(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      {
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=0, s-maxage=3600',
        },
      },
    )
  } catch {
    return new Response('暫時讀不到豆子，請稍後再來。', {
      status: 503,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'Retry-After': '600',
      },
    })
  }
}

/** 改寫後，平台給的可能是原本的網址，也可能是 /api/share?…，兩種都認 */
export async function share(request, plates) {
  const { pathname, searchParams } = new URL(request.url, SITE)
  if (pathname === '/sitemap.xml' || searchParams.has('sitemap')) return sitemap()
  const id = pathname.match(/^\/beans\/(\d+)$/)?.[1] ?? searchParams.get('bean')
  if (!/^\d+$/.test(id ?? '')) return new Response('找不到這一頁', { status: 404 })
  return beanPage(id, plates)
}
