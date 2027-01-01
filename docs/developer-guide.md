# 《羅馬小城》程式指南
對象：接手開發的人。內容照 v0.2.92 的程式寫，不照舊文件。第 7 節的測試和「實測」有一部分是在 v0.2.82 做的。
寫「實測」的，是把程式複製一份、故意漏掉那一步，再跑測試看結果。
## 1. 先看這裡
技術：Phaser 3.90（放專案 `vendor/phaser.min.js`，授權檔在旁邊，不用 CDN）、ES modules、沒有打包、沒有 npm 套件。Node 22（CI 用這版）。

| 要做什麼 | 指令 |
|---|---|
| 本機開遊戲 | 在 repo 根目錄跑 `python3 -m http.server 8000`，開 `http://localhost:8000/`。不能直接點 `index.html`，模組要走 http。不用連外網 |
| 規則測試 | `node --test tests/*.test.js`（或 `npm test`）。四核心約一分鐘，不用網路 |
| 瀏覽器檢查 | `node tools/browser-check.mjs`。要有 Chrome；找不到就設 `CHROME_BIN`。加 `--url <網址>` 檢查線上版，加 `--shots <資料夾>` 另外存兩張截圖（約 6 分鐘） |
| 量整局節奏 | `node tools/playthrough.mjs`，看第 7 節 |

網址參數：
- `?v=0.2.88`：程式不讀它。只是讓網址不同，避開舊的 `index.html` 快取。
- `?title=0`：跳過開場標題，直接進城。
- `?perf=1`：左上角顯示幀數、最慢一幀、慢在哪裡（`src/perf.js`）。
- `?sky=184`：天空直接跳到這一輪的第 184 秒，不用等天黑（`src/main.js`）。
- 主控台的 `window.__littleRome` 就是城市狀態，可以直接看和改。不要拿自己要留的城試。

舊文件還能不能信：

| 文件 | 狀態 |
|---|---|
| `docs/design.md` | 大多可信。**後面的節蓋過前面的節**。過時處列在下面 |
| `docs/progress.md` | 當版本紀錄看。勾選框不準，沒打勾的也已上線。12-21 以前的 `.webp` 圖、圖檔路徑都沒了 |
| `docs/i18n-plan.md` | 只有最後的「三語對照表」有效。前面的 `src/locales/*.json`、`src/i18n/*.ts` 從沒做 |
| `docs/data-standards.md` | 原作數字的參考表。遊戲真正的數字在 `src/balance.js`、`src/public.js`、`src/services.js` |
| `docs/art/pixel-sample/README.md` | 像素規則、錨點說明有效 |
| `docs/plan.md`、`docs/milestones.md` | 過時。模組、版號、CI 門檻都和現在不同 |
| `docs/walk-spec.md`、`docs/walk-free-options.md`、`docs/animation-pipeline.md` | 過時。寫 8 方向 12 格；實際是 4 格、2 排、左右鏡像（`src/people-art.js`） |
| `docs/ideas.md` | 之後可以做的 100 項，照順序排好 |
| `docs/hosting-ads.md` | 還沒做的計畫。現在用 GitHub Pages |
| `ticket-template.md`、`free-resources.md` | 流程說明，和程式無關 |
| `AGENTS.md` | 「先讀」清單含上面過時的文件。只剩回報格式有用 |
| `README.md` | 可信 |
| `assets/CREDITS.md` | 表格有測試保護。開頭說只載入五個資料夾是舊的，還有 `sky/`、`winter/` |

`docs/design.md` 裡已經不對的句子：
- 開頭的「住宅20級」「五羅馬神」「含戰鬥」是願景。實際住宅 8 級，沒有戰鬥，沒有五神。
- #5 說新農場每月 500 糧、葡萄園算糧。實際麥田 160、菜園 80，葡萄園做酒（`FOOD`）。
- #8 說第 5 級要市場、離市中心越近等級越高。實際看 `LEVEL_SERVICES`；距離只決定開局等級。
- #1 的八種建築和目標順序。實際的命令看 `ORDER_KINDS`、第一種開局 34 個目標（`GOALS`）。
- #44 的可燃清單少了後來加的。看 `src/events.js` 的 `BURNABLE`。
- #75 說拆掉的也算蓋過。實際 `demolish()` 會把 `city.built` 減一。
- #57 的節奏表是 v0.2.73 的數字。用 `tools/playthrough.mjs` 重新量。
## 2. 一局怎麼跑
**狀態只有一份。** `src/game-state.js` 的 `createGameState(scenario)` 做出 `city`，是純資料，能直接 JSON 化。`src/main.js` 開頁時建立一個 `city`，之後**永遠是同一個物件**。讀檔、換城、重新開始都用 `Object.assign(city, 新內容)`，再呼叫 `showCity()` 重開 Phaser 場景。

