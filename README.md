# 《羅馬小城》Little Rome
成品: https://xiaocccc2026.github.io/little-rome/?v=0.2.7
## 進度 2026-12-13
- [x] v0.1.5 系統運作 PR#23 / v0.1.6 美術 PR#24 / v0.1.7 環境音+標籤修復 PR#25/#26
- [x] v0.1.8 地圖鋪滿 PR#29 / v0.1.9 拖曳 PR#30 / v0.2.0 縮放 PR#31
- [x] v0.2.1 人物縮小 PR#34 / v0.2.2 河道收窄 PR#36 / v0.2.3 季節節慶 PR#38 / v0.2.4 密度缺陷 PR#39
- [x] v0.2.5 河水藍綠 PR#42 / v0.2.6 美術 PR#44 / 走路驗證計劃 PR#43 / v0.2.7 存檔migration PR#45(37測試)
- [ ] #46 v0.2.8 缺陷:版號顯示仍v0.2.6/人物上屋頂/橋碼頭劇場/建築穿插 Owner Copilot 派工中
- [ ] #47 v0.2.9 河岸不對稱/住宅多樣/城牆圍合 Owner Kilo 派工中
- [ ] #48 walk.js走路邏輯模組+測試 Owner Open Claude Code 派工中
- [ ] #22 建築地形換圖 / #3 走路素材實測 / #4 本體遷入CD
目視(12:31 v0.2.7網址):地圖鋪滿/面板收合/標籤關/河水藍綠/人物約門高0.8/運行中;缺陷見#46/#47
工具實況:Copilot最穩;Kilo/OCC本輪平行派工;OpenCode擱置不重試;Antigravity等Google申訴;Aider與OCC共用NVIDIA 40rpm
版號規則:未到99不往上跳,畫面顯示版號,連結帶版號參數破快取;每版含模組變更也必須同步index版號
PM小C派工審查,PR流程,免費額度優先,交付前截圖目視
## Tech Stack
- Phaser 3.90 (jsDelivr CDN,不打包)
- JavaScript ES modules, Node test
- GitHub Actions CI, GitHub Pages CD
- IndexedDB 存檔(schema v2 migration), i18n zh-TW/en/ja
- Copilot/Kilo/Aider/OCC寫程式,小C PM審查
