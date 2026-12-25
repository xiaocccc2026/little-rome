# 像素圖第二批

這個資料夾只是素材，遊戲還不會載入。做到哪張票，就把那幾張 PNG 搬進 `assets/buildings/`（人和推車放 `assets/people/`），照 `src/city-art.js` 和 `assets/CREDITS.md` 補一行。

![放在城裡的樣子](scene.png)

圖由 `../extras.py` 產生，只用 32 色色盤。數字在 `extras.json`：

- 有 `tiles` 的和建築一樣，`anchor` 對準最前面那格的下角。前後順序也和建築一樣。
- 有 `frames` 的是動畫，橫排，每格大小看 `frame`，`anchor` 是每格底邊中央。
- `mark-*` 和 `rubble-*` 鋪在地上，畫在所有建築下面。

## #41 選地、拆除

| 檔案 | 用在哪裡 |
| --- | --- |
| `mark-ok`、`mark-no` | 鋪在每一格上。能蓋是綠的，不能蓋是紅的並打叉，不只靠顏色分 |
| `site-1x1-1`、`-2` | 水井、住宅的工地：地基、砌牆 |
| `site-4x4-1`、`-2` | 農場的工地：圍繩整地、翻土搭農舍。2×2 的用現有的 `market-site-1`、`-2` |
| `rubble-1`、`-2`、`rubble-2x2` | 拆掉之後的瓦礫，可以留幾天再消失 |

## #42 碼頭貿易

| 檔案 | 用在哪裡 |
| --- | --- |
| `merchant-in-full`、`-in-empty` | 商船往下游走，載貨、空船。佔 3×1，沿著 x 方向 |
| `merchant-out-full`、`-out-empty` | 商船往上游走 |
| `goods-jars`、`goods-wine`、`goods-sacks`、`goods-marble`、`goods-crates` | 陶器、葡萄酒、小麥、大理石、木箱的貨堆，各 `-1` 少、`-2` 半、`-3` 滿 |
| `cart-wine`、`cart-marble` | 載酒、載大理石的推車，格子和 `cart-grain` 一樣。陶器和小麥用現有的 |

東邊的橋會擋住桅杆，船從上游來、往上游走就好。

## #43 服務範圍

| 檔案 | 用在哪裡 |
| --- | --- |
| `mark-range` | 照顧得到的每一格鋪一張 |

## #44 節慶、冬天、火災

| 檔案 | 用在哪裡 |
| --- | --- |
| `festival-ludi`、`-saturnalia`、`-floralia`、`-vestalia`、`-ceres` | 五個節慶各一座 1×1 的擺設，取代現在用線條畫的裝飾 |
| `goods-firewood-1` 到 `-3` | 冬天的柴火堆 |
| `prefecture`、`prefect` | 消防隊 1×1，和提水桶的隊員走路圖 |
| `fire-small`、`fire-big`、`smoke` | 4 格動畫，每格約 0.12 秒。火疊在屋頂上，煙疊在火上面 |
| `*-damaged` | 燒壞的八級住宅、糧倉、倉庫、市場、工坊。大小和對齊點跟原圖一樣，直接換圖 |

學校、浴場、圖書館的 `-damaged` 要等它們的圖進 `buildings/`，再跑一次 `extras.py` 就會產生。

## #45 凱旋門

| 檔案 | 用在哪裡 |
| --- | --- |
| `arch-site-1` 到 `-3`、`arch` | 地基、砌到一半、只差頂層、完工。佔 3×3 |

## 走路圖的產生方法

`prefect`、`cart-wine`、`cart-marble` 搬進遊戲時，`src/people-art.js` 照這段改，再跑 `tools/generate-people.mjs`：

```diff
--- src/people-art.js
+++ src/people-art.js
@@ -54,2 +54,3 @@
   stick: { x: 7, y: 5, rows: ['E', 'E', 'E', 'E', 'E', 'E', 'E', 'E'], palette: { E: 'E1' } },
+  bucket: { x: 5, y: 6, rows: ['S..S', 'SWWS', '2221', '.21.'], palette: { S: 'S2', W: 'W2', 2: 'E2', 1: 'E1' } },
   spear: { x: 7, y: -3, rows: ['S', 'S', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E'], palette: { S: 'S3', E: 'E1' } }
@@ -76,4 +77,7 @@
   soldier: person('soldier', 'R', 'T0', { belt: 'E1', carry: 'spear' }),
+  prefect: person('man', 'T2', 'T1', { belt: 'Y0', carry: 'bucket' }),
   'cart-amphora': { cart: 'amphora' },
   'cart-grain': { cart: 'grain' },
+  'cart-wine': { cart: 'wine' },
+  'cart-marble': { cart: 'marble' },
   'cart-empty': { cart: null }
@@ -163,6 +167,10 @@
   const topY = cy - lift - wall;
-  if (load === 'amphora') {
+  if (load === 'amphora' || load === 'wine') {
     const jar = ['.t.', 'T.T', 'TTt', 'TTt', '.T.'];
     const spots = alongX ? [[-4, -4], [0, -2], [4, 0]] : [[4, -4], [0, -2], [-4, 0]];
-    for (const [x, y] of spots) stamp(target, cx + x - 1, topY + y - 2, jar, { T: 'T3', t: 'T1' });
+    for (const [x, y] of spots) stamp(target, cx + x - 1, topY + y - 2, jar, load === 'wine' ? { T: 'V', t: 'K' } : { T: 'T3', t: 'T1' });
+  }
+  if (load === 'marble') {
+    const block = ['...44...', '.444444.', '44444444', '33444422', '33334222', '33332222', '.333222.', '...32...'];
+    stamp(target, cx - 4, topY - 6, block, { 4: 'S4', 3: 'S3', 2: 'S2' });
   }
```