`city` 的主要欄位：
- 錢和時間：`denarii`、`gameDay`、`elapsedGameSeconds`、`speedScale`、`paused`
- 地圖：`roads`、`residences`、`buildings`、`walls`、`projects`（工地）；貨：`foodStock`、`stock`、`harbour`、`deliveries`
- 事件：`events`、`petitions`、`visitors`、`chronicle`；進度：`built`、`goalsMet`、`mostPeople`、`endingDay`、`cheered`、`record`、`scenario`

`population` 是住戶加總，不進存檔。改了住戶要跟著寫 `city.population = populationOf(city)`。

**時間。** 1× 時一天 2 秒（`SECONDS_PER_DAY`）、一月 30 天、一年 360 天。`gameDay` 從 1 開始，由 `elapsedGameSeconds` 算出。一年從春天開始（`src/season.js`）。

**每一幀**（`main.js` 的 `onUpdate`），順序是：
1. 鏡頭、縮放、標籤、地面換季、天空。暫停時也跑。
2. 暫停或正在看全景就到此為止。
3. 用 `clockSpeed(city)` 算速度（卡片快到期時降到 1×），推進時間和 `gameDay`。
4. `advanceEvents(city)`：節慶、柴火、火災、請願，一天一天補做。
5. 換季重畫。
6. 過 30 天：`settleCityMonth` → `writeIssue`（小報）。
7. 每季最後一天拍照。
8. `settleShip`：船離開那刻才結帳，只結一次。
9. 每 6 天（`GROW_DAYS`）：`growthStep`，房子升降級。
10. 每天：`advanceVisitors`、`advanceRecord`、`checkGoals`（徽章、目標、名分、慶祝、結局）、評價、`renderStats`（顧問）。
11. 每 10 天自動存檔。
12. 每幀：`advanceWarehouse`（作坊和推車）、移民、招募員、工人、工地進度、路人。

**規則檔和畫面檔分開：**
- 規則檔：吃 `city`，算或改純資料。不碰 Phaser 和 DOM，用 Node 直接測。
- 畫面檔：`*-view.js`、`*-sheet.js`、`event-card.js`。讀狀態、畫出來、按鈕呼叫規則。不自己定規則。
- `main.js`：把兩邊接起來。Phaser 場景都在這裡。
- 新功能放自己的檔案，`main.js` 只接線。

**例外：** 移民走進城、招募員招人、市場工地的規則寫在 `main.js` 裡，沒有單元測試。`tests/play-city.mjs` 另寫了一份簡化版。改一邊要改另一邊。
## 3. 每個檔案做什麼
遊戲載入的檔列在 `index.html` 的 import map。12 月 25 日晚上加進來的功能排在表的最後面。

