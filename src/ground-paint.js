// The ground as palette numbers (#46). Reading the big canvas back to
// recolour it froze a phone for a third of a second at every season
// change. So the map is kept here instead, one byte per pixel: which of
// the 32 colours it is, shadows included, in spring colours. A season is
// then just another colour list, and the new colours go out one block at
// a time.
//
// Pure except for groundScreen and readPixels at the bottom.
import { DARKER, PALETTE } from './pixel-art.js';

const KEYS = Object.keys(PALETTE);
const RGB = KEYS.map((key) => [1, 3, 5].map((i) => parseInt(PALETTE[key].slice(i, i + 2), 16)));
const DARK = Uint8Array.from(KEYS, (key) => KEYS.indexOf(DARKER[key]));
const CLEAR = 255;
export const BLOCK = 256;

// RGBA pixels to palette numbers. Some browsers blur what a canvas
// gives back a little, so take the nearest colour.
export function paletteNumbers({ width, height, data }) {
  const seen = new Map();
  const numbers = new Uint8Array(width * height);
  for (let i = 0; i < numbers.length; i += 1) {
    const [r, g, b, a] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3]];
    const colour = (r << 16) | (g << 8) | b;
    if (a < 128) {
      numbers[i] = CLEAR;
    } else {
      if (!seen.has(colour)) {
        const far = RGB.map((c) => (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2);
        seen.set(colour, far.indexOf(Math.min(...far)));
      }
      numbers[i] = seen.get(colour);
    }
  }
  return { width, height, numbers };
}

// `screen(pixels, left, top, width, height)` shows finished RGBA pixels.
export function createGround({ width, height, screen, clock = () => performance.now() }) {
  const base = new Uint8Array(width * height);
  // Written as bytes, read as whole pixels: right on any processor.
  const colourBytes = new Uint8Array(KEYS.length * 4);
  const colours = new Uint32Array(colourBytes.buffer);
  let waiting = []; // blocks still showing the season before

  const useSeason = (swaps) => KEYS.forEach((key, i) => {
    colourBytes.set([...RGB[KEYS.indexOf(swaps[key] ?? key)], 255], i * 4);
  });
  const blocksOf = ({ left, top, right, bottom }) => {
    const blocks = [];
    for (let y = top; y < bottom; y += BLOCK) {
      for (let x = left; x < right; x += BLOCK) {
        blocks.push([x, y, Math.min(BLOCK, right - x), Math.min(BLOCK, bottom - y)]);
      }
    }
    return blocks;
  };
  const show = ([left, top, w, h]) => {
    const pixels = new Uint8ClampedArray(w * h * 4);
    const out = new Uint32Array(pixels.buffer);
    for (let y = 0; y < h; y += 1) {
      const from = (top + y) * width + left;
      for (let x = 0; x < w; x += 1) out[y * w + x] = colours[base[from + x]];
    }
    screen(pixels, left, top, w, h);
  };
  useSeason({});

  return {
    fill({ left, top, right, bottom }, key) {
      for (let y = top; y < bottom; y += 1) base.fill(KEYS.indexOf(key), y * width + left, y * width + right);
    },
    // Copy a tile in at (x, y), only where it falls inside the area.
    stamp({ left, top, right, bottom }, tile, x, y) {
      const toX = Math.min(right, x + tile.width);
      const toY = Math.min(bottom, y + tile.height);
      for (let py = Math.max(top, y); py < toY; py += 1) {
        for (let px = Math.max(left, x); px < toX; px += 1) {
          const number = tile.numbers[(py - y) * tile.width + px - x];
          if (number !== CLEAR) base[py * width + px] = number;
        }
      }
    },
    // One palette step darker wherever `shaded` (one byte per pixel of
    // the area) is set. Only on freshly stamped ground.
    shade({ left, top, right, bottom }, shaded) {
      const w = right - left;
      for (let y = top; y < bottom; y += 1) {
        for (let x = left; x < right; x += 1) {
          if (shaded[(y - top) * w + x - left]) base[y * width + x] = DARK[base[y * width + x]];
        }
      }
    },
    show(area) {
      blocksOf(area).forEach(show);
    },
    // The colours count from now on, for anything shown; the map itself
    // follows block by block. A season that comes before the last one is
    // done simply starts over, so no block is left behind.
    setSeason(swaps, { spread = false } = {}) {
      useSeason(swaps);
      waiting = spread ? blocksOf({ left: 0, top: 0, right: width, bottom: height }) : [];
    },
    get spreading() { return waiting.length > 0; },
    // Called every frame: at least one block, more while time is left.
    step(budgetMs = 3) {
      if (!waiting.length) return;
      const start = clock();
      do show(waiting.shift()); while (waiting.length && clock() - start < budgetMs);
    }
  };
}

// Small canvas for reading tiles; kept in memory, never on the GPU.
export function readPixels(image) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, image.width, image.height);
}

// Puts pixels on a Phaser canvas texture. Phaser can only send the whole
// canvas to the GPU again, so with WebGL send just the block. The canvas
// gets it too: Phaser goes back to it if the GPU loses the picture.
export function groundScreen(texture, renderer) {
  const context = texture.getContext();
  const source = texture.source[0];
  const { gl } = renderer;
  return (pixels, left, top, width, height) => {
    context.putImageData(new ImageData(pixels, width, height), left, top);
    if (!gl || gl.isContextLost()) return;
    gl.activeTexture(gl.TEXTURE0);
    const bound = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D, source.glTexture.webGLTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, left, top, width, height, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(pixels.buffer));
    gl.bindTexture(gl.TEXTURE_2D, bound);
  };
}
