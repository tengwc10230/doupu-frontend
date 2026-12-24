# 豆譜（前端）

線上咖啡豆商店。Vue 3.5（Composition API）、Vite 8、Tailwind CSS 4、Vue Router、Pinia、Vitest。

作品展示用，付款走綠界測試環境，不會真的收款或出貨。

- 商店：https://doupu-frontend.vercel.app
- API 文件：https://doupu-backend.vercel.app/api/docs
- 後端原始碼：https://github.com/tengwc10230/doupu-backend

## 測試帳號

| 身分 | Email | 密碼 |
|---|---|---|
| 一般會員 | `member@doupu.example` | `doupu-member-2026` |
| 管理員 | `admin@doupu.example` | `doupu-admin-2026` |

付款用綠界公開的測試卡：`4311-9522-2222-2222`，有效期限填未來任一月份，安全碼任意三碼，簡訊驗證碼 `1234`。
請不要填真的卡號、地址或電話。測試帳號任何人都能用，資料會不定期恢復原狀。

## 啟動

```sh
npm install
cp .env.example .env   # VITE_API_URL 指向後端
npm run dev            # http://localhost:5173
npm test
npx playwright test   # 用真的瀏覽器走正式網址，見下面
npm run build
npm run fonts          # 改了文案或展示商品後，重新產生字型檔（會下載原始字型）
npm run og             # 改了圖版畫法、上架或改了豆子後，重畫分享預覽圖（要有 Chrome，會用 4302 埠）
```

部署在 Vercel，`VITE_API_URL` 設為 `https://doupu-backend.vercel.app/api`。這個值在建置時寫入，改了要重新部署。

## 分享預覽

貼到 LINE、Facebook 時的標題和圖。`vercel.json` 看瀏覽器名稱，只把爬蟲的 `/beans/{id}` 送到 `api/share.js`，由它把豆名、介紹和圖寫進 HTML；客人拿的仍是靜態檔，不會變慢，後端掛掉也不影響。

- 圖在 `public/og`，由 `npm run og` 預先畫好，`server/plates.json` 記下每張圖畫的是什麼。兩者要一起 commit。
- 新上架、或改過產地、烘焙度、風味、處理法的豆子，重跑以前用首頁那張圖，文字一直是最新的。
- `/sitemap.xml` 也由 `api/share.js` 產生，最多慢一小時。

## 瀏覽器測試

`e2e/` 用 Chrome、Safari 引擎（WebKit）、Firefox，以及 iPhone、Android 尺寸，操作真的網站和綠界測試環境。第一次先執行 `npx playwright install webkit firefox`；Chrome 用電腦上安裝的。

| 檔案 | 測什麼 |
|---|---|
| `journey` | 挑豆子、註冊、改購物車、付款、看訂單，每種瀏覽器都走完 |
| `payment` | 驗證碼打錯、付到一半返回、重複付款、取消後才付款 |
| `browse` | 篩選、排序、換頁、讀取失敗、每種寬度的排版 |
| `a11y` | 自動無障礙檢查 |
| `shop-only` | 只用鍵盤、連按、斷線、回應遺失、登入過期、後台增刪改 |

- 只跑一部分：`npx playwright test journey --project=iphone`。
- 換網址：設定 `E2E_URL` 和 `E2E_API`。
- 會留下 `e2e-` 開頭的會員和訂單，也會用掉庫存（跑一次約買走 20 包喜拉朵半磅，現貨 45 包）。要清掉就用後端的 `demo:reset`，它會連其他訪客的訂單一起刪。註冊每個 IP 每小時限 30 次，全部跑一次約用掉 6 到 10 次。

## 目錄

| 位置 | 內容 |
|---|---|
| `src/lib` | API 用戶端、中文名稱對照（`labels.js`）、金額與日期格式 |
| `src/stores` | 登入 `auth`、購物車 `cart`、未登入時記住的豆子 `pending`、提示訊息 `toast` |
| `src/composables/useSession.js` | 登入、註冊、登出、加入購物車的完整流程 |
| `src/press` | 圖版引擎：四塊色版、山形、枝葉、套印動畫；在 Web Worker 裡畫 |
| `src/components/ui` | 共用介面元件 |
| `src/components/bean` | 圖版、縮圖、凡例小版 |
| `api`、`server` | 分享預覽和網站地圖，在 Vercel 的伺服器端跑 |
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