| 主題 | 檔案 | 做什麼 |
|---|---|---|
| 狀態和時間 | `main.js` | 入口、Phaser 場景、主迴圈、面板接線 |
| | `game-state.js` | 開局狀態、月結、人口、失業、移民意願 |
| | `balance.js` | 影響節奏的數字：價錢、工時、產量、移民、船價 |
| | `scenarios.js` | 三種開局的差別和目標清單 |
| | `season.js` | 日曆、四季、節慶日期 |
| 下令和建築 | `orders.js` | 命令規格、挑地點、扣錢、推進度、完工 |
| | `demolish.js` | 拆除、退款、搬家、騰地 |
| | `districts.js` | 北區、對岸、城牆 |
| | `aqueduct.js` | 水道橋的路線、哪一段有水、噴水池接不接得到 |
| | `city-art.js` | 每張建築圖的格數、大小、錨點；建築對到哪張圖 |
| | `housing.js` | 住宅升降級和每級需要什麼 |
| | `villa.js` | 貴族別墅（#175）：條件、擴建、退回 |
| | `public.js` | 公共建築的價錢、人力、維護費。同檔的 `createPublicBuilding` 等函式遊戲沒用 |
| 人 | `migration.js` | 移民意願、挑哪間房子 |
| | `townspeople.js` | 街上 12 位市民的名字、家、工作 |
| | `people-names.js` | 三語姓名表 |
| | `people-talk.js` | 點人時的字 |
| | `people-art.js` | 人物和推車的像素圖、走路格 |
| | `street-life.js` | 路人和推車的固定路線 |
| 經濟和貿易 | `economy.js` | 月結公式 |
| | `chains.js` | 三條生產鏈的資料 |
| | `workshops.js` | 原料、作坊、推車、好房子用貨 |
| | `workshop-view.js` | 畫作坊的推車 |
| | `warehouse-stock.js` | 倉庫架子和空位 |
| | `trade.js` | 商船買賣的貨、交易公式 |
| | `harbour.js`、`harbour-view.js` | 船期和結帳；畫商船和岸邊的貨 |
| | `trade-sheet.js` | 交易單 |
| 服務和評價 | `services.js` | 哪棟照顧哪間房子；範圍都在 `SERVICE_RANGE` |
| | `water.js`、`education.js`、`health.js` | 被 `services.js` 呼叫的範圍公式 |
| | `city-rating.js` | 信仰、醫療、治安、繁榮 |
| | `ratings.js` | 繁榮用的公式 |
| | `rating-sheet.js` | 評價面板 |
| 目標和顧問 | `guidance.js` | 目標清單、顧問、找地的快取 |
| | `advisor.js` | 警示門檻 |
| | `titles.js` | 名分、結局 |
| | `codex.js` | 徽章、圖鑑資料 |
| | `record.js` | 徽章要回頭看的紀錄 |
| | `tutorial.js` | 新手引導的五步 |
| 事件、請願、訪客 | `events.js` | 節慶、柴火、火災、卡片 |
| | `event-card.js` | 卡片畫面 |
| | `events-view.js` | 地圖上的節慶裝飾、火和煙 |
| | `petitions.js` | 請願 |
| | `visitors.js` | 詩人、商人、老兵 |
| | `chronicle.js` | 每月小報 |
| 畫面 | `pixel-art.js` | 32 色色盤、地磚、河道、縮放計算 |
| | `ground-paint.js` | 地面：每像素一個 byte，分塊換季 |
| | `critters.js`、`critters-view.js` | 貓、狗、鴿子、羊、炊煙：放在哪裡；畫和走動。不存檔 |
| | `sky.js` | 晝夜、天氣的規則 |
| | `sky-view.js` | 畫夜晚、燈、火把、雨雪 |
| | `ending-view.js` | 升級卡和結局 |
| | `chronicle-view.js` | 小報和相簿面板 |
| | `album.js` | 照片取捨、拍照 |
| | `codex-sheet.js` | 圖鑑面板 |
| | `title-view.js` | 開場標題；`freePlace` 找空格子 |
| | `postcard.js`、`postcard-sheet.js` | 明信片的版面；做明信片的面板 |
| | `tutorial-view.js` | 引導的卡片和框 |
| | `start-sheet.js` | 選開局 |
| | `settings-view.js`、`volume-view.js` | 設定頁、音量 |
| | `perf.js` | `?perf=1` 的讀數 |
| | `i18n.js` | 三種語言的字 |
| 聲音 | `sound.js` | 播放，`sound.play('名字')` |
| | `sound-kit.js` | 音效和旋律的數字 |
| 存檔 | `city-save.js` | 城市 ↔ 存檔，檢查和升級 |
| | `save.js` | IndexedDB、匯出、匯入 |
| | `places.js` | 三座城、分頁鎖 |
| | `places-sheet.js` | 「我的城市」面板 |
| | `settings.js` | `localStorage` 設定，徽章也在這 |
| 12 月 25 日晚上加的 | `details.js`、`details-view.js` | 點房子或建築時的詳情卡片：缺什麼、怎麼補（#128） |
| | `info-map.js`、`info-view.js`、`mood.js` | 資訊地圖的五個問題；住戶滿意度（#128） |
| | `yearbook.js`、`year-view.js` | 年度報告，每月記一次（#129） |
| | `undo.js`、`undo-view.js`、`move.js` | 復原上一個命令；付錢搬建築（#129） |
| | `senate.js`、`policies.js`、`cityhall-sheet.js` | 元老院的信、三項政策、市政廳面板（#116） |
| | `difficulty.js` | 難度、挑戰局、傳承（#126） |
| | `stories.js`、`families.js`、`guests.js`、`story-words.js`、`stories-view.js` | 居民的婚喪、兩位客人（#114） |
| | `harvests.js`、`river-raids.js`、`street-talk.js` | 豐收和旱災、河盜、街上說的話（#115） |
| | `neighbours.js`、`route-map.js` | 三座鄰城、商路、小地圖（#106） |
| | `decor.js`、`decor-bar.js`、`decor-view.js` | 花圃、柏樹、長椅、雕像（#111） |
| | `festive.js`、`festive-view.js` | 節日裝飾、四季花草、市集（#102） |
| | `river-life.js`、`river-life-view.js` | 漁船、鴨子、搬貨的人（#101） |
| | `music.js`、`instruments.js`、`music-player.js` | 音樂：譜、樂器、播放（#117） |
| | `street-sounds.js`、`tap-sounds.js` | 街上的聲音、點建築的聲音（#118） |
| | `sheet-focus.js` | 鍵盤：Esc、Tab、空白鍵（#109） |
| | `pace.js` | 省電時少畫幾幀（#127） |
| | `picture-url.js`、`offline.js` | 圖片網址、離線（#77） |
| | `i18n-control.js`、`i18n-insight.js`、`i18n-rome.js`、`i18n-year.js` | 上面這些功能的字，併進 `i18n.js` |

