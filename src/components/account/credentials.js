/* 送出前先檢查的部分；其餘以後端回的為準 */
export const checkEmail = (email) =>
  !email.trim()
    ? '請填電子郵件'
    : /^\S+@\S+\.\S+$/.test(email.trim())
      ? ''
      : '看起來不像電子郵件，請再檢查一次'

/** 去掉沒有說明的欄位 */
export const only = (errors) => Object.fromEntries(Object.entries(errors).filter(([, text]) => text))
