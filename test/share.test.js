// @vitest-environment node
import { existsSync, readFileSync, statSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { plateKey, share } from '../server/share.js'

/* 貼到 LINE、Facebook 的預覽。爬蟲不跑 JavaScript，所以標題和圖要直接寫在 HTML 裡。 */
const SITE = 'https://doupu-frontend.vercel.app'
const index = readFileSync('index.html', 'utf8')
const { rewrites } = JSON.parse(readFileSync('vercel.json', 'utf8'))
const bean = {
  id: 2,
  country: '衣索比亞',
  name: '古吉 罕貝拉',
  roast: 'light',
  flavor: 'floral_fruity',
  process: 'natural',
  notes: ['草莓', '藍莓'],
  description: `日曬古吉的草莓味很直接。${'很長的介紹'.repeat(40)}`,
}
const plates = { 2: { key: plateKey(bean), image: '/og/bean-2.jpg?v=1' } }
const meta = (html, name) =>
  [...html.matchAll(/<meta\s+(?:property|name)="([^"]+)"\s+content="([^"]*)"/g)]
    .filter((m) => m[1] === name)
    .map((m) => m[2])

const answer =
  (body, status = 200) =>
  () =>
    new Response(JSON.stringify(body), { status })
const down = () => Promise.reject(new Error('連不上'))
/** 假的網路：首頁和後端各給一個回應 */
function network({ page = () => new Response(index), api }) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url) => (String(url).startsWith(SITE) ? page() : api(new URL(url)))),
  )
}
const open = async (api, more) => {
  network({ api, ...more })
  const res = await share(new Request(`${SITE}/api/share?bean=2`), plates)
  return { res, html: await res.text() }
}
afterEach(() => vi.unstubAllGlobals())

describe('首頁和一般頁', () => {
  it('index.html 有完整的分享標籤，圖是絕對網址而且檔案真的在', () => {
    const one = (name) => {
      const all = meta(index, name)
      expect(all, name).toHaveLength(1)
      return all[0]
    }
    expect(one('og:title')).toContain('豆譜')
    expect(one('og:description')).toBe(one('description'))
    expect(one('og:type')).toBe('website')
    expect(one('og:url')).toBe(`${SITE}/`)
    expect(one('og:site_name')).toBe('豆譜')
    expect(one('og:locale')).toBe('zh_TW')
    expect(one('twitter:card')).toBe('summary_large_image')
    expect(one('og:image')).toBe(`${SITE}/og/home.jpg`)
  })

  it('每張預先畫好的圖都是 1200×630、200 KB 以內', () => {
    const drawn = JSON.parse(readFileSync('server/plates.json', 'utf8'))
    const files = ['/og/home.jpg', ...Object.values(drawn).map((p) => p.image.split('?')[0])]
    expect(files.length).toBeGreaterThan(1)
    for (const file of files) {
      expect(existsSync(`public${file}`), file).toBe(true)
      expect(statSync(`public${file}`).size, file).toBeLessThanOrEqual(200 * 1024)
      expect(jpegSize(readFileSync(`public${file}`)), file).toEqual([1200, 630])
    }
  })
})