**19 個檔案遊戲沒有用到。** 只有測試載入它們，改了不影響遊戲：

`cart-logistics`、`census`、`city`、`construction`、`desirability`、`engineering`、`farm-production`、`food`、`labor`、`market`、`milestones`、`religion`、`road-network`、`safety`、`stockpile`、`supply`、`tick`、`walk`、`walker-service`（都是 `.js`）。

其中 `tick.js` 用 `safety.js`，`safety.js` 用 `labor.js`，還是沒接到遊戲。名字會騙人：`tick.js` 不是主迴圈，`city.js` 不是城市狀態，`market.js` 不管市場，`food.js` 不管糧食。
## 4. 存檔和版本
**存在哪裡**
- IndexedDB `little-rome`，版本 2。兩個 store：`saves`、`photos`（鍵都是 `id`）。
- 三座城共六格：第 `n` 座（從 0）的手動檔在 `2n`、自動檔在 `2n+1`（`slotsOf`）。
- 開頁接 `updatedAt` 最新的一格（`lastPlayed`）。「讀取」先讀手動檔，沒有才讀自動檔。
- 設定和徽章在 `localStorage` 的 `little-rome-settings`。不在存檔裡，匯出也不帶。

**三個版本號，不要混：**

| 名字 | 現值 | 意思 |
|---|---|---|
| `DATABASE_VERSION`（`save.js`） | 2 | IndexedDB 的結構 |
| `SAVE_SCHEMA_VERSION`（`save.js`） | 3 | 城市存檔的意思 |
| `EXPORT_VERSION`（`save.js`） | 1 | 匯出檔的外殼 |

**怎麼讀舊檔。** `serializeCity` 去掉 `population` 後複製成 JSON。`restoreCity` 先鋪 `createGameState()` 的預設值，再蓋上存檔的值，接著逐項補舊檔缺的、檢查、不對就丟錯。讀不進來時 `autosaveOn = false`，不會蓋掉壞檔。

`save.js` 的 `migrateEnvelope` 只改版本數字，**不轉換內容**。真正的升級都在 `restoreCity`。

**替 `city` 加一個欄位：**
1. `createGameState` 給預設值，加一句註解。
2. 值只能是能 JSON 化的東西。不要用 `undefined`、`Map`、`Date`、`Infinity`。
3. 第一層的新欄位，舊檔會自動拿到預設值。
4. **巢狀的新欄位不會。** 合併只有一層。像 `events.held` 就要在 `restoreCity` 另外補。
5. 預設值對舊城不合理時（例如「從哪天開始記」），看 `saved.欄位` 有沒有，再用今天算。參考 `eventsFromNow`、`startingRecord(state.gameDay)`、`visitorsFromNow`。
6. 寫一個 `isXxx()` 檢查，`restoreCity` 不通過就 `fail()`。
7. 加測試：存了再讀一樣；刪掉欄位的舊檔讀得進；壞值會被拒絕。照 `tests/petitions.test.js` 的「saves from before the petitions open」寫。

實測：只加欄位、不做檢查，現有測試**不會**提醒你。

**什麼時候升 `SAVE_SCHEMA_VERSION`：** 只有既有欄位的意思變了，靠看欄位分不出新舊時。加欄位不用升。要升的話一起改：
- `save.js` 的 `SAVE_SCHEMA_VERSION`
- `places.js` 的 `importFile`，裡面**寫死了 `> 3`**
- `restoreCity` 只收到 `record.state`，看不到版本號；要自己把它傳進去
- `tests/save.test.js` 寫死 3 和 4 的測試

**升 `DATABASE_VERSION` 就回不去了。** 瀏覽器不准用較小的版本開資料庫。舊程式打開會失敗，改用記憶體，玩家看到一座新城，也存不進去。舊城還在，但舊版讀不到。所以升了以後只能往前修。

**退回舊版的另一個坑：** 不升版本號也可能讀不進。新版存了舊版不認得的值，例如 `events.card.type` 是 `'petition'`、新的 `scenario`、新建築，舊的檢查會拒收。

**匯出、匯入。** `exportFile` 包成 `{ format: 'little-rome-save', version, save }`。`importFile` 上限 5 MB，先過 `restoreCity`，沒問題才寫進手動檔，再刪掉那一格的自動檔和照片。匯出不含照片。

**兩個分頁。** Web Locks，鎖名 `little-rome-place-<n>`。後開的分頁停住，按「改在這裡玩」時用 `BroadcastChannel` 請對方存好放手，3 秒沒回就搶過來。每次寫入前 `isMine` 再確認。瀏覽器沒有 Web Locks 就不擋。
## 5. 版號和上線
**每次改版要改的地方：**
1. `src/main.js` 的 `APP_VERSION`。
2. `index.html`：`<span id="version">`、每一行 importmap、最後的 `src/main.js?v=`。
3. `README.md` 的遊玩連結。**沒有測試檢查**（實測）。
4. `docs/progress.md` 加一行。沒有測試。

