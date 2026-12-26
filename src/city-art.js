// Pixel-art sprites for buildings, walls and trees (#17, #19, #9).
// Pure data and geometry (no Phaser, no DOM), shared by main.js and the
// tests. The PNGs and the numbers come from docs/art/pixel-sample.
//
// A sprite's x, y is its front tile, the one nearest the viewer. It
// covers x-w+1..x and y-d+1..y. `anchor` is the pixel, from the image's
// top-left, that lands on the bottom corner of that front tile.
// `height` (pixels) sets how long a shadow the map draws; 0 = none.
export const CITY_ART = {
  'house-0': { tiles: [1, 1], size: [40, 33], anchor: [20, 33], height: 14 },
  'house-1': { tiles: [1, 1], size: [48, 40], anchor: [24, 39], height: 18 },
  'house-2': { tiles: [1, 1], size: [49, 37], anchor: [26, 38], height: 20 },
  'house-3': { tiles: [1, 1], size: [49, 39], anchor: [26, 40], height: 22 },
  'house-4': { tiles: [1, 1], size: [51, 44], anchor: [25, 45], height: 26 },
  'house-5': { tiles: [1, 1], size: [50, 48], anchor: [25, 49], height: 30 },
  'house-6': { tiles: [1, 1], size: [50, 58], anchor: [25, 59], height: 40 },
  'house-7': { tiles: [1, 1], size: [50, 65], anchor: [24, 65], height: 46 },
  'temple': { tiles: [3, 3], size: [136, 110], anchor: [63, 114], height: 46 },
  'theater': { tiles: [3, 3], size: [102, 87], anchor: [62, 91], height: 34 },
  'granary': { tiles: [2, 2], size: [86, 85], anchor: [40, 87], height: 44 },
  'warehouse-1': { tiles: [2, 2], size: [96, 81], anchor: [46, 82], height: 34 },
  'warehouse-2': { tiles: [2, 2], size: [96, 81], anchor: [46, 82], height: 34 },
  'warehouse-3': { tiles: [2, 2], size: [96, 81], anchor: [46, 82], height: 34 },
  'market': { tiles: [2, 2], size: [92, 64], anchor: [46, 65], height: 24 },
  'market-site-1': { tiles: [2, 2], size: [92, 48], anchor: [46, 49], height: 24 },
  'market-site-2': { tiles: [2, 2], size: [92, 72], anchor: [46, 73], height: 24 },
  'workshop-pottery': { tiles: [2, 2], size: [92, 74], anchor: [46, 75], height: 30 },
  'dock': { tiles: [2, 3], size: [116, 94], anchor: [46, 92], height: 0 },
  'ship': { tiles: [1, 1], size: [54, 58], anchor: [26, 51], height: 0 },
  'bandit-boat': { tiles: [1, 1], size: [54, 58], anchor: [26, 51], height: 0 }, // (#115)
  'farm-wheat': { tiles: [4, 4], size: [188, 111], anchor: [94, 112], height: 0 },
  'farm-vineyard': { tiles: [4, 4], size: [186, 111], anchor: [93, 112], height: 0 },
  'wall-x': { tiles: [1, 1], size: [37, 47], anchor: [19, 49], height: 28 },
  'wall-y': { tiles: [1, 1], size: [37, 47], anchor: [18, 49], height: 28 },
  'wall-tower': { tiles: [1, 1], size: [44, 63], anchor: [22, 64], height: 44 },
  'wall-gate-x': { tiles: [1, 1], size: [46, 60], anchor: [23, 60], height: 40 },
  'wall-gate-y': { tiles: [1, 1], size: [46, 60], anchor: [23, 60], height: 40 },
  'school': { tiles: [2, 2], size: [96, 75], anchor: [46, 76], height: 24 },
  'bathhouse': { tiles: [2, 2], size: [92, 76], anchor: [46, 77], height: 32 },
  'library': { tiles: [2, 2], size: [92, 90], anchor: [46, 91], height: 44 },
  'well': { tiles: [1, 1], size: [37, 51], anchor: [19, 55], height: 20 },
  'farm-vegetable': { tiles: [4, 4], size: [188, 109], anchor: [94, 110], height: 0 },
  // Choosing a spot, building sites and rubble (#41).
  'mark-ok': { tiles: [1, 1], size: [46, 24], anchor: [23, 24], height: 0 },
  'mark-no': { tiles: [1, 1], size: [46, 24], anchor: [23, 24], height: 0 },
  'mark-range': { tiles: [1, 1], size: [46, 24], anchor: [23, 24], height: 0 },
  'site-1x1-1': { tiles: [1, 1], size: [44, 26], anchor: [22, 27], height: 6 },
  'site-1x1-2': { tiles: [1, 1], size: [44, 37], anchor: [22, 38], height: 14 },
  'site-4x4-1': { tiles: [4, 4], size: [186, 105], anchor: [93, 106], height: 0 },
  'site-4x4-2': { tiles: [4, 4], size: [186, 106], anchor: [93, 107], height: 0 },
  'rubble-1': { tiles: [1, 1], size: [34, 19], anchor: [17, 23], height: 0 },
  'rubble-2': { tiles: [1, 1], size: [34, 22], anchor: [18, 25], height: 0 },
  'rubble-2x2': { tiles: [2, 2], size: [70, 35], anchor: [36, 42], height: 0 },
  // The merchant ship and goods on the quay (#42).
  'merchant-in-full': { tiles: [3, 1], size: [93, 89], anchor: [77, 92], height: 0 },
  'merchant-in-empty': { tiles: [3, 1], size: [93, 89], anchor: [77, 92], height: 0 },
  'merchant-out-full': { tiles: [3, 1], size: [80, 96], anchor: [64, 92], height: 0 },
  'merchant-out-empty': { tiles: [3, 1], size: [80, 96], anchor: [64, 92], height: 0 },
  'goods-jars-1': { tiles: [1, 1], size: [40, 22], anchor: [20, 24], height: 0 },
  'goods-jars-2': { tiles: [1, 1], size: [40, 24], anchor: [20, 26], height: 0 },
  'goods-jars-3': { tiles: [1, 1], size: [40, 32], anchor: [20, 34], height: 0 },
  'goods-wine-1': { tiles: [1, 1], size: [40, 22], anchor: [20, 24], height: 0 },
  'goods-wine-2': { tiles: [1, 1], size: [40, 24], anchor: [20, 26], height: 0 },
  'goods-wine-3': { tiles: [1, 1], size: [40, 32], anchor: [20, 34], height: 0 },
  'goods-sacks-1': { tiles: [1, 1], size: [40, 22], anchor: [20, 24], height: 0 },
  'goods-sacks-2': { tiles: [1, 1], size: [40, 23], anchor: [20, 25], height: 0 },
  'goods-sacks-3': { tiles: [1, 1], size: [40, 27], anchor: [20, 29], height: 0 },
  'goods-marble-1': { tiles: [1, 1], size: [40, 23], anchor: [20, 25], height: 0 },
  'goods-marble-2': { tiles: [1, 1], size: [40, 26], anchor: [20, 28], height: 0 },
  'goods-marble-3': { tiles: [1, 1], size: [40, 34], anchor: [20, 36], height: 0 },
  // The city rating (#72).
  'small-temple': { tiles: [2, 2], size: [95, 92], anchor: [45, 96], height: 40 },
  'small-temple-damaged': { tiles: [2, 2], size: [95, 92], anchor: [45, 96], height: 40 },
  'clinic': { tiles: [1, 1], size: [44, 47], anchor: [22, 49], height: 22 },
  'clinic-damaged': { tiles: [1, 1], size: [44, 47], anchor: [22, 49], height: 22 },
  // Festivals, firewood, prefects and what a fire leaves (#44).
  'prefecture': { tiles: [1, 1], size: [44, 63], anchor: [22, 64], height: 20 },
  'goods-firewood-1': { tiles: [1, 1], size: [27, 18], anchor: [14, 24], height: 0 },
  'goods-firewood-2': { tiles: [1, 1], size: [31, 23], anchor: [16, 28], height: 0 },
  'goods-firewood-3': { tiles: [1, 1], size: [31, 30], anchor: [16, 35], height: 0 },
  'house-0-damaged': { tiles: [1, 1], size: [40, 33], anchor: [20, 33], height: 14 },
  'house-1-damaged': { tiles: [1, 1], size: [48, 40], anchor: [24, 39], height: 18 },
  'house-2-damaged': { tiles: [1, 1], size: [49, 37], anchor: [26, 38], height: 20 },
  'house-3-damaged': { tiles: [1, 1], size: [49, 39], anchor: [26, 40], height: 22 },
  'house-4-damaged': { tiles: [1, 1], size: [51, 44], anchor: [25, 45], height: 26 },
  'house-5-damaged': { tiles: [1, 1], size: [50, 48], anchor: [25, 49], height: 30 },
  'house-6-damaged': { tiles: [1, 1], size: [50, 58], anchor: [25, 59], height: 40 },
  'house-7-damaged': { tiles: [1, 1], size: [50, 65], anchor: [24, 65], height: 46 },
  'market-damaged': { tiles: [2, 2], size: [92, 64], anchor: [46, 65], height: 24 },
  'school-damaged': { tiles: [2, 2], size: [96, 75], anchor: [46, 76], height: 24 },
  'bathhouse-damaged': { tiles: [2, 2], size: [92, 76], anchor: [46, 77], height: 32 },
  'library-damaged': { tiles: [2, 2], size: [92, 90], anchor: [46, 91], height: 44 },
  'festival-ludi': { tiles: [1, 1], size: [39, 42], anchor: [19, 54], height: 0 },
  'festival-saturnalia': { tiles: [1, 1], size: [29, 52], anchor: [14, 53], height: 0 },
  'festival-floralia': { tiles: [1, 1], size: [28, 53], anchor: [16, 59], height: 0 },
  'festival-vestalia': { tiles: [1, 1], size: [30, 31], anchor: [15, 36], height: 0 },
  'festival-ceres': { tiles: [1, 1], size: [38, 32], anchor: [18, 37], height: 0 },
  // Two more looks for houses from the third picture on (#63).
  'house-2b': { tiles: [1, 1], size: [49, 37], anchor: [23, 38], height: 20 },
  'house-2b-damaged': { tiles: [1, 1], size: [49, 37], anchor: [23, 38], height: 20 },
  'house-2c': { tiles: [1, 1], size: [42, 34], anchor: [20, 38], height: 20 },
  'house-2c-damaged': { tiles: [1, 1], size: [42, 34], anchor: [20, 38], height: 20 },
  'house-3b': { tiles: [1, 1], size: [49, 39], anchor: [23, 40], height: 22 },
  'house-3b-damaged': { tiles: [1, 1], size: [49, 39], anchor: [23, 40], height: 22 },
  'house-3c': { tiles: [1, 1], size: [42, 38], anchor: [20, 41], height: 22 },
  'house-3c-damaged': { tiles: [1, 1], size: [42, 38], anchor: [20, 41], height: 22 },
  'house-4b': { tiles: [1, 1], size: [49, 44], anchor: [26, 45], height: 26 },
  'house-4b-damaged': { tiles: [1, 1], size: [49, 44], anchor: [26, 45], height: 26 },
  'house-4c': { tiles: [1, 1], size: [50, 39], anchor: [25, 40], height: 26 },
  'house-4c-damaged': { tiles: [1, 1], size: [50, 39], anchor: [25, 40], height: 26 },
  'house-5b': { tiles: [1, 1], size: [51, 53], anchor: [25, 54], height: 30 },
  'house-5b-damaged': { tiles: [1, 1], size: [51, 53], anchor: [25, 54], height: 30 },
  'house-5c': { tiles: [1, 1], size: [48, 57], anchor: [24, 58], height: 30 },
  'house-5c-damaged': { tiles: [1, 1], size: [48, 57], anchor: [24, 58], height: 30 },
  'house-6b': { tiles: [1, 1], size: [51, 63], anchor: [25, 64], height: 40 },
  'house-6b-damaged': { tiles: [1, 1], size: [51, 63], anchor: [25, 64], height: 40 },
  'house-6c': { tiles: [1, 1], size: [49, 67], anchor: [25, 68], height: 40 },
  'house-6c-damaged': { tiles: [1, 1], size: [49, 67], anchor: [25, 68], height: 40 },
  'house-7b': { tiles: [1, 1], size: [50, 65], anchor: [26, 65], height: 46 },
  'house-7b-damaged': { tiles: [1, 1], size: [50, 65], anchor: [26, 65], height: 46 },
  'house-7c': { tiles: [1, 1], size: [50, 58], anchor: [25, 58], height: 46 },
  // The arena, the aqueduct and its fountains (#73).
  // The lighthouse (#173); the plot is flat stone, so it casts its shadow short.
  'lighthouse-site-1': { tiles: [2, 2], size: [92, 53], anchor: [46, 54], height: 0 },
  'lighthouse-site-2': { tiles: [2, 2], size: [92, 70], anchor: [46, 71], height: 16 },
  'lighthouse-site-3': { tiles: [2, 2], size: [92, 95], anchor: [46, 96], height: 30 },
  'lighthouse': { tiles: [2, 2], size: [92, 132], anchor: [46, 133], height: 44 },
  'arena-site-1': { tiles: [5, 5], size: [216, 89], anchor: [110, 106], height: 0 },
  'arena-site-2': { tiles: [5, 5], size: [216, 105], anchor: [110, 122], height: 16 },
  'arena-site-3': { tiles: [5, 5], size: [216, 118], anchor: [110, 135], height: 30 },
  // The great circus (#174), 8x4: the whole picture is for the codex
  // and the footprint; on the map it is drawn as its east and west
  // halves (4x4 each), so people in front of one half and behind the
  // other sort rightly. See halvesOf below.
  'circus-site-1': { tiles: [8, 4], size: [259, 133], anchor: [191, 146], height: 0 },
  'circus-site-1-west': { tiles: [4, 4], size: [190, 117], anchor: [95, 98], height: 0 },
  'circus-site-1-east': { tiles: [4, 4], size: [165, 87], anchor: [97, 100], height: 0 },
  'circus-site-2': { tiles: [8, 4], size: [259, 145], anchor: [191, 158], height: 16 },
  'circus-site-2-west': { tiles: [4, 4], size: [190, 129], anchor: [95, 110], height: 16 },
  'circus-site-2-east': { tiles: [4, 4], size: [165, 97], anchor: [97, 110], height: 16 },
  'circus-site-3': { tiles: [8, 4], size: [259, 154], anchor: [191, 167], height: 30 },
  'circus-site-3-west': { tiles: [4, 4], size: [190, 138], anchor: [95, 119], height: 30 },
  'circus-site-3-east': { tiles: [4, 4], size: [165, 106], anchor: [97, 119], height: 30 },
  'circus': { tiles: [8, 4], size: [259, 167], anchor: [191, 180], height: 36 },
  'circus-west': { tiles: [4, 4], size: [190, 132], anchor: [95, 132], height: 36 },
  'circus-east': { tiles: [4, 4], size: [165, 106], anchor: [97, 119], height: 36 },
  'circus-festival': { tiles: [8, 4], size: [259, 167], anchor: [191, 180], height: 36 },
  'circus-festival-west': { tiles: [4, 4], size: [190, 132], anchor: [95, 132], height: 36 },
  'circus-festival-east': { tiles: [4, 4], size: [165, 106], anchor: [97, 119], height: 36 },
  'arena': { tiles: [5, 5], size: [170, 133], anchor: [85, 150], height: 44 },
  'arena-festival': { tiles: [5, 5], size: [170, 130], anchor: [85, 147], height: 44 },
  'arena-damaged': { tiles: [5, 5], size: [170, 130], anchor: [85, 142], height: 44 },
  'aqueduct-x-site-1': { tiles: [1, 1], size: [36, 22], anchor: [18, 25], height: 0 },
  'aqueduct-x-site-2': { tiles: [1, 1], size: [36, 42], anchor: [18, 45], height: 0 },
  'aqueduct-x-site-3': { tiles: [1, 1], size: [36, 55], anchor: [18, 58], height: 0 },
  'aqueduct-x': { tiles: [1, 1], size: [36, 64], anchor: [18, 67], height: 0 },
  'aqueduct-x-end': { tiles: [1, 1], size: [36, 64], anchor: [18, 67], height: 0 },
  'aqueduct-x-wall': { tiles: [1, 1], size: [36, 65], anchor: [18, 67], height: 0 },
  'aqueduct-x-dry': { tiles: [1, 1], size: [36, 64], anchor: [18, 67], height: 0 },
  'aqueduct-x-end-dry': { tiles: [1, 1], size: [36, 64], anchor: [18, 67], height: 0 },
  'aqueduct-x-wall-dry': { tiles: [1, 1], size: [36, 65], anchor: [18, 67], height: 0 },
  'aqueduct-y-site-1': { tiles: [1, 1], size: [36, 22], anchor: [18, 25], height: 0 },
  'aqueduct-y-site-2': { tiles: [1, 1], size: [36, 42], anchor: [18, 45], height: 0 },
  'aqueduct-y-site-3': { tiles: [1, 1], size: [36, 55], anchor: [18, 58], height: 0 },
  'aqueduct-y': { tiles: [1, 1], size: [36, 64], anchor: [18, 67], height: 0 },
  'aqueduct-y-end': { tiles: [1, 1], size: [36, 64], anchor: [18, 67], height: 0 },
  'aqueduct-y-wall': { tiles: [1, 1], size: [37, 65], anchor: [19, 67], height: 0 },
  'aqueduct-y-dry': { tiles: [1, 1], size: [36, 64], anchor: [18, 67], height: 0 },
  'aqueduct-y-end-dry': { tiles: [1, 1], size: [36, 64], anchor: [18, 67], height: 0 },
  'aqueduct-y-wall-dry': { tiles: [1, 1], size: [37, 65], anchor: [19, 67], height: 0 },
  'aqueduct-corner-en': { tiles: [1, 1], size: [28, 64], anchor: [11, 67], height: 0 },
  'aqueduct-corner-en-dry': { tiles: [1, 1], size: [28, 64], anchor: [11, 67], height: 0 },
  'aqueduct-corner-es': { tiles: [1, 1], size: [36, 61], anchor: [18, 64], height: 0 },
  'aqueduct-corner-es-dry': { tiles: [1, 1], size: [36, 61], anchor: [18, 64], height: 0 },
  'aqueduct-corner-wn': { tiles: [1, 1], size: [36, 61], anchor: [18, 67], height: 0 },
  'aqueduct-corner-wn-dry': { tiles: [1, 1], size: [36, 61], anchor: [18, 67], height: 0 },
  'aqueduct-corner-ws': { tiles: [1, 1], size: [29, 64], anchor: [18, 67], height: 0 },
  'aqueduct-corner-ws-dry': { tiles: [1, 1], size: [29, 64], anchor: [18, 67], height: 0 },
  'aqueduct-source': { tiles: [1, 1], size: [53, 72], anchor: [27, 71], height: 30 },
  'fountain-dry': { tiles: [1, 1], size: [40, 45], anchor: [20, 47], height: 14 },
  // The triumphal arch (#45).
  'arch-site-1': { tiles: [3, 3], size: [140, 72], anchor: [70, 73], height: 0 },
  'arch-site-2': { tiles: [3, 3], size: [140, 87], anchor: [70, 88], height: 16 },
  'arch-site-3': { tiles: [3, 3], size: [140, 111], anchor: [70, 112], height: 40 },
  'arch': { tiles: [3, 3], size: [140, 125], anchor: [70, 126], height: 56 },
  'statue-poet': { tiles: [1, 1], size: [36, 57], anchor: [18, 60], height: 45 },
  'clay-pit': { tiles: [2, 2], size: [87, 51], anchor: [44, 54], height: 0 },
  'farm-olive': { tiles: [4, 4], size: [188, 111], anchor: [94, 112], height: 0 },
  'workshop-oil': { tiles: [2, 2], size: [92, 74], anchor: [46, 75], height: 30 },
  'workshop-wine': { tiles: [2, 2], size: [92, 74], anchor: [46, 75], height: 30 },
  'workshop-oil-damaged': { tiles: [2, 2], size: [92, 74], anchor: [46, 75], height: 30 },
  'workshop-wine-damaged': { tiles: [2, 2], size: [92, 74], anchor: [46, 75], height: 30 },
  'goods-oil-1': { tiles: [1, 1], size: [40, 27], anchor: [20, 29], height: 0 },
  'goods-oil-2': { tiles: [1, 1], size: [40, 31], anchor: [20, 33], height: 0 },
  'goods-oil-3': { tiles: [1, 1], size: [40, 41], anchor: [20, 43], height: 0 },
  'wall-new-site-x-1': { tiles: [1, 1], size: [38, 26], anchor: [19, 28], height: 0 },
  'wall-new-site-x-2': { tiles: [1, 1], size: [41, 34], anchor: [22, 36], height: 0 },
  'wall-new-site-y-1': { tiles: [1, 1], size: [38, 26], anchor: [19, 28], height: 0 },
  'wall-new-site-y-2': { tiles: [1, 1], size: [41, 34], anchor: [19, 36], height: 0 },
  'wall-new-gate-site-y': { tiles: [1, 1], size: [46, 38], anchor: [23, 38], height: 0 },
  'wall-new-tower-site': { tiles: [1, 1], size: [52, 45], anchor: [26, 44], height: 0 },
  'house-7c-damaged': { tiles: [1, 1], size: [50, 58], anchor: [25, 58], height: 46 },
  // The noble villa (#175): a level-8 home grown into its garden, 2x2.
  // Two looks, and the ten days of building with its fence and workers.
  'villa': { tiles: [2, 2], size: [97, 85], anchor: [48, 85], height: 40 },
  'villa-b': { tiles: [2, 2], size: [98, 76], anchor: [48, 76], height: 40 },
  'villa-site': { tiles: [2, 2], size: [96, 85], anchor: [48, 85], height: 24 }
};

