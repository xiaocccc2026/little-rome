// Pixel-art ground rules (#15 / #16): one tile is 48x24 (2:1 iso),
// every pixel uses the shared 32-colour palette, alpha is only fully
// transparent or fully opaque, light comes from the left and shadows
// fall to the right, and zoom only ever rests on integer levels.
//
// This module is pure (no Phaser, no DOM) so the tile generator
// (tools/generate-pixel-tiles.mjs), the game (src/main.js) and the
// tests (tests/pixel-art.test.js) all share one definition.

export const TILE_W = 48;
export const TILE_H = 24;

export const PALETTE = {
  K: '#2a1c22',
  T0: '#5a2526', T1: '#8c3828', T2: '#ba5431', T3: '#dc7b45', T4: '#f1ab6b',
  P0: '#84644f', P1: '#b8966f', P2: '#dfc495', P3: '#f6e8c6',
  S0: '#4a4756', S1: '#77747f', S2: '#a5a29f', S3: '#cfcabb', S4: '#f3eedd',
  G0: '#294238', G1: '#41633a', G2: '#648540', G3: '#86a34c', G4: '#b1c266',
  W0: '#1f3a5c', W1: '#2c6284', W2: '#4a97a6', W3: '#93cfc3',
  E0: '#573b30', E1: '#87603f', E2: '#b88f5a', E3: '#dbbd80',
  Y0: '#c08a26', Y1: '#ecc049',
  R: '#a52a38', V: '#6c4380'
};

export const PALETTE_HEX = new Set(Object.values(PALETTE));

// Zoom rests only on these levels; pinch/wheel may pass through
// in-between values while the gesture is moving, then snap.
export const ZOOM_LEVELS = [1, 2, 3];

export function snapZoom(zoom) {
  if (!Number.isFinite(zoom)) return ZOOM_LEVELS[0];
  let best = ZOOM_LEVELS[0];
  for (const level of ZOOM_LEVELS) {
    if (Math.abs(level - zoom) < Math.abs(best - zoom)) best = level;
  }
  return best;
}

export function clampZoom(zoom) {
  return Math.min(ZOOM_LEVELS[ZOOM_LEVELS.length - 1], Math.max(ZOOM_LEVELS[0], zoom));
}

// One wheel notch moves exactly one level (#16): slow single notches
// used to scale by ~14% and snap straight back to the same level.
export function stepZoom(zoom, direction) {
  const level = snapZoom(zoom);
  const index = ZOOM_LEVELS.indexOf(level);
  const next = Math.min(ZOOM_LEVELS.length - 1,
    Math.max(0, index + Math.sign(direction)));
  return ZOOM_LEVELS[next];
}

// Scroll that keeps the world point under the anchor fixed while the
// zoom changes. Phaser's getWorldPoint reads a matrix that is only
// rebuilt in preRender, so calling it right after changing camera.zoom
// returns the pre-zoom point and the city drifts away from the cursor
// (#16). Camera math: world = centre + scroll + (screen-centre)/zoom,
// so holding the anchor's world point fixed gives the scroll below.
export function anchoredScroll({ scrollX, scrollY, anchorX, anchorY, centerX, centerY, fromZoom, toZoom }) {
  const factor = 1 / fromZoom - 1 / toZoom;
  return {
    scrollX: scrollX + (anchorX - centerX) * factor,
    scrollY: scrollY + (anchorY - centerY) * factor
  };
}

// At an integer zoom, scroll on a 1/zoom grid puts every world pixel
// on an exact screen-pixel block; a fractional scroll makes nearest-
// neighbour sampling show some pixels 1 wide and some 3 wide (#16).
export function snapScroll(scroll, zoom) {
  return Math.round(scroll * zoom) / zoom;
}

// Deterministic hash in [0, 1), same family as the sample kit.
export function hash2(a, b, seed = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)
    + Math.imul(seed | 0, 2147483647)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) & 0xffff) / 65536;
}

// River layout in iso grid coordinates. The river runs along the +x
// grid axis (screen down-right), so it is a band of constant y and
// both banks are straight tile edges with a small wobble by x. The
// old constant-(x+y) band cut across the tile diagonals and left a
// sawtooth shore (#16). City housing ends at y=11, the dock sits on
// the north bank, and the x=19 road column bridges the water.
export const RIVER_NORTH_Y = 14;
export const RIVER_SOUTH_Y = 18;

