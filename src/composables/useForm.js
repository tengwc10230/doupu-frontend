import { nextTick, reactive, ref, watch } from 'vue'

/**
 * 表單的共同行為：先檢查、送出中不能再送、錯誤標在欄位上並把游標帶過去。
 *
 * check(values)  回傳 { 欄位: 說明 }，有東西就不送出
 * send(values)   送出；丟出的 ApiError 會變成欄位錯誤或整張表單的說明
 * onError(e)     先處理特別的錯誤，回傳 { fields, message } 蓋掉預設，沒回傳就用預設
 */
export function useForm(initial, { check = () => ({}), send, onError = () => {} }) {
  const values = reactive(initial)
  const errors = ref({})
  const message = ref('')
  const saving = ref(false)
  const form = ref(null)

  // 改了哪一格，就拿掉那一格的錯誤
  for (const key of Object.keys(values)) {
    watch(
      () => values[key],
      () => delete errors.value[key],
      { flush: 'sync' },
    )
  }

  async function show(fields, text = '') {
    errors.value = { ...fields }
    message.value = text
    await nextTick()
    const wrong = form.value?.querySelector('[aria-invalid]')
    // 紅字剛把版面撐開時，iPhone 的 Safari 不會跟著游標捲過去，所以自己捲
    wrong?.focus({ preventScroll: true })
    wrong?.scrollIntoView?.({ block: 'center', behavior: 'instant' })
  }

  async function submit() {
    if (saving.value) return
    const wrong = check(values)
    if (Object.keys(wrong).length) return show(wrong)
    saving.value = true
    errors.value = {}
    message.value = ''
    let failure
    try {
      await send(values)
    } catch (e) {
      failure = { fields: e.fields ?? {}, message: e.message, ...(await onError(e)) }
    } finally {
      saving.value = false
    }
    if (failure) await show(failure.fields, failure.message)
  }

  return { values, errors, message, saving, form, submit }
}
