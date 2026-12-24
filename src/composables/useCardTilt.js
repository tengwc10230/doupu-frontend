import { onBeforeUnmount, onMounted, ref } from 'vue'
import { claimFirst } from '@/press/once'

const TILT = 9 // 最多轉幾度
const GAP = 170 // 同時進畫面的卡片，一張接一張翻
let nextFlip = 0

/**
 * 讓一張卡片像拿在手上：滑鼠移到哪，卡片往哪邊傾，反光跟著走。
 * deal：這次造訪第一次看到時先蓋著，進到畫面才翻開。
 */
export function useCardTilt(el, { deal, key }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const down = ref(deal && !calm)
  let observer, timer

  function tilt(e) {
    if (calm || e.pointerType !== 'mouse' || e.buttons) return
    const box = el.value.getBoundingClientRect()
    const x = (e.clientX - box.left) / box.width
    const y = (e.clientY - box.top) / box.height
    const set = (name, v) => el.value.style.setProperty(name, v)
    set('--ry', `${((x - 0.5) * 2 * TILT).toFixed(2)}deg`)
    set('--rx', `${((0.5 - y) * 2 * TILT * 0.7).toFixed(2)}deg`)
    set('--shine', `${(x * 100).toFixed(1)}%`)
  }
  function level() {
    for (const name of ['--rx', '--ry', '--shine']) el.value?.style.removeProperty(name)
  }

  onMounted(() => {
    if (!down.value) return
    observer = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        observer.disconnect()
        if (!claimFirst(key)) return void (down.value = false)
        const now = performance.now()
        nextFlip = Math.max(now + 250, nextFlip + GAP)
        timer = setTimeout(() => (down.value = false), nextFlip - now)
      },
      { threshold: 0.45 },
    )
    observer.observe(el.value)
  })
  onBeforeUnmount(() => {
    observer?.disconnect()
    clearTimeout(timer)
  })
  return { down, tilt, level }
}