export function riverWobble(x) {
  return Math.round(Math.sin(x * 0.16) * 0.8 + Math.sin(x * 0.045 + 1.3) * 0.5);
}

export function riverKind(x, y) {
  const wobble = riverWobble(x);
  const north = RIVER_NORTH_Y + wobble;
  const south = RIVER_SOUTH_Y + wobble;
  if (y === north - 1) return 'bank-north';
  if (y === north) return 'water-north';
  if (y > north && y < south) return 'water';
  if (y === south) return 'water-south';
  if (y === south + 1) return 'bank-south';
  return 'grass';
}

// Shore mask bits: which of the eight neighbours is on the other side
// of the waterline. A corner only counts when neither edge next to it
// does, because the edge strips already cover that corner.
export const SHORE_E = 1;
export const SHORE_W = 2;
export const SHORE_S = 4;
export const SHORE_N = 8;
export const SHORE_SE = 16;
export const SHORE_SW = 32;
export const SHORE_NW = 64;
export const SHORE_NE = 128;

const isWater = (x, y) => riverKind(x, y).startsWith('water');

export function shoreMask(x, y) {
  const here = isWater(x, y);
  const differs = (dx, dy) => isWater(x + dx, y + dy) !== here;
  const e = differs(1, 0);
  const w = differs(-1, 0);
  const s = differs(0, 1);
  const n = differs(0, -1);
  let mask = (e ? SHORE_E : 0) | (w ? SHORE_W : 0) | (s ? SHORE_S : 0) | (n ? SHORE_N : 0);
  if (!s && !e && differs(1, 1)) mask |= SHORE_SE;
  if (!s && !w && differs(-1, 1)) mask |= SHORE_SW;
  if (!n && !w && differs(-1, -1)) mask |= SHORE_NW;
  if (!n && !e && differs(1, -1)) mask |= SHORE_NE;
  return mask;
}

// Where the river steps one tile sideways the plain bank tiles leave
// bare grass against the water; these masks are the turns that fill it.
const CORNER_MASKS = [5, 6, 9, 10, 16, 32, 64, 128];

// Tile name (without the variant) for a ground cell.
export function groundTile(x, y) {
  const mask = shoreMask(x, y);
  if (CORNER_MASKS.includes(mask)) return `${isWater(x, y) ? 'water' : 'bank'}-corner-${mask}`;
  return riverKind(x, y);
}

// How near a pixel is to the shore: 1 on the waterline, 0 a full tile
// away. Corners use the nearer of two edges so strips turn squarely.
function shoreCloseness(u, v, mask) {
  let close = 0;
  if (mask & SHORE_E) close = Math.max(close, u);
  if (mask & SHORE_W) close = Math.max(close, 1 - u);
  if (mask & SHORE_S) close = Math.max(close, v);
  if (mask & SHORE_N) close = Math.max(close, 1 - v);
  if (mask & SHORE_SE) close = Math.max(close, Math.min(u, v));
  if (mask & SHORE_SW) close = Math.max(close, Math.min(1 - u, v));
  if (mask & SHORE_NW) close = Math.max(close, Math.min(1 - u, 1 - v));
  if (mask & SHORE_NE) close = Math.max(close, Math.min(u, 1 - v));
  return close;
}

// Local tile coordinates for a pixel: u along +x (screen down-right),
// v along +y (screen down-left), both in [0, 1) inside the diamond.
// Pixels outside the diamond belong to a neighbouring tile, which is
// what makes neighbouring tiles meet edge to edge with no gap.
export function tileLocal(px, py) {
  const dx = px + 0.5 - TILE_W / 2;
  const dy = py + 0.5 - TILE_H / 2;
  const gx = (dx / (TILE_W / 2) + dy / (TILE_H / 2)) / 2;
  const gy = (dy / (TILE_H / 2) - dx / (TILE_W / 2)) / 2;
  return { u: gx + 0.5, v: gy + 0.5, inside: gx >= -0.5 && gx < 0.5 && gy >= -0.5 && gy < 0.5 };
}

// Road connection mask bits: which neighbouring cells are also road.
export const ROAD_EAST = 1; // +x neighbour, south-east edge
export const ROAD_WEST = 2; // -x neighbour, north-west edge
export const ROAD_SOUTH = 4; // +y neighbour, south-west edge
export const ROAD_NORTH = 8; // -y neighbour, north-east edge

