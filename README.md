# 豆譜（前端）

線上咖啡豆商店。Vue 3.5（Composition API）、Vite 8、Tailwind CSS 4、Vue Router、Pinia、Vitest。

## 啟動

```sh
npm install
cp .env.example .env   # VITE_API_URL 指向後端
npm run dev            # http://localhost:5173
npm test
npm run build
```

## 目錄

| 位置 | 內容 |
|---|---|
| `src/lib` | API 用戶端、中文名稱對照（`labels.js`）、金額與日期格式 |
| `src/stores` | 登入 `auth`、購物車 `cart`、未登入時記住的豆子 `pending`、提示訊息 `toast` |
| `src/composables/useSession.js` | 登入、註冊、登出、加入購物車的完整流程 |
| `src/press` | 圖版引擎：四塊色版、山形、枝葉、套印動畫；在 Web Worker 裡畫 |
| `src/components/ui` | 共用介面元件 |
| `src/components/bean` | 圖版、縮圖、凡例小版 |
| `src/views` | 頁面：`shop`、`account`、`admin` |

## 給寫頁面的人

- 共用元件都列在開發頁 `http://localhost:5173/dev/components`，每塊附用法；參數寫在元件檔案開頭。
- 路由、標題和進入限制已在 `src/router/index.js`，直接改 `src/views/` 裡對應的檔案。
- 資料用 `api.get('/orders', { query, signal })`。失敗會丟 `ApiError`：`message` 可直接顯示，表單錯誤在 `fields`，斷線是 `isNetwork`。401 不用自己處理。
- 登入頁只要 `await useSession().login(form)`：加入記住的豆子、回到原頁都會做完。要顯示「登入後會把某某放進購物車」，讀 `usePendingStore().item?.label`；`useAuthStore().expired` 表示是登入過期才來的。
- 購物車用 `useCartStore()`：`items`（含 `busy`）、`total`、`count`、`status`、`error`、`canCheckout`、`load()`、`setQuantity(id, n)`、`remove(id)`。失敗時畫面已自動還原，頁面只要接住錯誤並顯示 `message`。建立訂單後呼叫 `load()`。
- 安靜頁面用 `<div class="page">` 加 `PageHeader`，紙底、細線、朱砂一個重點色。整片藤黃、朱砂、深青只留給重要時刻。
- 紙上的朱砂字用 `text-zhu-deep`，朱砂底配白字用 `bg-zhu-field`，對比才夠；`zhu` 只用在圖形。
- 元件的 `<style scoped>` 包在 `@layer components` 裡，頁面上的 Tailwind class 才蓋得過。
