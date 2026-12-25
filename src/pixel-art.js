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

function bankPixel(px, py, u, v, variant, side) {
  // The river runs along +x, so water lies on the +v edge of the
  // north bank and the -v edge of the south bank. Only that half of
  // the bank tile is sand; the land half stays grass. Wet edge where
  // the bank meets the water: dark lip, damp sand.
  const wet = side === 'north' ? v : 1 - v;
  if (wet > 0.94) return 'E1';
  if (wet > 0.85) return 'E2';
  if (wet > 0.66) return hash2(px, py, 30 + variant) > 0.88 ? 'E2' : 'E3';
  if (wet > 0.54 && hash2(px, py, 31 + variant) > 0.45) return 'E3';
  return grassPixel(px, py, u, v, variant);
}

function waterPixel(px, py, u, v, variant, edge) {
  // Foam line along the shore edge (the -v edge on the north row,
  // the +v edge on the south row), shallow colour inside it.
  if (edge === 'north') {
    if (v < 0.05) return 'W3';
    if (v < 0.34) return 'W2';
  }
  if (edge === 'south') {
    if (v > 0.95) return 'W3';
    if (v > 0.66) return 'W2';
  }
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
//       water-south | road | bridge
// variant: speckle variant for ground kinds, connection mask for road.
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
        case 'bank-north': colour = bankPixel(px, py, u, v, variant, 'north'); break;
        case 'bank-south': colour = bankPixel(px, py, u, v, variant, 'south'); break;
        case 'water-north': colour = waterPixel(px, py, u, v, variant, 'north'); break;
        case 'water-south': colour = waterPixel(px, py, u, v, variant, 'south'); break;
        case 'water': colour = waterPixel(px, py, u, v, variant, null); break;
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