describe('豆子頁', () => {
  it('標題、描述、圖都是那支豆子的，每種標籤只有一個，頁面程式原樣保留', async () => {
    const { res, html } = await open(answer(bean))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(meta(html, 'og:title')).toEqual(['衣索比亞 古吉 罕貝拉｜淺焙'])
    expect(html.match(/<title>.*?<\/title>/g)).toEqual(['<title>衣索比亞 古吉 罕貝拉｜淺焙｜豆譜</title>'])
    const [description] = meta(html, 'og:description')
    expect(description).toMatch(/^草莓、藍莓。日曬古吉的草莓味很直接。/)
    expect(description.length).toBeLessThanOrEqual(100)
    expect(meta(html, 'description')).toEqual([description])
    expect(meta(html, 'og:image')).toEqual([`${SITE}/og/bean-2.jpg?v=1`])
    expect(meta(html, 'og:url')).toEqual([`${SITE}/beans/2`])
    expect(meta(html, 'twitter:card')).toEqual(['summary_large_image'])
    expect(html).toContain('<div id="app"></div>')
    expect(html).toContain('<script type="module" src="/src/main.js"></script>')
  })

  it('新上架、或改過產地烘焙度而圖已經不對的豆子：文字照新的，圖用首頁那張', async () => {
    for (const changed of [
      { ...bean, id: 99 },
      { ...bean, roast: 'dark' },
      { ...bean, notes: ['水蜜桃'] },
    ]) {
      const { html } = await open(answer(changed))
      expect(meta(html, 'og:title')[0]).toContain('古吉 罕貝拉')
      expect(meta(html, 'og:image')).toEqual([`${SITE}/og/home.jpg`])
    }
  })

  it('商品文字裡的 HTML 和 $ 記號都當成文字', async () => {
    const evil = `"><script>alert(1)</script>'&$&$\``
    const { html } = await open(answer({ ...bean, name: evil, notes: [evil], description: evil }))
    expect(html).not.toContain('<script>alert')
    const safe = '&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;&#39;&amp;$&amp;$`'
    expect(meta(html, 'og:title')).toEqual([`衣索比亞 ${safe}｜淺焙`])
    expect(html).toContain(`<title>衣索比亞 ${safe}｜淺焙｜豆譜</title>`)
  })

  it('後端掛掉、找不到豆子、資料看不懂：仍是能打開的頁面，用首頁的標題和圖', async () => {
    for (const api of [down, answer({}, 500), answer({ error: {} }, 404), answer({ id: 2 })]) {
      const { res, html } = await open(api)
      expect(res.status).toBe(200)
      expect(meta(html, 'og:title')).toEqual(meta(index, 'og:title'))
      expect(meta(html, 'og:image')).toEqual([`${SITE}/og/home.jpg`])
      expect(meta(html, 'og:url')).toEqual([`${SITE}/beans/2`])
      expect(html).toContain('<div id="app"></div>')
    }
  })

  it('拿不到首頁檔案時，標籤還是給得出來', async () => {
    const { res, html } = await open(answer(bean), { page: down })
    expect(res.status).toBe(200)
    expect(meta(html, 'og:title')).toEqual(['衣索比亞 古吉 罕貝拉｜淺焙'])
  })

  it('平台給的是原本的網址或改寫後的網址都認得；id 不是數字就不問後端', async () => {
    network({ api: answer(bean) })
    const res = await share(new Request(`${SITE}/beans/2?fbclid=x`), plates)
    expect(meta(await res.text(), 'og:url')).toEqual([`${SITE}/beans/2`])
    fetch.mockClear()
    expect((await share(new Request(`${SITE}/api/share?bean=../orders`), plates)).status).toBe(404)
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('改寫規則', () => {
  const rule = rewrites.find((r) => r.destination.startsWith('/api/share?bean'))
  const isCrawler = (ua) => new RegExp(`^${rule.has[0].value}$`).test(ua)

  it('只有爬蟲走伺服器端程式，客人仍直接拿靜態檔', () => {
    expect(rule.has).toHaveLength(1)
    expect(rule.has[0]).toMatchObject({ type: 'header', key: 'user-agent' })
    for (const ua of [
      'facebookexternalhit/1.1;line-poker/1.0',
      'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
      'Twitterbot/1.0',
      'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
      'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
      'TelegramBot (like TwitterBot)',
      'WhatsApp/2.23.20.0',
      'LinkedInBot/1.0 (compatible; Mozilla/5.0)',
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    ])
      expect(isCrawler(ua), ua).toBe(true)
    for (const ua of [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.8.0',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [FBAN/FBIOS;FBAV/465.0.0.1]',
      'Mozilla/5.0 (Linux; Android 11; CUBOT X50) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
    ])
      expect(isCrawler(ua), ua).toBe(false)
  })

  it('排在「全部給首頁」之前才輪得到', () => {
    const at = (d) => rewrites.findIndex((r) => r.destination.startsWith(d))
    expect(at('/api/share?bean')).toBeGreaterThanOrEqual(0)
    expect(at('/api/share?sitemap')).toBeGreaterThanOrEqual(0)
    expect(at('/index.html')).toBe(rewrites.length - 1)
  })
})

describe('給搜尋引擎', () => {
  it('robots.txt 允許全部，私人頁面除外，並指出網站地圖', () => {
    const lines = readFileSync('public/robots.txt', 'utf8').trim().split('\n')
    expect(lines).toEqual([
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /cart',
      'Disallow: /checkout',
      'Disallow: /orders',
      '',
      `Sitemap: ${SITE}/sitemap.xml`,
    ])
  })

  it('網站地圖有首頁、清單和每一頁的每支豆子', async () => {
    network({
      api: (url) =>
        answer({
          items: [{ id: url.searchParams.get('page') === '2' ? 7 : 2 }],
          pageInfo: { totalPages: 2 },
        })(),
    })
    const res = await share(new Request(`${SITE}/sitemap.xml`), plates)
    expect(res.headers.get('content-type')).toContain('xml')
    const urls = [...(await res.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])
    expect(urls).toEqual([`${SITE}/`, `${SITE}/beans`, `${SITE}/beans/2`, `${SITE}/beans/7`])
  })

  it('後端掛掉時網站地圖說「稍後再來」，不給缺一半的清單，也不讓 CDN 記住', async () => {
    network({ api: down })
    const res = await share(new Request(`${SITE}/api/share?sitemap=1`), plates)
    expect(res.status).toBe(503)
    expect(res.headers.get('cache-control')).toBe('no-store')
  })
})

/** 從 JPEG 的 SOF 區段讀寬高 */
function jpegSize(b) {
  for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2))
    if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]
}
