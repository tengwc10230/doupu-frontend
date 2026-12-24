import { local } from './storage'

const WAIT = 8000 // 等別的分頁做完
const STALE = 60_000 // 記號放這麼久，表示那個分頁已經關掉
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * 同一個網站的多個分頁，同一時間只有一個能做 job。
 * 輪到時做完回傳 true；別的分頁還在做、等不到就回傳 false，job 不會執行。
 */
export async function alone(name, job) {
  if (!navigator.locks) return claim(`${name}.lock`, job)
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), WAIT)
  let started = false
  try {
    // signal 只取消等待，開始做之後就不受影響
    await navigator.locks.request(name, { signal: stop.signal }, () => {
      started = true
      clearTimeout(timer)
      return job()
    })
    return true
  } catch (e) {
    if (started) throw e
    return false
  } finally {
    clearTimeout(timer)
  }
}

/** 沒有 navigator.locks 時：在 localStorage 放自己的記號，過一下還是自己的才做 */
async function claim(key, job) {
  const since = Date.now() - Number.parseInt(local.read(key), 10)
  if (since < STALE) return false // 沒有記號時是 NaN，不會進來
  const me = `${Date.now()} ${Math.random()}`
  local.write(key, me)
  // 馬上讀就不是自己的，代表 localStorage 不能用，別的分頁也看不到同一份資料
  if (local.read(key) === me) {
    await pause(120)
    if (local.read(key) !== me) return false
  }
  try {
    await job()
    return true
  } finally {
    if (local.read(key) === me) local.write(key, null)
  }
}