function grassPixel(px, py, u, v, variant) {
  // Sparse detail (#16): about a third of the old density, and eight
  // variants so the bright patches do not repeat across the field.
  const patch = hash2(Math.floor(u * 4) + variant * 7, Math.floor(v * 4) - variant * 3, 1);
  let colour = patch > 0.96 ? 'G3' : 'G2';
  const speckle = hash2(px, py, 10 + variant);
  if (speckle > 0.993) colour = 'G3';
  else if (speckle < 0.006) colour = 'G1';
  // Tufts: bright tip on the left, dark base to the right (light
  // from the left). Flowers are rare single pixels.
  const tuft = hash2(Math.floor(px / 6), Math.floor(py / 3), 20 + variant);
  if (tuft > 0.97 && px % 6 === 2 && py % 3 === 1) colour = 'G4';
  if (tuft > 0.97 && px % 6 === 3 && py % 3 === 2) colour = 'G1';
  if (speckle > 0.9985) colour = variant % 2 ? 'Y1' : 'S4';
  return colour;
}

function bankPixel(px, py, u, v, variant, mask) {
  // Only the half of the tile near the water is sand; the land half
  // stays grass. Wet edge where the bank meets the water: dark lip,
  // damp sand.
  const wet = shoreCloseness(u, v, mask);
  if (wet > 0.94) return 'E1';
  if (wet > 0.85) return 'E2';
  if (wet > 0.66) return hash2(px, py, 30 + variant) > 0.88 ? 'E2' : 'E3';
  if (wet > 0.54 && hash2(px, py, 31 + variant) > 0.45) return 'E3';
  return grassPixel(px, py, u, v, variant);
}

function waterPixel(px, py, u, v, variant, mask) {
  // Foam line along the shore edge, shallow colour inside it.
  const near = shoreCloseness(u, v, mask);
  if (near > 0.95) return 'W3';
  if (near > 0.66) return 'W2';
  const patch = hash2(Math.floor(px / 9) + variant * 5, Math.floor(py / 4), 40);
  let colour = patch > 0.82 ? 'W2' : 'W1';
  if (hash2(px, py, 41 + variant) < 0.03) colour = 'W0';
  // Short horizontal ripples, offset per variant so rows of tiles
  // do not line up into stripes.
  const rippleRow = (py + variant * 2) % 6 === 0;
  if (rippleRow && px % 9 < 4 && hash2(Math.floor(px / 9), py, 42 + variant) > 0.45) {
    colour = 'W3';
  }
  return colour;
}

function slabPixel(u, v, px, py) {
  // 3x3 slabs per tile; grout only on the internal seams so a
  // connected road edge stays open and slabs meet the next tile.
  const seamU = Math.min(Math.abs(u - 1 / 3), Math.abs(u - 2 / 3));
  const seamV = Math.min(Math.abs(v - 1 / 3), Math.abs(v - 2 / 3));
  if (seamU < 0.022 || seamV < 0.022) return 'S1';
  const slab = hash2(Math.floor(u * 3), Math.floor(v * 3), 8);
  let colour = slab > 0.82 ? 'S3' : slab < 0.06 ? 'S1' : 'S2';
  if (hash2(px, py, 50) > 0.96) colour = 'S3';
  return colour;
}

function roadPixel(px, py, u, v, mask) {
  // Kerb on every edge that does not connect to another road cell:
  // light stone lip, darker line inside it.
  const edges = [
    { connected: mask & ROAD_EAST, dist: 1 - u },
    { connected: mask & ROAD_WEST, dist: u },
    { connected: mask & ROAD_SOUTH, dist: 1 - v },
    { connected: mask & ROAD_NORTH, dist: v }
  ];
  for (const edge of edges) {
    if (!edge.connected && edge.dist < 0.055) return 'S3';
  }
  for (const edge of edges) {
    if (!edge.connected && edge.dist < 0.1) return 'S1';
  }
  return slabPixel(u, v, px, py);
}

function bridgePixel(px, py, u, v) {
  // Deck runs along +y (the road column crossing the river).
  // Parapets on both long sides: left one lit, right one in shade.
  if (u < 0.09) return Math.floor(v * 6) % 2 === 0 ? 'S4' : 'S3';
  if (u > 0.91) return Math.floor(v * 6) % 2 === 0 ? 'S2' : 'S1';
  if (u < 0.14) return 'S1';
  if (u > 0.86) return 'S0';
  return slabPixel(u, v, px, py);
}

