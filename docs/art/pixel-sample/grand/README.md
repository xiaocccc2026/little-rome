# 第四批素材（#68、#70、#72、#73、#75、#76、#77）

規格跟前三批一樣：16 位元像素、32 色、每格 48×24、光從左邊來，圖裡沒有地面影子。`x, y` 是最前面那一格，`anchor` 對齊那一格的下角。尺寸和對齊點在 `grand.json`。

遊戲現在不載入這裡的檔案。做到哪張票，再把用到的圖搬進 `assets/`，並把 `grand.json` 裡那幾筆加進程式。圖由 `python3 grand.py` 產生，在 `docs/art/pixel-sample/` 底下執行，要先有第三批的 `expansion/`。

![白天](scene-day.png)
![夜晚](scene-night.png)
![冬天](scene-winter.png)

## #68 設定

`icon-settings`，22×22。

## #70 晝夜和天氣

| 檔案 | 用在哪裡 |
|---|---|
| `lit-house-0` 到 `-7`，`lit-house-2b` 到 `-7b`、`-2c` 到 `-7c` | 亮燈的窗戶，尺寸和對齊點同原圖，疊在深藍色上面。前面的建築擋住時，燈也要被擋住 |
| `torch` | 4 格動畫，每格約 0.12 秒。`anchor` 是柱腳，插在路邊 |
| `torch-light` | 火把下的地面亮塊，用點陣畫的，不是光暈。可用可不用 |
| `rain`、`splash`、`snow`、`snow-big` | 雨絲、水花、兩種雪花 |

示意圖的深藍色是 `#1f3a5c`，蓋 54%。

### 冬天的屋頂和農田

冬天地面是白的，屋頂卻沒有雪、小麥還是金黃色。這 40 張補上：名稱是原圖加 `-winter`，尺寸和對齊點跟原圖一樣，冬天直接換圖就好。

- 有的：`house-0` 到 `-7`（含 `b`、`c`）、`temple`、`theater`、`granary`、`warehouse-1` 到 `-3`、`market`、`workshop-pottery`、`workshop-oil`、`workshop-wine`、`school`、`bathhouse`、`library`、`well`、`small-temple`、`clinic`、`farm-wheat`、`farm-vineyard`、`farm-vegetable`、`farm-olive`。
- 沒有的照用原圖：城牆、競技場、水道橋、施工中、燒壞的。

## #72 城市評價

| 檔案 | 用在哪裡 |
|---|---|
| `small-temple`、`clinic` | 小神殿 2×2、診所 1×1，各有 `-damaged` |
| `icon-faith`、`icon-health`、`icon-safety`、`icon-wealth` | 信仰、醫療、治安、繁榮，22×22 |

## #73 競技場和水道橋

| 檔案 | 用在哪裡 |
|---|---|
| `arena-site-1`、`-2`、`-3` | 競技場 5×5 的三段工程：地基、第一層、看台 |
| `arena`、`arena-festival` | 完工、節慶時坐滿人 |
| `arena-damaged` | 燒壞的樣子 |
| `aqueduct-x`、`aqueduct-y` | 直段。拱門下可以走人走車，跨路直接用這張 |
| `aqueduct-x-end`、`aqueduct-y-end` | 直段的尾端：前面那一格（x 加 1 或 y 加 1）沒有接東西時用 |
| `aqueduct-corner-en`、`-es`、`-wn`、`-ws` | 轉角。`e` 接 x 加 1，`w` 接 x 減 1，`s` 接 y 加 1，`n` 接 y 減 1 |
| `aqueduct-x-wall`、`aqueduct-y-wall` | 跨城牆。這張已經畫了那一格的城牆，取代原本的 `wall-y` 或 `wall-x` |
| 上面幾種的 `-dry` | 沒接到水 |
| `aqueduct-x-site-1` 到 `-3`、`aqueduct-x-damaged`（`y` 也有） | 施工中、荒廢 |
| `aqueduct-source` | 城北的水源 |
| `fountain`、`fountain-dry` | 噴水池，有水是 4 格動畫，每格約 0.15 秒 |

人走在拱門下時，先畫人，再畫水道橋。

## #75 圖鑑和徽章

`badge-won`、`badge-locked` 是 32×32 的底框。15 個 `emblem-*` 是 16×16，放在底框左上角起算 (8, 7) 的位置。

| 檔案 | 適合的徽章 |
|---|---|
| `emblem-house`、`-well`、`-road`、`-school`、`-bath` | 第一間房子、第一口水井、鋪路、學校、浴場 |
| `emblem-bread`、`-nofire`、`-trade`、`-coins` | 一整年沒人沒飯吃、一季沒失火、賣出 100 份貨、國庫 |
| `emblem-star`、`-people`、`-mask`、`-festival` | 四項評價到 60、人口、三位隱藏人物、節慶 |
| `emblem-arena`、`-arch` | 競技場、凱旋門 |

## #76 明信片

`postcard-wide` 是 320×200，`postcard-tall` 是 216×270，放大 5 倍剛好是 1600×1000 和 1080×1350。中間透明的地方放照片。`grand.json` 裡的 `window`、`text`、`stamp` 是照片、文字、印章的位置（放大前）。`postmark` 是 48×48 的小印章。

## #77 裝到手機桌面

`app-icon-512`、`app-icon-192`，以及四周留白的 `app-icon-maskable-512`。