1 和 2 漏了，`tests/game-state.test.js`、`tests/i18n.test.js` 會失敗。`index.html` 目前全部同版，可以整檔取代舊版號。

**新增一個 `src/*.js`** 就要在 importmap 加一行，也要在它下面加一行 `modulepreload`（#195，第一次進來時全部模組平行抓，不走瀑布）。漏了，`main.js and everything it imports are versioned` 會失敗。它只認 `from './x.js'` 這種單引號寫法，不認 `import()`。

為什麼每個模組都帶版號：瀏覽器可能拿新的 `main.js` 配舊的 `orders.js`。少一個 export，整個遊戲就打不開。

**上線：** 合併到 `main` 就會由 GitHub Pages 發布。Pages 的設定在 GitHub 上，repo 裡沒有部署 workflow。`ci.yml` 只跑測試，**不負責擋發布**，所以合併前要先看 CI 是綠的。

**確認線上版本：** 等一兩分鐘（剛發布時檔案還在到，第一次打開可能載入失敗，再開一次），開 `https://xiaocccc2026.github.io/little-rome/?v=<新版號>`，看左上角版號。再跑 `node tools/browser-check.mjs --url <網址>`，它會印出版本。

**離線（#77，在 PR #99，合併以後才適用）：**
- 程式裡用到圖片，網址要包在 `pictureUrl()`（`src/picture-url.js`）裡。
- 加、刪或改名圖片以後，跑 `node tools/offline-list.mjs`。改的是 `buildings/`、`pixel/`、`people/`、`effects/` 的圖，還要跑 `node tools/make-atlas.mjs` 重打圖集（#195，第一次進來只抓圖集那兩個檔）。
- 漏了，`tests/offline.test.js` 會失敗並指出是哪一行。
- 網址加 `?sw=off` 會移除離線那一份，存檔不動。懷疑卡在舊版時先試這個。

**退掉壞版：**
1. 先看第 4 節：壞版有沒有升資料庫、有沒有存舊版不認得的值。有的話別退，往前修。
2. 從 `main` 開分支，`git revert -m 1 <合併的 commit>`（一般 commit 不用 `-m 1`）。
3. 版號改成**更大**的新號碼。不要用回舊號，否則快取會混到。
4. 跑測試，開 PR，合併，確認線上。
## 6. 怎麼加東西
每一項最後都要：改版號（第 5 節）、跑全部測試、實際開來玩一次。
### 一種建築（例：小神殿、診所，`git show 02a4042`）
1. **規格 `src/orders.js` 的 `ORDER_SPECS`。** 公共建築先在 `src/public.js` 的 `PUBLIC_BUILDINGS` 寫價錢和人力，再用 `publicOrder('clinic')`。其他的價錢放 `balance.js` 的 `COSTS`，自己寫 `tiles`、`jobs`。`inside`：`true` 城內，`false` 城外，`null` 都可以。
2. **工時：** `balance.js` 的 `WORK`。漏了進度會變 `NaN`，蓋不完。→ `balance.test.js` 會失敗。
3. **計數：** `game-state.js` 的 `built` 加 `kind: 0`。漏了所有存檔都讀不進。→ `city-save.test.js` 失敗。
4. **圖：** 照下面「一張圖」。圖名和 `kind` 不同時，加進 `city-art.js` 的 `ART_BY_KIND`。
5. **按鈕：** `index.html` 的 `.order-grid` 加 `<button id="order-<kind>">`。漏了 `updateLanguage()` 會當掉，開不了遊戲。**規則測試抓不到，只有瀏覽器檢查會。**
6. **文字，三種語言：** `<kind>`（下令）、`label_`、`about_`、`built_`、`orderNoSpot_`，有人工作的再加 `job_`。→ `workshops.test.js`、`codex.test.js`、`townspeople.test.js`。
7. **有照顧範圍：** `services.js` 的 `SERVICE_RANGE` 和 `COVERAGE` **兩個都要**。房子升級要用它，再加進 `housing.js` 的 `LEVEL_SERVICES`。
8. **會燒：** `events.js` 的 `BURNABLE`，而且一定要有 `-damaged` 圖。
9. **當地標**（「住在診所旁」）：`townspeople.js` 的 `LANDMARKS`。
10. **顧問：** 有範圍又能下令的，會自動進 `ORDERABLE`。但要有房子等級缺它，顧問才會叫人蓋。要當工作來源，加進 `JOB_ORDERS`。要算評價，改 `city-rating.js` 的 `CARE` 和 `ratingsOf`。
11. **測試：** `orders.test.js` 有寫死的價目表，要補。服務、火災要自己寫，照 `tests/city-rating.test.js` 的「a small temple is a temple…」。