// One tile as rows of palette keys (null = transparent).
// kind: grass | bank-north | bank-south | water-north | water |
//       water-south | bank-corner | water-corner | road | bridge
// variant: speckle variant for ground kinds, connection mask for road,
//          shore mask for corners.
export function tilePixels(kind, variant = 0) {
  const rows = [];
  for (let py = 0; py < TILE_H; py += 1) {
    const row = [];
    for (let px = 0; px < TILE_W; px += 1) {
      const { u, v, inside } = tileLocal(px, py);
      if (!inside) {
        row.push(null);
        continue;
      }
      let colour;
      switch (kind) {
        case 'grass': colour = grassPixel(px, py, u, v, variant); break;
        case 'bank-north': colour = bankPixel(px, py, u, v, variant, SHORE_S); break;
        case 'bank-south': colour = bankPixel(px, py, u, v, variant, SHORE_N); break;
        case 'water-north': colour = waterPixel(px, py, u, v, variant, SHORE_N); break;
        case 'water-south': colour = waterPixel(px, py, u, v, variant, SHORE_S); break;
        case 'water': colour = waterPixel(px, py, u, v, variant, 0); break;
        case 'bank-corner': colour = bankPixel(px, py, u, v, 0, variant); break;
        case 'water-corner': colour = waterPixel(px, py, u, v, 0, variant); break;
        case 'road': colour = roadPixel(px, py, u, v, variant); break;
        case 'bridge': colour = bridgePixel(px, py, u, v); break;
        default: throw new Error(`unknown pixel tile kind: ${kind}`);
      }
      row.push(colour);
    }
    rows.push(row);
  }
  return rows;
}

export function tileRgba(kind, variant = 0) {
  const rows = tilePixels(kind, variant);
  const data = new Uint8ClampedArray(TILE_W * TILE_H * 4);
  rows.forEach((row, py) => {
    row.forEach((key, px) => {
      if (!key) return;
      const hex = PALETTE[key];
      const offset = (py * TILE_W + px) * 4;
      data[offset] = parseInt(hex.slice(1, 3), 16);
      data[offset + 1] = parseInt(hex.slice(3, 5), 16);
      data[offset + 2] = parseInt(hex.slice(5, 7), 16);
      data[offset + 3] = 255;
    });
  });
  return { width: TILE_W, height: TILE_H, data };
}

// Every ground tile the game loads. The generator writes these PNGs,
// main.js preloads them, and the test checks each file on disk.
export const PIXEL_TILES = [
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((variant) => ({ key: `grass-${variant}`, kind: 'grass', variant })),
  ...[0, 1].map((variant) => ({ key: `bank-north-${variant}`, kind: 'bank-north', variant })),
  ...[0, 1].map((variant) => ({ key: `bank-south-${variant}`, kind: 'bank-south', variant })),
  ...[0, 1].map((variant) => ({ key: `water-north-${variant}`, kind: 'water-north', variant })),
  ...[0, 1, 2].map((variant) => ({ key: `water-${variant}`, kind: 'water', variant })),
  ...[0, 1].map((variant) => ({ key: `water-south-${variant}`, kind: 'water-south', variant })),
  ...CORNER_MASKS.flatMap((mask) => ['bank-corner', 'water-corner']
    .map((kind) => ({ key: `${kind}-${mask}`, kind, variant: mask }))),
  ...Array.from({ length: 16 }, (_, mask) => ({ key: `road-${mask}`, kind: 'road', variant: mask })),
  { key: 'bridge', kind: 'bridge', variant: 0 }
];

