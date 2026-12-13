# 《羅馬小城》Little Rome
成品: https://xiaocccc2026.github.io/little-rome/?v=0.2.13
## 進度 2026-12-13
- [x] v0.2.5 河水 PR#42 / v0.2.6 美術 PR#44 / v0.2.7 存檔migration PR#45
- [x] v0.2.8 缺陷 PR#49(目視未過:橋碼頭穿屋) / walk.js PR#50(64測試)
- [x] v0.2.9 橋碼頭 PR#52(目視:市民不上屋,橋北端/碼頭仍缺陷)
- [!] v0.2.10 河岸住宅城牆 PR#53 + v0.2.11 PR#55 + v0.2.12防護 PR#57:地圖空白未渲染,已回退
- [x] v0.2.13 緊急回退v0.2.9內容 PR#58,CI/Pages綠,截圖確認中
- [ ] #56 渲染根因 / #59 河岸v0.2.14 / #60 住宅v0.2.15 / #61 城牆v0.2.16(拆小逐件截圖)
- [ ] #22 建築地形換圖 / #3 走路素材實測 / #4 本體遷入CD
工具實況:Copilot最穩(每件2-7分);Kilo 900秒逾時半成品不合併;OCC walk.js成功;Aider/OCC共用NVIDIA 40rpm;OpenCode擱置;Antigravity等Google申訴
版號規則:未到99不往上跳,畫面顯示版號,連結帶版號參數;模組變更也同步index版號;美術票拆小逐件截圖
PM小C派工審查,PR流程,免費額度優先,交付前截圖目視
## Tech Stack
- Phaser 3.90 (jsDelivr CDN,不打包)
- JavaScript ES modules, Node test(64項)
- GitHub Actions CI, GitHub Pages CD
- IndexedDB 存檔(schema v2), i18n zh-TW/en/ja
- Copilot/Kilo/Aider/OCC寫程式,小C PM審查
