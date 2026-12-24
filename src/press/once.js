const shown = new Set()

/** 套印是開場，不是每次都要等的動作：同一張圖在這次造訪只有第一次回傳 true */
export function claimFirst(key) {
  if (shown.has(key)) return false
  shown.add(key)
  return true
}
