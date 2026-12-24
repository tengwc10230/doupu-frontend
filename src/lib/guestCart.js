import { ApiError, api } from './api'
import { FLAVORS, PROCESSES, ROASTS, WEIGHTS } from './labels'
import { local } from './storage'

const KEY = 'doupu.guest'
const MOST = 20 // 和後端一樣：同一規格的上限

const isId = (n) => Number.isInteger(n) && n > 0
const isLine = (l) =>
  isId(l?.variantId) &&
  isId(l.productId) &&
  isId(l.quantity) &&
  l.quantity <= MOST &&
  Object.hasOwn(WEIGHTS, l.weight) &&
  l.product?.id === l.productId &&
  typeof l.product.country === 'string' &&
  typeof l.product.name === 'string' &&
  Object.hasOwn(ROASTS, l.product.roast) &&
  Object.hasOwn(FLAVORS, l.product.flavor) &&
  Object.hasOwn(PROCESSES, l.product.process)

const missing = () => new ApiError(404, { code: 'NOT_FOUND', message: '找不到這支咖啡豆，可能已經下架' })
function check(quantity, stock) {
  if (quantity > stock) {
    const available = Math.min(stock, MOST)
    const message = available ? `庫存不足，目前最多可買 ${available} 包` : '這個規格已經售完'
    throw new ApiError(409, { code: 'INSUFFICIENT_STOCK', message, available })
  }
  if (quantity > MOST)
    throw new ApiError(409, { code: 'QUANTITY_LIMIT', message: `每個規格最多買 ${MOST} 包`, available: MOST })
}

/**
 * 還沒登入時的購物車，存在 localStorage。
 *
 * - 只存編號、數量和顯示用的豆名；價格和庫存每次都用 GET /products/{id} 重讀。
 * - read、add、setQuantity、remove 回傳的購物車和後端的格式一樣，品項 id 就是規格編號。
 * - 存的內容壞掉就當作沒有。localStorage 不能用時改放記憶體，關掉分頁就沒了。
 */
export function guestCart() {
  let memory = null // localStorage 存不進去時才用
  const known = new Map() // 商品編號 → 這次讀到的商品，null 代表下架了

  function lines() {
    if (memory) return memory
    try {
      const saved = JSON.parse(local.read(KEY)).filter(isLine)
      return saved.filter((l, i) => saved.findIndex((o) => o.variantId === l.variantId) === i)
    } catch {
      return []
    }
  }
  function save(next) {
    const text = next.length ? JSON.stringify(next) : null
    local.write(KEY, text)
    memory = local.read(KEY) === text ? null : next
  }
  const find = (variantId) => lines().find((l) => l.variantId === variantId)

  /** 改成這個數量；原本沒有的放在最後 */
  function put(line) {
    const all = lines()
    const at = all.findIndex((l) => l.variantId === line.variantId)
    save(at < 0 ? [...all, line] : all.map((l, i) => (i === at ? line : l)))
  }

  /** 拿出來並從購物車拿掉；已經不在就回傳 undefined */
  function take(variantId) {
    const line = find(variantId)
    if (line) save(lines().filter((l) => l.variantId !== variantId))
    return line
  }
  /** 拿出來卻沒用到，放回最前面 */
  function putBack(line) {
    const quantity = Math.min(MOST, line.quantity + (take(line.variantId)?.quantity ?? 0))
    save([{ ...line, quantity }, ...lines()])
  }

  const variantOf = (l) => known.get(l.productId)?.variants.find((v) => v.id === l.variantId)

  function view() {
    const items = lines().map((l) => {
      const variant = variantOf(l)
      const price = variant?.price ?? null // 下架或還沒讀到，不知道價格
      return {
        id: l.variantId,
        variantId: l.variantId,
        quantity: l.quantity,
        weight: l.weight,
        price,
        stock: variant?.stock ?? l.quantity, // 庫存夠卻買不到，畫面就會說是下架
        subtotal: price * l.quantity,
        available: Boolean(variant) && variant.stock >= l.quantity,
        product: known.get(l.productId) ?? l.product,
      }
    })
    return {
      items,
      total: items.reduce((sum, i) => sum + (i.available ? i.subtotal : 0), 0),
      count: items.reduce((sum, i) => sum + i.quantity, 0),
    }
  }

  async function look(id) {
    const product = await api.get(`/products/${id}`, { auth: false }).catch((e) => {
      if (e.status === 404) return null
      throw e
    })
    known.set(id, product)
  }

  return {
    lines,
    take,
    putBack,
    view,
    clear: () => save([]),
    /** 每一項的價格和庫存都讀過了 */
    complete: () => lines().every((l) => known.has(l.productId)),

    async read() {
      await Promise.all([...new Set(lines().map((l) => l.productId))].map(look))
      return view()
    },
    async add(variantId, quantity, productId) {
      await look(productId)
      const product = known.get(productId)
      const variant = product?.variants.find((v) => v.id === variantId)
      if (!variant) throw missing()
      const total = quantity + (find(variantId)?.quantity ?? 0)
      check(total, variant.stock)
      const { id, country, name, roast, flavor, process, notes } = product
      const info = { id, country, name, roast, flavor, process, notes }
      put({ variantId, productId, quantity: total, weight: variant.weight, product: info })
      return view()
    },
    async setQuantity(variantId, quantity) {
      const line = find(variantId)
      if (!line) throw missing() // 在別的分頁移除了
      check(quantity, variantOf(line)?.stock ?? 0)
      put({ ...line, quantity })
      return view()
    },
    async remove(variantId) {
      take(variantId)
      return view()
    },
  }
}
