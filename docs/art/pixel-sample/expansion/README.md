# 第三批素材（#52、#53、#55、#56、#58）

規格跟前兩批一樣：16 位元像素、32 色、每格 48×24、光從左邊來，圖裡沒有地面影子。`x, y` 是最前面那一格，`anchor` 對齊那一格的下角。尺寸和對齊點在 `expansion.json`。

遊戲現在不載入這裡的檔案。做到哪張票，再把用到的圖搬進 `assets/`，並把 `expansion.json` 裡那幾筆加進程式。

圖由 `python3 expansion.py` 和 `python3 openings.py` 產生，在 `docs/art/pixel-sample/` 底下執行。

![放在城裡的樣子](scene.png)

## #53 作坊和生產鏈

| 檔案 | 用在哪裡 |
|---|---|
| `workshop-oil`、`workshop-wine`、`clay-pit` | 榨油坊、釀酒坊、陶土坑，各 2×2 |
| `farm-olive` | 橄欖園 4×4，跟其他農場一樣 |
| `goods-clay`、`goods-olives`、`goods-grapes`、`goods-oil`，各 `-1` 到 `-3` | 少、半、滿，畫法同 `goods-jars` |
| `cart-clay`、`cart-olives`、`cart-grapes`、`cart-oil` | 推車，格子同 `cart-grain` |
| 上面四種建築的 `-damaged` | 燒壞的樣子，大小和對齊點不變，給 #44 用 |

陶器坊用原本的 `workshop-pottery`，葡萄園用原本的 `farm-vineyard`，葡萄酒的貨堆和推車在 `extras/`。

## 住宅的另外兩種樣子

`house-2b` 到 `house-7b`、`house-2c` 到 `house-7c`，以及各自的 `-damaged`。佔地跟原本的一樣，尺寸和對齊點在 `expansion.json`。用格子的座標決定哪一間用哪一種，同一間房子每次重開都要一樣。大約五成用原本的，三成用 `b`，兩成用 `c`，看起來最自然。

![換著用的樣子](houses-mixed.png)

## #55 小報和相簿

`icon-news`、`icon-album`，各 22×22。

## #56 隱藏人物

| 檔案 | 用在哪裡 |
|---|---|
| `poet`、`trader`、`veteran` | 詩人、遠方商人、老兵的走路圖，格子同現有人物 |
| `statue-poet` | 詩人送的小雕像 1×1 |
| `portrait-*-unknown` | 還沒遇過的影子，32×32 |
| `portrait-poet`、`portrait-trader`、`portrait-veteran` | 遇過以後換成這張，大小一樣 |

## #58 三種開局

`opening-road`、`opening-port`、`opening-frontier`，各 160×96。放大時用整數倍。

## #52 往外擴（可用可不用）

票上寫用現有的城牆就好。這些先畫好備用：

| 檔案 | 用在哪裡 |
|---|---|
| `wall-new-x`、`-y`、`-tower`、`-gate-x`、`-gate-y` | 有紅磚線的新牆，跟舊牆同高同寬，可以直接相接 |
| `wall-new-site-x-1`、`-2`（`y` 也有）、`wall-new-tower-site`、`wall-new-gate-site-x`、`-y` | 施工中 |
| `wall-old-x-1`、`-2`（`y` 也有） | 舊牆拆掉後剩下的牆腳 |
| `wild-0` 到 `wild-14`、`wild-15-0` 到 `-3` | 荒地，數字的算法跟道路一樣；四邊都相連時用 `wild-15-*` 輪流 |
| `rock-*`、`bramble-*`、`dead-tree`、`survey` | 石頭、荊棘、枯樹、測量標竿 |

## 人物和推車怎麼加

走路圖由 `src/people-art.js` 產生。`people-art.diff` 是改法，已經包含 `extras/` 那三張（消防隊員、載酒和載大理石的推車）。在專案根目錄執行 `patch -p1 < docs/art/pixel-sample/expansion/people-art.diff`，再執行 `node tools/generate-people.mjs`。#42 或 #44 已經加過的部分，照著補缺的就好。
