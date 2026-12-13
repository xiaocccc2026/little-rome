# 《羅馬小城》Little Rome
成品: https://xiaocccc2026.github.io/little-rome/?v=0.2.17
## 進度 2026-12-13
- [x] v0.2.13 緊急回退v0.2.9內容 PR#58,目視渲染正常
- [x] v0.2.14 河岸 PR#63 目視過:斷續水斑/兩岸不對稱(岸邊岩草不明顯)
- [x] v0.2.15 住宅 PR#64 目視:屋頂3色,造型差異弱/偏玩具小屋 -> #65
- [x] v0.2.16 城牆 PR#66 目視:三面連牆+塔樓,無城門/缺口/壓農田 -> #67
- [x] v0.2.17 季節節慶模組 src/season.js(OCC寫/Copilot接手測試,71測試)
- [!] K.C.評v0.2.13畫面仍糟、質疑程式繪圖方法;外部圖像整合待他確認,確認前美術票#65/#67不派工
- [ ] #65 住宅體量造型 / #67 城牆城門 / #22 建築地形換圖 / #3 走路素材 / #4 本體遷入CD
工具實況:Copilot最穩(每件1.5-2.5分);OCC season.js寫完但900秒逾時未寫測試,換Copilot接手;Kilo逾時;Aider/OCC共用NVIDIA 40rpm;OpenCode擱置;Google申訴已獲准還原,agy尚未登入授權未實測
版號規則:未到99不往上跳,畫面顯示版號,連結帶版號參數;模組變更也同步index版號;美術票拆小逐件截圖
PM小C派工審查,PR流程,免費額度優先,交付前截圖目視
## Tech Stack
- Phaser 3.90 (jsDelivr CDN,不打包)
- JavaScript ES modules, Node test(71項)
- GitHub Actions CI, GitHub Pages CD
- IndexedDB 存檔(schema v2), i18n zh-TW/en/ja
- Copilot/Kilo/Aider/OCC寫程式,小C PM審查