7、8、9 對一種全新的建築沒有通用測試。漏了不會有人說。
### 一個事件（例：請願是第四種卡片，`git show 26e6436`）
1. **先排日期。** `events.js` 開頭的註解是日曆。任何兩件事要隔 30 天，現在很滿。請願的 `WINDOWS` 也要避開。
2. `workThroughDay` 裡在那天設 `events.card = { type, until }`，並 `news.push({ type: 'card' })`。
3. `cardOf` 的費用表加這一種。**最後一個選項必須免費**，過期會自動選它。
4. `answerCard` 寫每個答案的效果。
5. `isEvents` 的 type 清單加上去。漏了，卡片開著時存的檔讀不進。
6. 要記新東西，放進 `startingEvents`，並照第 4 節第 4 點替舊檔補。
7. **文字：** `card_<type>`、`cardText_<type>`、`answer_<type>_<選項>`、`effect_<type>_<選項>`、`answered_<type>_<選項>`。
8. 地圖上要看得到就改 `events-view.js`。
9. 加的是**節慶**：`season.js` 的 `FESTIVALS`、`event-card.js` 的 `FESTIVAL_NAMES`、`events-view.js` 的 `FESTIVAL_ART`、一張 `festival-*` 圖、三語名稱。

會失敗的測試：`events.test.js`（間隔 30 天、不理卡片也不虧錢、存讀）、`petitions.test.js`、`balance.test.js`、`titles.test.js`。
### 一個請願（例：`well`、`tax`）
1. `petitions.js` 的 `PETITIONS` 加一筆：
   - `find(city, { person, home })`：現在真的成立而且做得到，才回傳物件，否則 `null`。
   - 當場完成的：`cost`、`grant`。
   - 要之後做到的：`days`、`done(city, promise)`、`thanks`（謝禮），或 `keep`。
   - 小孩不該說的：`adult: true`。
2. 蓋建築的直接用 `building('kind', 謝禮)`，鋪路的用 `paving(...)`。
3. **看「這個人的家」的，要加進 `someone()` 裡那行 `id !== 'well' && …`。** 不加只會問第一個人就放棄。
4. `find` 回傳的新欄位會進存檔。在 `isPetitionCard` 加檢查。
5. **文字：** `petition_<id>`、`answer_petition_yes_<id>`、`effect_petition_yes_<id>`、`effect_petition_no_<id>`；是約定的再加 `promise_<id>`。

`petitions.test.js` 會檢查文字、每種都能發生、不理不罰。**不要刪或改舊的 id**，舊檔的 `asked` 記著它。
### 一個目標（例：`firstWell`、`north`）
1. `guidance.js` 的 `GOALS` 加 `{ id, order, progress }`。`progress` 回傳 `[現在, 目標]`。順序就是出現順序。
2. 只給河港或邊境用的，放 `MORE_GOALS`，再把 id 寫進 `scenarios.js` 的 `goals`。
3. 三語加 `goal_<id>`。
4. 目標沒有 `order` 時，顧問要知道怎麼帶。看 `calm`、`marbleAdvice`。新的顧問句子要加 `advice_<key>`。
5. 跑 `node tools/playthrough.mjs`。目標太難會卡住後面全部。

會失敗的測試：`titles.test.js`（兩個目標最多隔 120 天、文字）、`balance.test.js`（凱旋門 50–60 分鐘）、`scenarios.test.js`、`housing.test.js`。
存檔用名字記（`goalsMet`），可以插隊、換順序，**不能改 id**。已經玩過的城會倒回來補做新插的目標。
### 一張圖（例：`clinic.png`）
1. 只用 `assets/palette.json` 的 32 色。透明只有全有或全無。不含地面和影子。
2. PNG 放 `assets/buildings/`。
3. `city-art.js` 的 `CITY_ART` 加 `tiles`、`size`、`anchor`、`height`（影子長度，0 是沒有）。預載會自動帶到。
4. 同樣的 `tiles`、`size`、`anchor` 要在 `docs/art/pixel-sample/` 的 `buildings.json`、`extras/extras.json`、`expansion/expansion.json` 或 `grand/grand.json` 其中一個。別的 JSON 測試不會讀。
5. `assets/CREDITS.md` 加一行。格式要是 `` | `buildings/clinic.png` | ``。
6. 有雪的版本：`assets/winter/<名字>-winter.png`，大小一樣，加進 `WINTER_ART`。
7. 只有規則、還沒有圖：先放 `PENDING_ART`，畫面會用平色塊。
8. `docs/art/pixel-sample/` 底下的 `extras/`、`expansion/`、`grand/` 還有沒用到的圖，先去找。

