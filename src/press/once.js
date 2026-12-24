import { session } from '@/lib/storage'

const KEY = 'doupu.shown'
const shown = new Set((session.read(KEY) ?? '').split('\n').filter(Boolean))

/** 套印是開場，不是每次都要等的動作：同一張圖在這次造訪只有第一次回傳 true，重新整理也算看過 */
export function claimFirst(key) {
  if (shown.has(key)) return false
  shown.add(key)
  session.write(KEY, [...shown].join('\n'))
  return true
}