// Moving pictures from assets/effects/: four frames in a row, `anchor` is
// the middle of a frame's bottom edge (#44).
export const EFFECT_ART = {
  'fire-small': { frame: [20, 24], anchor: [10, 24] },
  'fire-big': { frame: [32, 40], anchor: [16, 40] },
  'smoke': { frame: [28, 48], anchor: [14, 48] },
  'fountain': { frame: [40, 50], anchor: [20, 50] } // running water, over the dry one (#73)
};

// Pictures that have a second one with snow on the roof (#70), in
// assets/winter/. The rest look the same all year.
export const WINTER_ART = new Set([
  'clinic', 'small-temple', 'lighthouse', 'circus-east', 'circus-west',
  'bathhouse', 'farm-olive', 'farm-vegetable', 'farm-vineyard', 'farm-wheat', 'granary', 'house-0',
  'house-1', 'house-2', 'house-2b', 'house-2c', 'house-3', 'house-3b', 'house-3c', 'house-4', 'house-4b',
  'house-4c', 'house-5', 'house-5b', 'house-5c', 'house-6', 'house-6b', 'house-6c', 'house-7', 'house-7b',
  'house-7c', 'villa', 'villa-b', 'villa-site', 'library', 'market', 'school', 'temple', 'theater', 'warehouse-1', 'warehouse-2',
  'warehouse-3', 'well', 'workshop-oil', 'workshop-pottery', 'workshop-wine'
]);

