# 《羅馬小城》Little Rome

在瀏覽器裡蓋一座像素風的羅馬小城。手機、電腦都能玩，不用安裝。

**開始玩：https://xiaocccc2026.github.io/little-rome/?v=0.4.1**

![秋天的小城](docs/screenshots/season-autumn.jpg)

## 現在可以玩什麼
- 新城從約 60 人、最高 2 級的房子開始：給剛到的一家人蓋房、挖井、鋪一段自己的路，看第一艘商船靠岸，再選先蓋學校還是浴場。之後跟著目標走，人口一級一級往上。
- 鋪路、蓋住宅、農場、蔬菜農場、學校、浴場、圖書館、挖井：城市先挑好地方給你看，按「確定」工人就去蓋。學校、浴場、圖書館會招募人手，給失業的人工作。
- 房子接得到路、有人住、有糧食，就會從帳篷一路變成大宅；沒糧食會變差。最好的大宅旁邊留三格空地，噴水池、神殿、劇場或競技場都照顧得到、大家連續 30 天滿意，就會擴成有花園的貴族別墅（一城最多四座，稅多三成）。
- 點任何一棟建築，看它現在缺什麼。
- 顧問會看真實數字，告訴你最急的一件事。糧食剩不到三個月，地圖上會提醒（旱災預告也算進去）；剩不到一個月時間會慢下來。碼頭交易可以打開「快沒糧時自動買小麥」，放著不管也不會斷糧。
- 春夏秋冬，草地和樹會變色，冬天會下雪。
- 自動存檔，下次開頁按「繼續」接著玩。「我的城市」可以放三座城，也能存成檔案。繁體中文、English、日本語。

## 已知問題
- 軍團還沒接進遊戲。
- 正在走路過來的移民不會存檔，重開後會重新出發。

## 給開發者
- **先看 [程式指南](docs/developer-guide.md)**：每個檔案做什麼、存檔、版號、怎麼加建築和事件、怎麼測
- 設計：[docs/design.md](docs/design.md)；進度：[docs/progress.md](docs/progress.md)；素材來源：[assets/CREDITS.md](assets/CREDITS.md)
- 測試：`node --test tests/*.test.js`；用真的瀏覽器檢查：`node tools/browser-check.mjs`
- 每次改版，`src/main.js` 的 `APP_VERSION`、`index.html` 和這裡的連結要一起改版號。

## 授權
- 程式碼：MIT License（見 [LICENSE](LICENSE)）
- 圖像素材：CC BY 4.0（見 [LICENSE-ASSETS.md](LICENSE-ASSETS.md)），使用時請標示來源

## Tech Stack
- Phaser 3.90（放專案 `vendor/`，不用 CDN、不打包）
- JavaScript ES modules（src/main.js 載入）, Node test
- GitHub Actions CI, GitHub Pages CD
- IndexedDB 存檔(schema v3), i18n zh-TW/en/ja
- Copilot/Kilo/Aider/OCC寫程式,小C PM審查
