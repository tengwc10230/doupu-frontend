/** 登入後要回去的路徑：只接受站內路徑，也不回到登入或註冊頁 */
export function safePath(value) {
  if (typeof value !== 'string' || !/^\/(?![/\\])/.test(value)) return null
  return /^\/(login|register)(?=$|[/?#])/.test(value) ? null : value
}