// Every image main.js preloads from assets/buildings/.
export const CITY_ART_KEYS = [...Object.keys(CITY_ART), 'tree', 'cypress'];

// Buildings the player can already order whose pictures have not been
// drawn yet (#1, year two). Only the footprint is known, so placement,
// saving and the flat-patch fallback in main.js work today; preload
// must not ask for files that do not exist. When a picture arrives,
// move its entry into CITY_ART above (with size/anchor/height), add
// the PNG to assets/buildings/, the same numbers to
// docs/art/pixel-sample/buildings.json and a line to assets/CREDITS.md,
// then delete it here. tests/city-art.test.js keeps CITY_ART, that
// JSON and the PNG folder identical, so a half-added picture fails.
export const PENDING_ART = {};

// Footprint and shadow height for any art key, drawn or pending.
export const artTiles = (art) => (CITY_ART[art] ?? PENDING_ART[art]).tiles;
export const artHeight = (art) => (CITY_ART[art] ?? PENDING_ART[art]).height;
export const hasArt = (art) => Object.hasOwn(CITY_ART, art) || Object.hasOwn(PENDING_ART, art);

// Scenery the player does not own, so it is not part of the city state.
export const BERTH = { x: 10, y: 17 }; // the merchant ship's front tile at the dock (#42)
export const QUAY = { pottery: [14, 14], wine: [13, 14], marble: [13, 13], wheat: [14, 13], oil: [15, 13] };
export const TREES = [
  ...[[20, 8], [21, 10], [-1, -1], [9, 0], [13, 1], [12, -1], [15, 10], [1, 11],
    [11, 10], [24, 4], [-7, 4], [17, 20], [8, 21], [15, 1], [4, 0]]
    .map(([x, y]) => ({ art: 'tree', x, y })),
  ...[[-2, 1], [3, 1], [9, 2], [17, 4], [14, 10], [20, 12]]
    .map(([x, y]) => ({ art: 'cypress', x, y }))
];

