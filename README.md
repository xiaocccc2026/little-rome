# 《羅馬小城》Little Rome

在瀏覽器裡蓋一座像素風的羅馬小城。手機、電腦都能玩，不用安裝。

**開始玩：https://xiaocccc2026.github.io/little-rome/?v=0.2.57**

![秋天的小城](docs/screenshots/season-autumn.jpg)

## 現在可以玩什麼
- 跟著畫面上的目標走：蓋住宅、讓人口長大、蓋農場、過完第一年。
- 鋪路、蓋住宅、蓋農場：城市先挑好地方給你看，按「確定」工人就去蓋。
- 房子接得到路、有人住、有糧食，就會從帳篷一路變成大宅；沒糧食會變差。
- 點任何一棟建築，看它現在缺什麼。
- 顧問會看真實數字，告訴你最急的一件事。
- 春夏秋冬，草地和樹會變色，冬天會下雪。
- 自動存檔，下次開頁接著玩。繁體中文、English、日本語。

## 已知問題
- 只能蓋道路、住宅和麥田，不能拆，也不能自己指定位置（可以按「換一塊」）。
- 推車載的貨只是動畫，和倉庫存量沒有連動。
- 軍團和貿易還沒接進遊戲。
- 正在走路過來的移民不會存檔，重開後會重新出發。

## 給開發者
- 設計：[docs/design.md](docs/design.md)；進度：[docs/progress.md](docs/progress.md)；素材來源：[assets/CREDITS.md](assets/CREDITS.md)
- 測試：`node --test tests/*.test.js`；用真的瀏覽器檢查：`node tools/browser-check.mjs`
- 每次改版，`src/main.js` 的 `APP_VERSION`、`index.html` 和這裡的連結要一起改版號。

## 授權
- 程式碼：MIT License（見 [LICENSE](LICENSE)）
- 圖像素材：CC BY 4.0（見 [LICENSE-ASSETS.md](LICENSE-ASSETS.md)），使用時請標示來源

## Tech Stack
- Phaser 3.90 (jsDelivr CDN,不打包)
- JavaScript ES modules（src/main.js 載入）, Node test
- GitHub Actions CI, GitHub Pages CD
- IndexedDB 存檔(schema v3), i18n zh-TW/en/ja
- Copilot/Kilo/Aider/OCC寫程式,小C PM審查
