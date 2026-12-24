/* 網站更新後，舊檔案就不在了。手機還原舊分頁時會用存著的舊首頁來要那些檔案，整頁打不開。
   vercel.json 把不存在的 /assets/*.js 導到這裡，由它重新載入，換成新版。
   頁面已經開著、只是換頁時遇到的，由 src/router/recover.js 處理。舊瀏覽器也要能跑，只用舊寫法。 */
if (!window.doupuOpen) {
  var last = 0
  try {
    last = Number(sessionStorage.getItem('doupu.stale')) || 0
    sessionStorage.setItem('doupu.stale', String(Date.now()))
  } catch (e) {
    last = Date.now() // 記不住就不重新載入，免得一直重來
  }
  if (Date.now() - last > 30000) window.location.reload()
}
