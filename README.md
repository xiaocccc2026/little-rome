# 《羅馬小城》Little Rome
成品: https://xiaocccc2026.github.io/little-rome/?v=0.2.56
## 進度 2026-12-25
- [x] #20 面板（v0.2.56）：狀態列縮成一行，按鈕直接放在地圖上，米色底深色框、和畫面同一套顏色；「欣賞城市」和「環境音」移進 ☰；手機上方少佔約一半
- [x] #8 前五分鐘（v0.2.55）：一天兩秒；畫面上一次給一個目標，按下去就帶你去做；顧問看真實數字說話；住宅吃得飽、接到路、有市場就會一級一級變好；換季時草地和樹跟著變色
- [x] #7 畫面修正（v0.2.54）：點哪一棟就看哪一棟，住宅不再一次跳出 40 個標籤；轉動手機或改視窗大小後城市仍在中央；開場看得到神殿屋頂；缺人的建築上方有小圖示
- [x] #5 下令真的會蓋、#6 存整座城（v0.2.53）：道路/住宅/農場由城市挑地點，先看半透明預覽和花費，確定後工人走過去蓋；錢不夠或沒地方會說原因。存檔版本 3 存整份城市，每個遊戲日自動存，開頁接著上次的城，可「重新開始」；舊存檔讀得進來
- [x] #18 像素人物（v0.2.52）：男、女、老、小、招募員、移民、工人、士兵，4 個斜方向各 4 格；陶罐車從工坊到倉庫、糧車從麥田穿過東門到糧倉，去程有貨、回程空車；移民從通往羅馬的路走進城
- [x] #17、#19、#9 整座城換成像素圖（v0.2.51）：八級住宅、大型建築、農地、碼頭、船、城牆、樹都用 assets/buildings/，不再載入 .webp；位置照 docs/art/pixel-sample/layout.json；影子由地圖畫；河岸轉角補上沙岸
- [x] #4 道路、住宅、建築進 game-state.js（v0.2.50）：畫面、月結讀同一份城市狀態
- [x] #16 像素風1修正（v0.2.49）：河沿格子方向走、岸線直；滾輪一格換一級、縮放不跑掉；2倍像素一樣大（WebGL）；拿掉季節色調固定春天；草地小點減密、橋欄杆橋墩像素化
- [x] #16 像素風1（v0.2.47）：格子48×24、地面/道路/河岸/橋換32色像素圖磚（assets/palette.json+assets/pixel/）、縮放整數倍吸附不平滑、色盤/尺寸/透明度測試、docs/design.md更新
- [x] #4 畫面改用 src/ 模組：每月結算第納里會變、移民看糧食和工作、倉庫貨量用同一份規則
- [x] #3 人口不再卡在 206：移民只搬進走得到路的住宅，沒接路的住宅標示「需要道路」，城市可以繼續自己長大
## 進度 2026-12-21
- [x] 倉庫貨量接線 src/warehouse-stock.js(工坊生產進倉/市場消耗/滿倉出口,fillRate三分切warehouse-1/2/3圖)+住宅底圖羽化融合地形;422測試全過,版號不跳
- [x] 農場/工坊外部圖模組整合 assets/farm/wheat+vineyard.webp(東麥田/西南葡萄園,3.6格寬)+assets/workshop/pottery.webp(東路陶器工坊,2格寬),錨點底中心對齊地格前角,深度依前角,載入失敗fallback程式繪圖;417測試全過,版號不跳
- [x] 穀倉/倉庫/市場外部圖模組整合 assets/supply/granary+warehouse-1~3(貨少/中/全滿)+market.webp,2格寬,深度依地格前角,載入失敗fallback程式繪圖;417測試全過,版號不跳
- [x] 公共建築外部圖模組整合 assets/public/temple.webp+theater.webp,神殿2格/劇場2.3格寬宏偉於住宅,深度依地格前角,載入失敗fallback程式繪圖,標籤上移;417測試全過,版號不跳
- [x] 住宅8級外部圖模組整合 assets/housing/house-0~7.webp,市中心高級邊緣低級,深度依地格前角排序,載入失敗fallback程式繪屋;417測試全過,版號不跳
## 進度 2026-12-14
- [x] v0.2.13 緊急回退v0.2.9內容 PR#58,目視渲染正常
- [x] v0.2.14 河岸 PR#63 目視過:斷續水斑/兩岸不對稱(岸邊岩草不明顯)
- [x] v0.2.15 住宅 PR#64 目視:屋頂3色,造型差異弱/偏玩具小屋 -> #65
- [x] v0.2.16 城牆 PR#66 目視:三面連牆+塔樓,無城門/缺口/壓農田 -> #67
- [x] v0.2.17 季節節慶模組 src/season.js(OCC寫/Copilot接手測試,71測試)
- [x] v0.2.18 i18n三語key+版號一致性測試 PR#72(Copilot,74測試)
- [x] v0.2.19 入侵預警 getInvasionWarning PR#73(OCC原作遺失,Copilot接手,78測試)
- [x] v0.2.20 住宅升級判定 evaluateHousingUpgrade(Aider逾時600s無產出,Copilot接手,82測試)
- [x] v0.2.21 經濟月結算 src/economy.js PR#78(Copilot,91測試)
- [x] v0.2.22 勞工優先分配 src/labor.js PR#79(OCC,112測試)
- [x] v0.2.23 四評級 src/ratings.js PR#80(Kilo未登入,Copilot接手,121測試)
- [x] v0.2.24 消防治安巡邏覆蓋 src/safety.js PR#85(Copilot,131測試)
- [x] v0.2.25 移民遷入判定 src/migration.js PR#86(OCC,154測試)
- [x] v0.2.26 貿易路線價格 src/trade.js PR#87(Aider卡住空檔,Copilot接手,164測試)
- [x] v0.2.27 月推進整合 src/tick.js PR#92(Copilot,172測試)
- [x] v0.2.28 供水覆蓋 src/water.js PR#93(OCC,201測試)
- [x] v0.2.29 穀倉糧食月結 src/food.js PR#94(小C PM自寫,208測試;Aider再次逾時空檔)
- [x] v0.2.30 醫療衛生覆蓋 src/health.js PR#99(Copilot,217測試)
- [x] v0.2.31 教育娛樂覆蓋 src/education.js PR#100(OCC,246測試)
- [x] v0.2.32 宗教神殿覆蓋 src/religion.js PR#101(Copilot,254測試)
- [x] v0.2.33 市集配給覆蓋 src/market.js PR#106(Copilot,263測試)
- [x] v0.2.34 住宅吸引力 src/desirability.js PR#107(OCC,277測試)
- [x] v0.2.35 工程維護倒塌風險 src/engineering.js PR#108(Kilo後端錯誤,Copilot接手,285測試)
- [x] v0.2.36 施工佇列預算材料工人 src/construction.js PR#113(Copilot,294測試)
- [x] v0.2.37 道路連通與建築接路 src/road-network.js PR#114(OCC,PM審查修正,314測試)
- [x] v0.2.38 顧問警示彙整 src/advisor.js PR#115(Copilot,325測試)
- [x] v0.2.39 貨堆可見程度 src/stockpile.js PR#120(Copilot,336測試)
- [x] v0.2.40 服務員沿路覆蓋 src/walker-service.js PR#121(OCC,369測試)
- [x] v0.2.41 城市里程碑 src/milestones.js PR#122(Copilot,379測試)
- [x] v0.2.42 推車物流/碼頭轉運 src/cart-logistics.js PR#127(Copilot,391測試)
- [x] v0.2.43 農場生產/距離損耗 src/farm-production.js PR#128(OCC寫模組502中斷,PM補測試,402測試)
- [x] v0.2.44 人口普查/撫養比 src/census.js PR#129(Copilot,417測試)
- [!] 08:35目視v0.2.35:地圖鋪滿/面板收合/標籤關/載入正常;南牆切河垛口懸浮、帆狀物遮路、橋路未接、農田硬切河岸等缺陷仍在(屬#65/#67美術,等外部圖方向;v0.2.36-38純邏輯視覺未變)
- [!] 20:35目視v0.2.20:地圖鋪滿/面板收合/標籤關/人不巨人;缺陷:南牆橫切河垛口懸浮、東南牆入河無收尾+帆狀物遮路、橋路錯位、農田硬切河岸、大型建築接地弱、牆內西北東北偏空(屬#65/#67美術,等外部圖方向)
- [!] K.C.評v0.2.13畫面仍糟、質疑程式繪圖方法;外部圖像整合待他確認,確認前美術票#65/#67不派工
- [ ] #65 住宅體量造型 / #67 城牆城門 / #22 建築地形換圖 / #3 走路素材 / #4 本體遷入CD
工具實況:Copilot最穩(每件約1分);OCC #71完成但PM切分支遺失diff,Copilot接手;Aider #70逾時600秒無產出,Copilot接手;Kilo未登入(gemini-3-pro-image需kilo auth login)本輪接手;OCC #76/#83獨立完成;Aider #84再次卡住只留空檔,Copilot接手;Aider/OCC共用NVIDIA 40rpm;OpenCode擱置;Google申訴已獲准還原,agy已放下不重試(K.C. 2026-12-13明定);Aider連續逾時空檔,暫停派工,改Copilot/OCC平行+PM自寫補位
版號規則:未到99不往上跳,畫面顯示版號,連結帶版號參數;模組變更也同步index版號;美術票拆小逐件截圖
PM小C派工審查,PR流程,免費額度優先,交付前截圖目視
## Tech Stack
- Phaser 3.90 (jsDelivr CDN,不打包)
- JavaScript ES modules（src/main.js 載入）, Node test
- GitHub Actions CI, GitHub Pages CD
- IndexedDB 存檔(schema v2), i18n zh-TW/en/ja
- Copilot/Kilo/Aider/OCC寫程式,小C PM審查