// Validate raw RGBA pixels against the pixel rules. Returns a list
// of problems (empty = valid): exact tile size, alpha only 0/255,
// every opaque colour in the 32-colour palette.
export function validatePixels({ width, height, data }, expected = { width: TILE_W, height: TILE_H }) {
  const problems = [];
  if (width !== expected.width || height !== expected.height) {
    problems.push(`size ${width}x${height}, expected ${expected.width}x${expected.height}`);
  }
  if (data.length !== width * height * 4) {
    problems.push(`data length ${data.length}, expected ${width * height * 4}`);
    return problems;
  }
  const offPalette = new Set();
  let semiTransparent = 0;
  for (let offset = 0; offset < data.length; offset += 4) {
    const alpha = data[offset + 3];
    if (alpha !== 0 && alpha !== 255) semiTransparent += 1;
    if (alpha === 0) continue;
    const hex = `#${[data[offset], data[offset + 1], data[offset + 2]]
      .map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
    if (!PALETTE_HEX.has(hex)) offPalette.add(hex);
  }
  if (semiTransparent > 0) problems.push(`${semiTransparent} semi-transparent pixels`);
  if (offPalette.size > 0) problems.push(`colours outside palette: ${[...offPalette].join(', ')}`);
  return problems;
}

// Shadow colour for each palette colour, same table as the sample kit,
// so shaded ground is still made of the 32 colours.
export const DARKER = {
  G4: 'G2', G3: 'G1', G2: 'G1', G1: 'G0', G0: 'G0',
  S4: 'S2', S3: 'S1', S2: 'S1', S1: 'S0', S0: 'S0',
  E3: 'E1', E2: 'E1', E1: 'E0', E0: 'K',
  P3: 'P1', P2: 'P1', P1: 'P0', P0: 'E0', Y1: 'Y0', Y0: 'E1',
  W3: 'W2', W2: 'W1', W1: 'W0', W0: 'W0',
  T4: 'T2', T3: 'T2', T2: 'T1', T1: 'T0', T0: 'K', K: 'K', R: 'T0', V: 'K'
};

const rgbOf = (key) => [1, 3, 5].map((i) => parseInt(PALETTE[key].slice(i, i + 2), 16));
const DARKER_RGB = new Map(Object.entries(DARKER).map(([key, dark]) => {
  const [r, green, b] = rgbOf(key);
  return [(r << 16) | (green << 8) | b, rgbOf(dark)];
}));

// Ground shadows. Light comes from the left, so a box w x d tiles at
// grid (x, y) slides toward +x and slightly -y, further when taller.
export function inBoxShadow(gx, gy, { x, y, w, d, height }) {
  const length = height * 0.028;
  if (length <= 0) return false;
  const from = Math.max(0, (gx - x - w) / length, (y - gy) / (length * 0.3));
  const to = Math.min(1, (gx - x) / length, (y + d - gy) / (length * 0.3));
  return from < to;
}

export function inRoundShadow(px, py, { cx, cy, r }) {
  return ((px - cx - 7) / (r * 1.15)) ** 2 + ((py - cy + 2) / (r * 0.5)) ** 2 < 1;
}

// Darken the RGBA pixels the predicate picks, one palette step, once.
export function shadePixels({ width, height, data }, isShaded) {
  for (let py = 0; py < height; py += 1) {
    for (let px = 0; px < width; px += 1) {
      if (!isShaded(px, py)) continue;
      const offset = (py * width + px) * 4;
      const dark = DARKER_RGB.get((data[offset] << 16) | (data[offset + 1] << 8) | data[offset + 2]);
      if (dark) data.set(dark, offset);
    }
  }
}

// Seasons (#8): the greens step over to other colours of the same
// palette, so shadows, tufts and flowers keep their place.
export const SEASON_GROUND = {
  spring: {},
  summer: { G1: 'G2', G2: 'G3', G3: 'G4', G4: 'E3' },
  autumn: { G3: 'E2', G4: 'Y0' },
  winter: { G0: 'S0', G1: 'S2', G2: 'S4', G3: 'S3', G4: 'S3' }
};
export const SEASON_LEAVES = {
  spring: {},
  summer: {},
  autumn: { G1: 'T1', G2: 'T2', G3: 'Y0', G4: 'Y1' },
  winter: { G2: 'S2', G3: 'S3', G4: 'S4' }
};

export function recolourPixels({ data }, swaps) {
  const rgb = (key) => parseInt(PALETTE[key].slice(1), 16);
  const table = new Map(Object.entries(swaps).map(([from, to]) => [rgb(from), rgb(to)]));
  if (!table.size) return;
  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] === 0) continue;
    const colour = table.get((data[index] << 16) | (data[index + 1] << 8) | data[index + 2]);
    if (colour === undefined) continue;
    data[index] = colour >> 16;
    data[index + 1] = (colour >> 8) & 255;
    data[index + 2] = colour & 255;
  }
}
