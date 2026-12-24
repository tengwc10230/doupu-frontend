/** 太長就說明，不靜靜截短：密碼少了幾個字，客人之後會登不進去。上限和 API 合約一致。 */
export const tooLong = (text, max) => {
  const { length } = text.trim()
  return length > max ? `最多 ${max} 個字，現在有 ${length} 個` : ''
}
