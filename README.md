# 《羅馬小城》Little Rome
成品: https://xiaocccc2026.github.io/little-rome/?v=0.2.4
## 進度 2026-12-13
- [x] v0.1.5 系統運作 PR#23 / v0.1.6 美術 PR#24 / v0.1.7 環境音+標籤修復 PR#25/#26
- [x] v0.1.8 地圖鋪滿 PR#29(#27已關) / v0.1.9 拖曳 PR#30 / v0.2.0 縮放 PR#31,CI綠,Pages部署成功
- [x] #32 v0.2.1 人物縮小(人<門高)+公共建築宏偉 PR#34 Copilot,PM截圖目視通過主要項
- [x] #33 v0.2.2 河道收窄+漸層水流 PR#36 Copilot(Aider逾時換手);目視河水仍泥黃平坦,開#37續修
- [x] #28 v0.2.3 季節節慶 PR#38 Kilo資料層+Copilot視覺補完(Kilo逾時,PM退回補繪製)
- [x] #35 v0.2.4 城鎮置中擴大+缺陷修復 Copilot,PM審查修橋柱
- [ ] #37 v0.2.5 河水顏色/水流/河岸不對稱/幽靈建築 Copilot已回寫,工作區未過執行風險檢查,等K.C.確認放行
- [ ] #22 建築地形換圖 / #3 走路免費驗證 / #4 本體遷入CD
工具實況:Aider(NVIDIA Mistral Large)單請求逾12分鐘無回應、Kilo免費模型生成失敗/30分鐘逾時,本輪換Copilot接手;OpenCode擱置不重試;Antigravity等Google申訴
版號規則:未到99不往上跳(v0.2.4→v0.2.5依序),畫面顯示版號,連結帶版號參數破快取
PM小C派工審查,PR流程,免費額度優先,交付前截圖目視
## Tech Stack
- Phaser 3.90 (jsDelivr CDN,不打包)
- JavaScript ES modules, Node test
- GitHub Actions CI, GitHub Pages CD
- IndexedDB 存檔(規劃), i18n 外部化(規劃)
- Copilot寫程式,小C PM審查
