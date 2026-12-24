import { createRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { safePath } from '@/lib/safePath'
import { recoverFromLoadFailure } from './recover'

/* meta：
   - member  要登入
   - admin   要登入而且是管理員（不是的話由 App.vue 顯示「沒有權限」）
   - guest   已登入的人不用看（登入、註冊）
   - either  訪客和會員都能看，但內容不同，要先確認是誰（購物車）
   - title   分頁標題 */
const member = (title) => ({ member: true, title })
const admin = (title) => ({ member: true, admin: true, title })

const routes = [
  { path: '/', name: 'home', component: () => import('@/views/shop/HomeView.vue') },
  {
    path: '/beans',
    name: 'beans',
    component: () => import('@/views/shop/BeansView.vue'),
    meta: { title: '全部豆子' },
  },
  {
    path: '/beans/:id(\\d+)',
    name: 'bean',
    component: () => import('@/views/shop/BeanView.vue'),
    meta: { title: '咖啡豆' },
  },

  {
    path: '/register',
    name: 'register',
    component: () => import('@/views/account/RegisterView.vue'),
    meta: { guest: true, title: '註冊' },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/account/LoginView.vue'),
    meta: { guest: true, title: '登入' },
  },
  {
    path: '/cart',
    name: 'cart',
    component: () => import('@/views/account/CartView.vue'),
    meta: { either: true, title: '購物車' },
  },
  {
    path: '/checkout',
    name: 'checkout',
    component: () => import('@/views/account/CheckoutView.vue'),
    meta: member('結帳'),
  },
  {
    path: '/orders/:id(\\d+)/result',
    name: 'order-result',
    component: () => import('@/views/account/OrderResultView.vue'),
    meta: member('付款結果'),
  },
  {
    path: '/orders',
    name: 'orders',
    component: () => import('@/views/account/OrdersView.vue'),
    meta: member('我的訂單'),
  },
  {
    path: '/orders/:id(\\d+)',
    name: 'order',
    component: () => import('@/views/account/OrderView.vue'),
    meta: member('訂單明細'),
  },

  { path: '/admin', redirect: '/admin/products' },
  {
    path: '/admin/products',
    name: 'admin-products',
    component: () => import('@/views/admin/ProductsView.vue'),
    meta: admin('商品管理'),
  },
  {
    path: '/admin/products/new',
    name: 'admin-product-new',
    component: () => import('@/views/admin/ProductFormView.vue'),
    meta: admin('新增商品'),
  },
  {
    path: '/admin/products/:id(\\d+)/edit',
    name: 'admin-product-edit',
    component: () => import('@/views/admin/ProductFormView.vue'),
    meta: admin('編輯商品'),
  },
  {
    path: '/admin/orders',
    name: 'admin-orders',
    component: () => import('@/views/admin/OrdersView.vue'),
    meta: admin('訂單管理'),
  },
  {
    path: '/admin/orders/:id(\\d+)',
    name: 'admin-order',
    component: () => import('@/views/admin/OrderView.vue'),
    meta: admin('訂單明細'),
  },

  ...(import.meta.env.DEV
    ? [
        {
          path: '/dev/components',
          name: 'dev-components',
          component: () => import('@/views/dev/ComponentsView.vue'),
          meta: { title: '共用元件' },
        },
      ]
    : []),
  {
    path: '/:path(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
    meta: { title: '找不到這一頁' },
  },
]

function scrollBehavior(to, from, saved) {
  // 換頁直接到位：html 的平滑捲動會讓新頁面滑上零點幾秒，這時按按鈕會落空
  if (saved) return { ...saved, behavior: 'instant' }
  if (to.hash) return { el: to.hash }
  if (to.path !== from.path) return { top: 0, behavior: 'instant' }
  // 同一頁只換篩選條件就留在原處；換頁碼回到清單開頭
  return to.query.page !== from.query.page && document.querySelector('#list') ? { el: '#list' } : false
}

export function createAppRouter(history) {
  const router = createRouter({ history, routes, scrollBehavior })

  router.beforeEach((to) => {
    if (!to.meta.member && !to.meta.guest) return
    const auth = useAuthStore()
    // 還在確認身分就先換頁，由 App 顯示讀取中；確認完是訪客或已登入，也由 App 帶走
    if (auth.status === 'restoring') return void auth.restore()
    if (to.meta.guest && auth.isLoggedIn) return safePath(to.query.redirect) ?? '/'
    if (to.meta.member && auth.status === 'guest') return { name: 'login', query: { redirect: to.fullPath } }
  })

  recoverFromLoadFailure(router)
  router.afterEach((to) => setTitle(to.meta.title))
  return router
}

/** 頁面讀到資料後可以換成更具體的標題，例如豆名 */
export function setTitle(title) {
  document.title = title ? `${title}｜豆譜` : '豆譜｜咖啡豆圖鑑，也是一間豆店'
}