會失敗的測試：`city-art.test.js`、`credits.test.js`、`sky.test.js`（雪和燈的尺寸）。

另外兩種圖由程式產生，不要手改 PNG：人物改 `src/people-art.js` 後跑 `node tools/generate-people.mjs`；地磚改 `src/pixel-art.js` 後跑 `node tools/generate-pixel-tiles.mjs`。
### 一個徽章（例：`well`，`git show 6d8fed1`）
1. `codex.js` 的 `BADGES` 加 `id: { emblem, won: (city) => … }`。
2. `assets/ui/emblem-<emblem>.png` 和 `CREDITS.md` 一行。
3. 三語加 `badge_<id>`、`badgeHow_<id>`。
4. 要回頭看的事記在 `src/record.js`，並改 `isRecord`。舊檔不能假裝知道以前。
5. `tests/codex.test.js` 的 `CITIES` 補一筆「差一點」和「補上什麼就得到」。漏了會失敗。

徽章跟玩家走，存在設定裡，不在城市裡。
### 一句文字
1. 先查 `docs/i18n-plan.md` 最後的對照表。
2. `src/i18n.js` 的 `zh-TW`、`en`、`ja` 三段都加，`{變數}` 要一樣。
3. 畫面用 `t('key')`，有變數用 `fill('key', { … })`。
4. 固定在 `index.html` 的元素，在 `updateLanguage()` 設文字。
5. 沒有城牆的城，`t()` 會用 `unwalled` 把「城牆裡」這類字換掉。新句子提到城內時看一下。

`i18n.test.js` 檢查三語鍵相同、不空白、變數相同。它不會發現「程式用了沒有的鍵」，那時畫面是空白或直接出錯。
## 7. 怎麼測

| 種類 | 內容 |
|---|---|
| 規則測試 `tests/*.test.js` | 每個規則檔、存檔升級、壞檔拒收、三語、圖的尺寸和顏色、版號 |
| 長局模擬 | 用 `playCity` 玩三到六年，檢查失業、錢、目標間隔、凱旋門時間 |
| 接線檢查 | 幾個測試直接讀 `main.js`、`index.html` 的文字 |
| 瀏覽器 | `tools/browser-check.mjs`：電腦和手機寬都開得起來、5× 人口會過 186、主控台沒有錯誤 |

- **`tests/play-city.mjs`** 不開畫面，照顧問每 15 天下一次令。跟真的遊戲有差：工人和移民不用走路、每棟公共建築每天多一人。差別寫在檔頭。它也不寫小報、不呼叫 `advanceRecord`、`advanceVisitors`、`advanceTitle`。
- **`tools/playthrough.mjs`** 跑六種玩家。加名字（`advisor`、`advisor-oldest`、`advisor-cards`、`homes`、`lazy`、`wild`）多印每個目標。改 `balance.js`、`guidance.js` 後一定要跑。

v0.2.92 的結果（分鐘是 1×）：

| 玩家 | 第一個目標 | 凱旋門 | 目標最長間隔 | 最長沒事做 | 最少的錢 | 失業最高 | 斷糧天數 | 第 6 年人口 | 目標 |
|---|---|---|---|---|---|---|---|---|---|
| 照顧問，每 15 天 | 0.7 | 53.1 | 3.2 | 2.0 | 163 | 15.6% | 0 | 2488 | 34/34 |
| 照顧問，舊屋先住滿 | 0.7 | 55.1 | 3.2 | 2.5 | 585 | 15.9% | 0 | 2372 | 34/34 |
| 照顧問，卡片都付錢 | 0.7 | 51.1 | 3.4 | 1.0 | 480 | 15.7% | 0 | 2412 | 34/34 |
| 先蓋 20 間房再照顧問 | 0.7 | 62.1 | 4.5 | 1.2 | 226 | 21.7% | 0 | 2084 | 34/34 |
| 懶的，每 60 天 | 2.2 | 63.1 | 10.3 | 0.0 | 414 | 35.6% | 0 | 1498 | 34/34 |
| 亂蓋四年，再照顧問 | 6.6 | 沒蓋到 | 44.9 | 0.5 | 2440 | 16.4% | 0 | 1600 | 30/34 |

河港照顧問 30.2 分到結局，邊境 24.6 分，六年都沒有斷糧。

這個工具只量「羅馬路上的小城」。河港和邊境要自己把 `createGameState('port')` 或 `createGameState('frontier')` 交給 `playCity`。
`balance.test.js` 守住第一行：第一個目標 1 分鐘內、凱旋門 50–60 分鐘、最長 3 分鐘有事做、失業 20% 以下。

