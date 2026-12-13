# 免費 8 向行走素材與 3D→2D 選項

本文件只評估可免費取得、且來源聲明為 CC0 1.0 或等效公有領域授權的選項。`free` 不代表授權不會變更；下載前仍須保存來源頁、授權檔與下載版本。

## 候選直接精靈包

| 選項 | 授權 | URL | 優點 | 缺點 | 建議 |
|---|---|---|---|---|---|
| **rgsdev — Hand-Drawn Square Characters** | CC0 1.0；作者網站聲明可商用、無需署名 | [OpenGameArt 頁面](https://opengameart.org/content/hand-drawn-square-characters-animated-8-directions-top-down-free-cc0)；[CC0 1.0 正文](https://creativecommons.org/publicdomain/zero/1.0/) | 顯式提供 8 個方向；128×128 分離 PNG；英雄、基礎角色與少量動作可直接讀取；下載整包的免費版風格一致 | 目前已確認資料中的 walk 只有 4 幀，遠少於規格要求的 12 幀；不等於本規格的完整交付；方向資料也需逐幀人工確認，不可直接當成最終資產 | 適合快速原型、佈局與方向驗證；正式行走週期不建議直接採用，除非另行補出並通過規格驗收 |
| **Metapixelatron — Super Clone Cyborg** | CC0（OpenGameArt 頁面與候選資產目錄載明） | [Isometric Sci-Fi Character Spritesheet](https://opengameart.org/content/isometric-sci-fi-character-spritesheet-super-clone-cyborg-pre-rendered-3d-sprite)；[OpenGameArt node 備份連結](https://opengameart.org/node/101322) | 預烘焙 3D 外觀；有等角感；據資產目錄有 8 個方向及較多動畫幀，可能比手繪 4 幀包更接近正規行走週期 | 最終幀數、每方向排列、幀 1–12 範圍與角色對齊仍須逐張切片、逐幀驗收；高機率只有單一科幻角色，不是羅馬市民角色集；片中視角可能不等於遊戲規格 | 若試用版視覺適合，可作為短期參考或選定包；下載前必須核對確實分方向有 12 個以上 distinct frames |
| **Kenney — 角色與行走模型** | CC0（Kenney 網站聲明） | [Kenney Assets](https://kenney.nl/assets)；[CC0/授權說明](https://kenney.nl/faq)；[Mini Characters](https://kenney.nl/assets/mini-characters-1)；[Blocky Characters](https://kenney.nl/assets/blocky-characters) | 大量低多邊形角色、模型格式可重用、與 Kenney 場景 kit 風格相容；可在 Blender 一次性烘焙成完整 8 向 12 幀 | 多數角色是低角度或方塊風格，不完全符合長相/比例要求；不是可直接拖入 Phaser 的 96 張完成精靈；有些包的模型、材質或動畫內容需逐包確認 | 技術轉烘焙管線的首選環境素材；適合快速產出大量市民變體 |
| **Quaternius — Ultimate Animated Character Pack** | CC0（供應者頁面及各下載包聲明） | [Ultimate Animated Character Pack](https://quaternius.com/packs/ultimatedanimatedcharacter.html)；[Quaternius 首頁](https://quaternius.com/) | 專為遊戲製作的動畫骨架、動作完整、人物變體較多；可 retarget、縮放並離線渲染 | 模糊的低多邊形風格與《羅馬小城》高細節方向差距；下載授權現況可能分代或受新版條款影響，必須核對實際檔案中的授權；需要 Blender 或 Unity/Godot 等額外烘焙步驟 | 最適合 3D→2D pipeline 的角色與動作來源之一 |
| **Quaternius — Universal Animation Library** | CC0（供應者頁面及下載包聲明） | [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) | 提供大量可重用的 humanoid walk/run 動作；可把相同動作套用到不同角色，利於補齊市民、多職業與步態差異 | 不包含完整美術角色；動作格式與骨架可能需 retarget；週期點、角色尺寸與相機角度仍需人工校正 | 與 Universal Base Characters 或客製低多邊形模型搭配，作為動作庫 |

## 3D→2D 產製選項

| 方案 | 工具／來源 | 授權與風險 | 優點 | 缺點 | 建議 |
|---|---|---|---|---|---|
| **Blender 離線烘焙** | [Blender](https://www.blender.org/)；可選 [Sprite Sheet Generator 擴充](https://extensions.blender.org/add-ons/sprite-sheet-generator/)；自製 camera/animation export script | Blender 軟體 GPL；輸出精靈層級版權取決於來源模型與動畫授權。只有來源檔確定為 CC0 才可建立 CC0 最終資產；自行烘焙的成果可明確保留來源清單 | 方向、相機、燈光、比例、透明邊距與背景完全可控；可一次產出正確的 8×12；可批次產生變體；不需要商業授權；可用像素化或 clean 低多邊形風格重畫 | 建置、校對與代理流程成本較高；初版需經常處理 rig、foot slide、方向鏡像與陰影；若旋轉相機而非旋轉角色，容易產生不是直向行走的角度衝突 | **最推薦技術路徑**。做成內部 3D→sprite baker，固定正交相機與帆布尺寸，逐幀輸出後交由驗收腳本檢查 |
| **Quaternius/Kenney 模型烘焙** | Quaternius rigged character + Universal Animation；或 Kenney Blocky/Mini Characters；以 Blender 離線批次渲染 | 模型頁/下載包須逐項確認 CC0；不要假設整個官方網站或下載平台內所有連結都有相同授權 | 可立即取得可動骨架與路徑；角色變體、低成本背景、等角相機都容易控制；與建築 Kit 風格可混合重用 | 模型細節、臉部辨識與羅馬服飾仍不足；需自製或調整衣著、頭髮、工裝等；動畫可能需要 retarget 或 loop 切割 | 建立第一版公民行走集和多職業變體的首選來源 |
| **現成 3D/預烘焙精靈包裁切** | 如 Super Clone Cyborg 等單頁預烘焙資產；以 Pillow、ImageMagick 或 Aseprite 切片 | 必須逐來源確認 CC0；某些頁面中的宣稱需由實際下載檔授權佐證 | 無需 rig；視覺細節較直接；可快速檢驗等角相機與 8 向表現 | 剛性角色數少；無法重畫服裝、身體比例或表情；單一精靈表可能不是 12 格循環；切片可能含重複或間隔幀；方向鏡像不可替代真正繪製方向 | 只作外觀 benchmark 或填充 prototype，不作最終唯一來源 |
| **Aseprite/LibreSprite+手繪重畫** | [Aseprite](https://www.aseprite.org/)（付費）或 [LibreSprite](https://libresprite.github.io/)（免費）；以 Blender 烘焙結果為參考塗層 | 合成精靈若從自有或 CC0 來源重畫，授權可由專案清楚定義；不可直接複製非 CC0 作品或商業 Mixamo 輸出 | 最終能完全符合比例、頭/身/腳方向、anti-phase、12-frame landmarks；可產出最符合 Little Rome 的 Roman citizen visual | 人工工作量最高；要逐方向、逐幀調整；容易出現不一致的輪廓與方向 | 正式最終畫法；可將 Blender 版本視為 pose/pose timing 的控制稿 |
| **Mixamo 或其他商業 motion library** | Adobe Mixamo、Sketchfab 下載包或其他雜項來源 | 不建議直接採用：下載與再散佈條款可能限制、未必是 CC0；角色上傳、帳戶與商業授權須逐條確認 | 動作庫完整、角色 rig 成熟 | 授權不乾淨；不是公有領域資產；可產出精靈但無法保證 free/CC0；強烈不符合本文件無費低風險要求 | 不採用；若組織內已有正式授權，可只作動作參考，不交付成最終免費資產 |

## 我會使用的方案

**主路線：** 以 **Blender** 為唯一動畫烘焙環節，角色選用 **Kenney** 或 **Quaternius** 已驗證 CC0 的 rigged model，動作則優先使用自有/CC0 的 walk clip（或 Quaternius Universal Animation Library）。固定 orthographic camera，渲染 8 個方向，再分出 12 張；透過相同 foot anchor、box size 和 light 的設定產出 96 張。

**資料庫與驗收：** 每個角色目錄保存來源 URL、下載檔 sha256、授權頁快照或授權檔；產出清單保存方向、幀序、動畫 duration、source clip 和 renderer revision。

**Prototype fallback：** rgsdev 4-frame pack 只用於佈局與方向佔位。若確認 Super Clone Cyborg 的 8 方位 sheet 格式與授權完整，可用它做視覺 benchmark，但仍不能替代精確 96-frame 最終集合。

正式驗收前逐項確認：

- 8 方向各自 12 個 distinct frames。
- Frame 12 到 Frame 1 無跳格；行進方向、頭、軀幹、雙足一致。
- 同方向相鄰幀沒有 frozen pose。
- 左右肢為 anti-phase；12 個 pose 有連續 weight shift/limb motion。
- 所有角色的輸出邊界固定、不可用鏡像替代未繪製方向。
- 最終資產只包含來源授權允許再散佈及商用的檔案。

## 可執行驗證計劃

### 1) CC0 8方向素材授權查核清單
- [ ] 來源頁面 URL 已保存並可追溯
- [ ] 授權檔案（LICENSE/CC0 1.0 deed/法律工具連結）已下載備份
- [ ] 下載檔案 SHA256 已計算並記錄
- [ ] 下載日期已記錄
- [ ] 商用權限：確認允許商業用途 ☐
- [ ] 署名要求：確認無需署名或已符合署名條件 ☐
- [ ] 再散佈權限：確認允許修改與再散佈 ☐

### 2) 實際遊戲大小驗收
- [ ] 遊戲實際顯示小圖驗收（不看大圖/原圖放大）
- [ ] 方形路轉彎：上、下、左、右四個正向在路徑轉角處正確切換
- [ ] 斜路段才使用斜向精靈（NE、NW、SE、SW），非斜路不誤用斜向

### 3) 12幀標準
- [ ] 8方向 × 12幀 = 96張 distinct frames 完整齊全
- [ ] 每方向 12幀皆為 distinct frames（無重複/凍結幀）
- [ ] Frame 12 → Frame 1 循環無跳格、銜接平滑
- [ ] Anti-phase：左右肢體呈反相位（左腳前右腳後交替）
- [ ] 頭、身、腳方向在所有幀中一致指向行進方向
- [ ] 不可使用鏡像替代未繪製方向（需獨立繪製/渲染 8 向）
- [ ] 正常走速播放時無滑步（foot sliding）現象

### 4) 失敗備援觸發條件與方案
- [ ] **授權不清**（來源頁/授權檔/再散佈條款任一缺失） → 退回 rgsdev 4幀佔位
- [ ] **幀數不足**（任一方向 < 12 distinct frames） → 退回 rgsdev 4幀佔位
- [ ] **方向錯誤**（斜向/正向混用、鏡像替代、頭身腳方向不一致） → 退回 rgsdev 4幀佔位
- [ ] **備援方案 A**：Blender + Kenney/Quaternius CC0 模型重新烘焙 8向12幀
- [ ] **備援方案 B**：以 Blender 烘焙結果為參考，Aseprite/LibreSprite 手繪重畫 8向12幀

## 模組如何接素材驗收（小圖實際大小目視標準不變）

本專案新增 `src/walk.js` 純邏輯模組，負責 8 向行走的方向判定、12 幀循環索引、手腳反相相位、鏡像方向對照與頭身腳方向一致性檢查。**不處理渲染、不載入圖片、不做視覺比對**，僅提供可測試的純函式供驗收腳本與遊戲主迴呼叫。

### 接點規格

| 模組函式 | 用途 | 驗收腳本如何使用 |
|---|---|---|
| `getDirectionFromVelocity(vx, vy, { allowDiagonal })` | 依速度向量回傳 8 向之一 | 給定路徑段速度，斜路段傳 `true`、直路段傳 `false`，斷言回傳方向符合預期 |
| `getFrameIndex(time, stepFrequency)` | 依時間與步頻回傳 0–11 幀索引 | 以固定 stepFrequency 走完整週期，蒐集 12 個連續幀索引，斷言集合大小 = 12（無凍結幀） |
| `getLimbPhase(frameIndex)` | 回傳該幀左右手腳相位 | 對 12 幀逐幀檢查左腳/右手、右腳/左手反相，確保 180° 相位差 |
| `checkDirectionConsistency(dir, {head,body,feet})` | 檢查三體區是否同向 | 驗收時逐幀餵入美術匯出的中繼資料（JSON），任一幀失敗即判不合格 |
| `getMirrorDirection(dir)` | 取得鏡像方向 | 確認美術未以鏡像替代未繪製方向；若發現 `spriteDir === getMirrorDirection(declaredDir)` 且非對稱方向 → 失敗 |
| `allowDiagonalForRoadType(roadType)` | 依路段類型決定是否啟用斜向 | 直路 `square` 只能出現 N/S/E/W；斜路 `diagonal` 才可出現 NE/NW/SE/SW |
| `getFrameLandmarks()` | 12 幀標準姿態名稱 | 對照美術逐幀標註，確認關鍵幀（接觸、下壓、換腳、經過）皆存在 |

### 素材驗收流程（不變「小圖實際大小目視標準」）

1. **自動化邏輯關卡**（CI 階段，`node --test tests/walk.test.js` 全過）
   - 方向判定、幀索引循環、反相相位、鏡像表、一致性檢查、斜向第 5–8 幀不凍結、12 幀全異、首尾銜接
   - 此關卡**只保證邏輯正確**，不保證圖片視覺正確

2. **中繼資料產出**（美術匯出時同步產生）
   - 每角色每方向 12 張 PNG 對應一份 `frames.json`：
     ```json
     { "direction": "NE", "frames": [
       { "file": "ne_01.png", "head": "NE", "body": "NE", "feet": "NE" }, ... ] }
     ```
   - `head/body/feet` 由美術在 Aseprite/LibreSprite 逐幀標註，或由 3D 烘焙腳本自動寫入

3. **目視關卡（小圖實際大小，1:1 像素不放大）**
   - 在遊戲實際解析度、實際相機距離、實際地圖格子上播放
   - 檢查項目不變：8 向切換正確、斜路才用斜向、12 幀連續無凍結、手腳反相、頭身腳一致、無滑步
   - **此關卡由 PM/美術主管把關，程式不介入、不宣稱已過關**

4. **驗收結果記錄**
   - 通過自動化邏輯關卡 + 目視關卡 → 標記該角色該方向 `PASS`
   - 任一失敗 → 退回重畫/重烘焙，**不**以邏輯測試通過替代目視判斷

### 免責聲明

- `src/walk.js` 通測 **≠** 人物動畫已過關
- 素材本身（PNG、中繼資料）仍須經上述「目視關卡」逐幀、逐方向、逐角色驗收
- 本模組僅提供**可重現、可自動化、可回歸**的邏輯基準，降低人工漏檢機率
