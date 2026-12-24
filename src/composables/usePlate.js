import { onBeforeUnmount, onMounted, watch } from 'vue'
import { INKS } from '@/press/ink'
import { order, pixelRatio } from '@/press/studio'
import { claimFirst } from '@/press/once'
import { Sheet, copy, crossfade } from '@/press/sheet'

const PRINT = { pass: 1100, gap: 0 } // 一趟印完：旁邊就是要讀的字，不搶眼
const FADE = 350

function paste(image, el) {
  el.width = image.width
  el.height = image.height
  el.getContext('2d').drawImage(image, 0, 0)
}

/**
 * 把圖版畫到 canvas：快進入畫面才畫、尺寸變了重畫、離開頁面就停。
 *
 * spec()  回傳工作單 { type, bean, … }，內容變了會重畫
 * print   第一次看到這張圖時用滾筒印一趟，這次造訪再看到就直接顯示
 * 內容換了（例如選另一支豆子）會從舊圖淡化到新圖
 * place(images, el, scale) 可自訂怎麼貼上成品；height(el) 可自訂圖版本身的高度（摺冊用）
 */
export function usePlate(
  canvas,
  spec,
  { print = false, place = paste, height = (el) => el.clientHeight } = {},
) {
  let sheet, near, seen, resize
  let isNear = false
  let turn = 0
  let width = 0

  /** how：'print' 套印、'fade' 從舊圖淡化，不給就直接顯示 */
  async function paint(how) {
    const el = canvas.value
    if (!el || !isNear) return
    const mine = ++turn
    const [w, h, scale] = [el.clientWidth, height(el), pixelRatio()]
    if (!w || !h) return
    const painted = width > 0
    width = w
    const job = spec()
    const images = await order({ ...job, w, h, scale, separate: how === 'print' || undefined })
    if (mine !== turn || !canvas.value) return
    sheet?.stop()
    if (how !== 'print') {
      const before = how === 'fade' && painted ? copy(el) : null
      place(images[0], el, scale)
      if (before) crossfade(el, before, FADE, () => mine === turn)
    } else {
      sheet ??= new Sheet(el)
      sheet.load({ plates: images, scale, inks: INKS[job.bean?.flavor] ?? INKS.base })
      await sheet.print(PRINT)
      // 印完就放掉四塊版；canvas 上已經是成品
      if (mine === turn) sheet.plates = null
    }
  }

  onMounted(() => {
    const key = JSON.stringify(spec())
    near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        near.disconnect()
        isNear = true
        if (!print) paint()
      },
      { rootMargin: '700px 500px' },
    )
    near.observe(canvas.value)
    if (print) {
      seen = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return
          seen.disconnect()
          isNear = true
          paint(claimFirst(key) ? 'print' : undefined)
        },
        { threshold: 0.25 },
      )
      seen.observe(canvas.value)
    }
    let timer
    resize = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (width && canvas.value && Math.abs(canvas.value.clientWidth - width) > 2) paint()
      }, 150)
    })
    resize.observe(canvas.value)
  })

  watch(
    () => JSON.stringify(spec()),
    () => paint('fade'),
  )

  onBeforeUnmount(() => {
    turn++
    sheet?.stop()
    near?.disconnect()
    seen?.disconnect()
    resize?.disconnect()
  })
}
