import { onBeforeUnmount, onMounted, ref } from 'vue'

const STEP = 8 // 手指微微抖動不算

/**
 * 頁首往下捲就收起、往上捲就回來。--bar 是它現在佔的高度，給其他黏在上面的東西讓位。
 * canHide() 回傳 false 時不收（例如選單開著）。
 */
export function useAwayBar(bar, canHide = () => true) {
  const away = ref(false)
  const over = ref(false) // 正浮在內容上面，要畫底線才分得開
  let last = 0

  function show(value, y) {
    away.value = value
    const height = bar.value?.offsetHeight ?? 0
    // 還在最上面時頁首在原位，不佔別人的位置
    over.value = !value && y > 0
    document.documentElement.style.setProperty('--bar', value || y <= height ? '0px' : `${height}px`)
  }
  function onScroll() {
    const y = Math.max(0, window.scrollY) // iPhone 拉過頭會是負的
    const top = y <= (bar.value?.offsetHeight ?? 0)
    if (!top && Math.abs(y - last) < STEP) return
    show(!top && y > last && canHide(), y)
    last = y
  }
  onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
  onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
  return { away, over }
}
