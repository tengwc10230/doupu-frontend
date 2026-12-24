import { expect, it } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import PlateReading from '@/components/shop/PlateReading.vue'

/* 前景畫的是風味描述，說明要講得出畫了什麼；沒畫的不能說有 */
const bean = {
  id: 1,
  country: '肯亞',
  name: '涅里',
  roast: 'light',
  flavor: 'floral_fruity',
  process: 'washed',
}
const read = async (notes) =>
  (await renderToString(createSSRApp(PlateReading, { bean: { ...bean, notes } }))).replace(/<[^>]+>/g, '')

it('說出前景畫的是哪幾樣風味', async () => {
  expect(await read(['草莓', '藍莓', '蜂蜜'])).toContain('最前面畫的是草莓和藍莓，這支豆子喝起來的味道。')
  expect(await read(['草莓'])).toContain('最前面畫的是草莓，')
})
it('風味沒有對應的圖案時不提', async () => {
  expect(await read(['乾淨'])).not.toContain('最前面')
})
