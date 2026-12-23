import { onBeforeUnmount, onMounted, watch } from 'vue'
import { INKS } from '@/press/ink'
import { order, pixelRatio } from '@/press/studio'
import { Sheet } from '@/press/sheet'

function paste(image, el) {
  el.width = image.width
  el.height = image.height
  el.getContext('2d').drawImage(image, 0, 0)
}

/**
 * 把圖版畫到 canvas：快進入畫面才畫、尺寸變了重畫、離開頁面就停。
 *
 * spec()  回傳工作單 { type, bean, … }，內容變了會重畫
 * print() 回傳 true 時，看得到之後才四色套印；換豆子會重印
 * place(images, el, scale) 可自訂怎麼貼上成品；height(el) 可自訂圖版本身的高度（摺冊用）
 */
export function usePlate(
  canvas,
  spec,
  { print = () => false, speed = 230, place = paste, height = (el) => el.clientHeight } = {},
) {
  let sheet, near, seen, resize
  let isNear = false
  let isSeen = false
  let turn = 0
  let width = 0

  async function paint(animated) {
    const el = canvas.value
    if (!el || !isNear) return
    const mine = ++turn
    const [w, h, scale] = [el.clientWidth, height(el), pixelRatio()]
    if (!w || !h) return
    width = w
    const job = spec()
    const images = await order({ ...job, w, h, scale, separate: animated || undefined })
    if (mine !== turn || !canvas.value) return
    sheet?.stop()
    if (!animated) {
      place(images[0], el, scale)
    } else {
      sheet ??= new Sheet(el)
      sheet.load({ plates: images, scale, inks: INKS[job.bean?.flavor] ?? INKS.base })
      await sheet.print(speed)
      // 印完就放掉四塊版；canvas 上已經是成品
      if (mine === turn) sheet.plates = null
    }
  }

  const start = () => (print() ? isSeen && paint(true) : paint(false))

  onMounted(() => {
    near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        near.disconnect()
        isNear = true
        start()
      },
      { rootMargin: '700px 500px' },
    )
    near.observe(canvas.value)
    if (print()) {
      seen = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return
          seen.disconnect()
          isNear = isSeen = true
          paint(true)
        },
        { threshold: 0.25 },
      )
      seen.observe(canvas.value)
    }
    let timer
    resize = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (width && canvas.value && Math.abs(canvas.value.clientWidth - width) > 2) paint(false)
      }, 150)
    })
    resize.observe(canvas.value)
  })

  watch(() => JSON.stringify(spec()), start)

  onBeforeUnmount(() => {
    turn++
    sheet?.stop()
    near?.disconnect()
    seen?.disconnect()
    resize?.disconnect()
  })

  return { reprint: () => paint(true) }
}