// Soldiers stand here, festivals set up here and goods wait on the QUAY: nothing gets built on it.
export const GUARDS = [[16, 5], [17, 5], [16, 4]];
export const FESTIVAL_SITES = [[1, 5], [13, 5], [9, 10]];

const ART_BY_KIND = {
  workshop: 'workshop-pottery',
  'wheat-farm': 'farm-wheat',
  'vegetable-farm': 'farm-vegetable',
  vineyard: 'farm-vineyard',
  'olive-farm': 'farm-olive',
  'oil-press': 'workshop-oil',
  winery: 'workshop-wine',
  statue: 'statue-poet',
  fountain: 'fountain-dry'
};

// Which picture a building shows right now.
export function artFor(building, { warehouseLevel = 1, crowded = false, festival = false } = {}) {
  // The circus (#174) has no burnt picture and does not burn; on a
  // festival day its seats are full.
  if (building.kind === 'circus') return festival || crowded ? 'circus-festival' : 'circus';
  if (building.fire) return `${ART_BY_KIND[building.kind] ?? building.kind}-damaged`; // (#44)
  if (building.kind === 'arena' && crowded) return 'arena-festival'; // (#73)
  if (building.kind === 'warehouse') return `warehouse-${warehouseLevel}`;
  if (building.kind === 'market') {
    if (building.complete) return 'market';
    return building.progress < 30 ? 'market-site-1' : 'market-site-2';
  }
  return ART_BY_KIND[building.kind] ?? building.kind;
}

