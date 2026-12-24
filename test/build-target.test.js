// @vitest-environment node
import { expect, it } from 'vitest'
import { build } from 'vite'

it('打包出來的 CSS 不用 iOS 16.3 以前看不懂的 media 寫法，手機版面才不會跑掉', async () => {
  const { output } = await build({ logLevel: 'silent', build: { write: false } })
  const css = output.filter((f) => f.fileName.endsWith('.css')).map((f) => String(f.source)).join('\n') // prettier-ignore
  expect(css).toContain('@media (min-width:48rem)')
  expect(css.match(/@media[^{]*\((width|height)\s*[<>][^{]*/g)).toBeNull()
}, 30_000)
