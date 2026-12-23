import { expect, it } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import QuantityStepper from '@/components/ui/QuantityStepper.vue'

function mount(start = 2, stock = 10) {
  const n = ref(start)
  const max = ref(stock)
  const el = document.createElement('div')
  createApp(() =>
    h(QuantityStepper, { modelValue: n.value, max: max.value, 'onUpdate:modelValue': (v) => (n.value = v) }),
  ).mount(el)
  const input = el.querySelector('input')
  return {
    n,
    max,
    el,
    input,
    note: () => el.querySelector('[role=status]').textContent,
    async type(value) {
      input.value = value
      input.dispatchEvent(new Event('input'))
      input.dispatchEvent(new Event('change'))
      await nextTick()
    },
  }
}

it.each([
  ['99', 10, '目前最多 10 包'],
  ['0', 1, '至少 1 包'],
  ['2.5', 3, '只能是整數'],
  ['兩包', 2, '請輸入數字'],
  ['', 2, '請輸入數字'],
  ['５', 5, ''],
])('輸入「%s」變成 %i，說明「%s」', async (value, result, reason) => {
  const s = mount()
  await s.type(value)
  expect([s.n.value, s.input.value, s.note()]).toEqual([result, String(result), reason])
})

it('說明在下一次有效輸入或上限改變時消失，輸入框指向這段說明', async () => {
  const s = mount(10)
  await s.type('99') // 數值沒變也要說明
  expect(s.note()).toBe('目前最多 10 包')
  expect(s.input.getAttribute('aria-describedby')).toBe(s.el.querySelector('[role=status]').id)
  await s.type('4')
  expect(s.note()).toBe('')
  await s.type('99')
  s.el.querySelector('[aria-label=減少一包]').click()
  await nextTick()
  expect([s.n.value, s.note()]).toEqual([9, ''])
  await s.type('99')
  s.max.value = 12
  await nextTick()
  expect(s.note()).toBe('')
})
