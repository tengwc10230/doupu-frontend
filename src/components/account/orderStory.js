import { formatDate, price } from '@/lib/format'

/** 從來沒收到錢，或收到了要退，要說的話不一樣 */
function cancelled({ paymentStatus, refundDue }) {
  if (refundDue)
    return {
      title: `訂單已取消，${price(refundDue)} 會退給你`,
      text: '這筆付款到的時候，訂單已經取消了，所以不會出貨。店主處理退款後，這裡會更新。',
    }
  if (paymentStatus === 'paid') return { title: '訂單已取消，款項已退回', text: '這張訂單不會出貨。' }
  if (paymentStatus === 'pending')
    return {
      title: '訂單已取消',
      text: '沒有收到付款，豆子已放回架上。如果你其實付過款，確認後會在這裡標明要退的金額。',
    }
  return { title: '訂單已取消', text: '沒有收到付款，豆子已放回架上。想要的話可以重新下單。' }
}

function waiting({ paymentStatus, expiresAt }, check, now) {
  const deadline = formatDate(expiresAt)
  const canCheck = paymentStatus === 'pending'
  if (check === 'asking')
    return { title: '正在確認付款', text: '正在向綠界查這筆付款，最多十幾秒。', canCheck: true }
  if (new Date(expiresAt) <= now)
    return {
      title: '已超過付款期限',
      text: '不能再付款了，這張訂單會自動取消。如果你剛才已完成付款，請稍等，確認後會更新。',
      canCheck,
    }
  if (check === 'unknown')
    return {
      title: '還不知道有沒有付成',
      text: `現在查不到綠界的結果。已經付過的話，等一下再查，不要重複付款。確定沒付的話，${deadline} 前都可以付。`,
      canCheck: true,
      checkFirst: true,
      canPay: true,
      payLabel: '去付款',
    }
  if (paymentStatus === 'pending')
    return {
      title: '還沒收到付款',
      text: `豆子幫你留到 ${deadline}，過了就會自動取消。`,
      note: '剛付完的話，先等一下再查，不要重複付款。',
      canCheck,
      canPay: true,
      payLabel: '去付款',
    }
  if (paymentStatus === 'failed')
    return {
      title: '付款沒有成功',
      text: `這次沒有扣款。豆子幫你留到 ${deadline}，可以再付一次。`,
      canPay: true,
      payLabel: '再付一次',
    }
  return {
    title: '還沒付款',
    text: `豆子幫你留到 ${deadline}，過了就會自動取消。`,
    canPay: true,
    payLabel: '去付款',
  }
}

const HAPPY = {
  paid: { title: '付款完成，訂單成立', text: '豆子會照收件資料寄出，出貨後這裡會更新。' },
  shipped: { title: '豆子已經寄出', text: '收到後先放幾天，香氣會更開。' },
  completed: { title: '訂單已完成', text: '希望你沖得開心。' },
}

/**
 * 用一句話說清楚訂單現在怎麼了。先看訂單狀態和要退的錢，再看付款狀態。
 * check 是查付款的進度（見 usePaymentCheck）：正在查時不給付款，查不到時先再查一次。
 * happy：訂單成立；canPay：現在可以付款，payLabel 是按鈕上的字
 * canCheck：可以再查一次；checkFirst：查比付款優先；note：寫在按鈕旁的提醒
 */
export function describeOrder(order, check = '', now = new Date()) {
  const base = { happy: false, canPay: false, payLabel: '', canCheck: false, checkFirst: false, note: '' }
  if (order.status === 'cancelled') return { ...base, ...cancelled(order) }
  if (order.status === 'pending_payment') return { ...base, ...waiting(order, check, now) }
  const { title, text } = HAPPY[order.status]
  const extra = order.refundDue ? `另外有一筆重複的付款 ${price(order.refundDue)}，會退給你。` : ''
  return { ...base, happy: true, title, text: text + extra }
}

export const bagCount = (order) => order.items.reduce((sum, i) => sum + i.quantity, 0)