// A building site by its footprint and how far along it is.
// The arch is 3x3 and the arena 5x5; both rise in three steps (#45, #73). The
// theater keeps the first of the arch's, stones on bare ground: the next two
// already look like an arch (#107).
export const siteArt = ([w], progress, kind = null) => (kind === 'theater' ? 'arch-site-1' : kind === 'lighthouse' ? `lighthouse-site-${progress < 34 ? 1 : progress < 67 ? 2 : 3}` : kind === 'circus' || w === 8 ? `circus-site-${progress < 34 ? 1 : progress < 67 ? 2 : 3}` : w === 3 || w === 5 ? `${w === 3 ? 'arch' : 'arena'}-site-${progress < 34 ? 1 : progress < 67 ? 2 : 3}`
  : `${{ 1: 'site-1x1', 2: 'market-site', 4: 'site-4x4' }[w]}-${progress < 40 ? 1 : 2}`);

// How a picture is drawn on the map: one piece, except the circus
// (#174), whose east half stands at (x, y) and west half at (x-4, y),
// each sorted by its own middle.
export const halvesOf = (art, x, y) => (art === 'circus' || art === 'circus-festival' || art.startsWith('circus-site-')
  ? [{ art: `${art}-east`, x, y }, { art: `${art}-west`, x: x - 4, y }]
  : [{ art, x, y }]);