**沒有任何測試檢查的：**
- `main.js` 場景裡的行為：拖動、縮放、點選、預覽、移民和招募員走路、拆除後的畫面。
- 面板的排版、手機上按不按得到；夜晚、天氣、結局、照片的實際畫面。
- 按鈕按下去的整條流程。瀏覽器檢查只動速度，不下令、不存檔、不換城。
- 真的 IndexedDB 和 Web Locks（測試用 `fake-indexeddb.mjs` 和假的鎖）。
- 順暢度（瀏覽器檢查只印數字，不判斷）；Safari、Firefox、真的手機。
## 8. 容易踩到的地方
**狀態**
- **Phaser 物件不要放進 `city`。** 存檔會 JSON 化整個 `city`，會爆掉。圖和標籤放 `main.js` 的 `Map`，鍵用狀態物件（`houseSprites`、`buildingSprites`、`facilityViews`）。
- **不要換掉 `city`，用 `Object.assign`。** 所有面板都握著同一個物件。換完呼叫 `showCity()` 重開場景，因為畫面的 `Map` 還指著舊物件。
- **執行中不要重新指定 `city.residences`。** 場景裡的 `houses` 是同一個陣列。用 `push`、`splice`。整組換掉就要重開場景。
- **`city` 的第一層欄位都要在 `createGameState` 裡。** 換城用 `Object.assign`，沒列的欄位會從上一座城留下來。

**模組和快取**
- `game-state.js`、`events.js`、`petitions.js`、`orders.js`、`city-rating.js` 等互相 import，有循環。**檔案最外層不要呼叫別的檔的函式**，會在還沒準備好時出錯。`citizens()` 等到第一次用才算，就是為了這個。常數也要小心。
- PNG 沒有帶版號。同名換圖後，玩家可能暫時看到舊圖。要保證更新就換檔名。

**順序和時間**
- 一幀可能跨過好幾天（5× 又掉幀時，最多約 2.5 天）。不要寫 `gameDay === 某天`。用 `passed(n)`，或像 `advanceEvents` 那樣一天一天補。
- `events.day` 是處理到哪天，`gameDay` 是現在。`advanceEvents` 途中兩個不同。
- 月結不含貿易。船的錢只在 `settleShip` 動。兩邊都算會重複。
- `growthStep` 在缺糧時是降級，不是不動。
- `Math.random` 不要用在規則裡。用 `roll(events)` 或 `roll(petitions)`，種子才會存檔。多擲一次會讓後面全部不同，所以請願有自己的種子。

**座標和圖**
- 建築的 `x, y` 是**最前面**那一格，往 `x-寬+1`、`y-深+1` 佔。
- 畫面的 iso x ＝ 城市 x ＋ 4。`riverKind` 要傳 `x + 4`。城市座標有負數。
- `siteArt` 只看寬度：**寬 3 一定用凱旋門的工地圖，寬 5 一定用競技場的**。再加一種 3×3 或 5×5 的建築，要先改這裡。
- 水道橋在 `city.aqueducts`，不在 `buildings`，因為它可以和路、直的城牆同一格。`takenTiles(city, …)` 後面的參數是「不要算進去的」。
- 蓋或拆了會影響水的東西，要呼叫 `updateWater(city)`。`wet` 是算出來的。
- 住宅樣子由座標決定（`houseLook`），不要存。
- 失火時 `artFor` 會要 `<圖>-damaged`。沒有這張圖，那座城的存檔會讀不進。

**效能**
- `adviceFor` 在每次 `renderStats()` 都會跑（至少每天一次），找地最貴。答案靠 `layoutOf` 的字串快取。找地結果會受新欄位影響時，要把它加進 `layoutOf`。
- 地面不要整張重畫。用 `repaintAround(格子)`。換季由 `ground.step()` 分塊做，每幀約 3 ms。

**其他**
- 加一個設定（`settings.js`）要同時改 `GOOD` 和 `defaults`，漏了 `GOOD` 就不會被讀回來。
- 讀檔失敗後 `autosaveOn` 是 `false`，不要「順手」打開，會蓋掉玩家的城。
- 開局就有的建築不能拆（`planDemolish` 看有沒有 `access` 或 `jobs`）。自己塞進 `city.buildings` 的建築要記得帶 `access`。
- 固定路線（`street-life.js`）經過的路不能拆，建築也不能壓上去。`validateRoadRoute` 會直接丟錯，遊戲打不開。

- **新面板**要在 `main.js` 的 `watchSheets` 加一行，面板自己不要接 Esc。漏了 `sheet-focus.test.js` 會失敗。
- 建築換地方（蓋、搬、復原）都要呼叫 `decorGivesWay`，不然裝飾會被壓住。
- 一個月的糧食要連鄰城的小麥一起算：`foodByRoad(city)`。

**已知問題：** 看 GitHub 上還開著的票，順序在 #1。