// Which of the three looks a plot has, from where it is: '' for about half
// the plots, b for three in ten, c for two in ten (#63). Nothing is saved,
// and a house keeps its look as it grows.
export function houseLook(x, y) {
  let mixed = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  mixed = Math.imul(mixed ^ (mixed >>> 13), 1274126177);
  const share = ((mixed ^ (mixed >>> 16)) >>> 0) % 10;
  return share < 5 ? '' : share < 8 ? 'b' : 'c';
}
// A villa (#175) is a home that grew into the three tiles beside it:
// `home.villa` holds the front tile of the 2x2 (and, while it is being
// built, the day it finishes). The home's own tile is one of the four.
export const villaDone = (home) => Boolean(home.villa) && home.villa.until === undefined;
export const villaTiles = (home) => (home.villa ? footprint('villa', home.villa.x, home.villa.y) : [[home.x, home.y]]);
export const gardenTiles = (home) => villaTiles(home).filter(([x, y]) => x !== home.x || y !== home.y);
export const houseArt = (home) => {
  const { level, fire, x, y } = home;
  if (home.villa && !fire) return home.villa.until !== undefined ? 'villa-site' : `villa${houseLook(x, y) === 'c' ? '-b' : ''}`;
  return `house-${level}${level >= 2 ? houseLook(x, y) : ''}${fire ? '-damaged' : ''}`;
};
// Where a home's picture stands: a villa's front tile may be the garden's.
export const housePlace = (home) => ({ art: houseArt(home), x: home.villa && !home.fire ? home.villa.x : home.x, y: home.villa && !home.fire ? home.villa.y : home.y });

export function footprint(art, x, y) {
  const [w, d] = artTiles(art);
  const tiles = [];
  for (let i = 0; i < w; i += 1) {
    for (let j = 0; j < d; j += 1) tiles.push([x - i, y - j]);
  }
  return tiles;
}

// Sort by the middle of the footprint: a person in front of a 3x3
// temple draws over it, one behind it draws under.
export function footprintCentre(art, x, y) {
  const [w, d] = artTiles(art);
  return { x: x - (w - 1) / 2, y: y - (d - 1) / 2 };
}
