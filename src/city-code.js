// A whole city as a piece of text to send to a friend (#165):
//   LR1.<the city, packed, in letters that survive a chat>.<checksum>
// Not wired into the game yet. No DOM. Needs CompressionStream, so ask
// `canShareCode()` before showing a button.
import { restoreCity, serializeCity } from './city-save.js';

const VERSION = 1;
export const MOST = Object.freeze({ code: 60_000, city: 2_000_000 }); // characters, bytes once unpacked
// What stays with the first player: the people met, the news, the promises.
// A new city field travels unless it is named here.
export const LEFT_OUT = Object.freeze(['chronicle', 'stories', 'visitors', 'petitions', 'record', 'events', 'deliveries']);
const WHOLE = ['scenario', 'gameDay', 'denarii', 'stock', 'foodStock', 'roads', 'residences', 'buildings', 'walls', 'projects', 'built', 'goalsMet'];

export class CityCodeError extends Error {
  // `reason`: 'unreadable', or 'newer' for a code from a later version.
  constructor(reason, cause) {
    super(`City code: ${reason}`, { cause });
    this.name = 'CityCodeError';
    this.reason = reason;
  }
}

export const canShareCode = (scope = globalThis) => {
  try {
    new scope.DecompressionStream('deflate-raw');
    new scope.CompressionStream('deflate-raw');
    return true;
  } catch {
    return false; // no such thing, or not this way of packing
  }
};

// Reads a stream to its end, but never more than `most` bytes: a short code
// can be made to unpack into gigabytes.
async function readAll(stream, most) {
  const reader = stream.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > most) {
      reader.cancel().catch(() => {});
      throw new Error('too long');
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}
const through = (bytes, step, most) => readAll(new Blob([bytes]).stream().pipeThrough(step), most);

const toText = (bytes) => {
  let text = '';
  for (let i = 0; i < bytes.length; i += 4096) text += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
};
const toBytes = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0));

// CRC-32, to notice a letter that was lost or changed on the way.
export function checksum(bytes) {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ((crc ^ -1) >>> 0).toString(16).padStart(8, '0');
}

export async function encodeCity(city) {
  const state = serializeCity(city);
  for (const key of LEFT_OUT) delete state[key];
  Object.assign(state, { paused: false, speedScale: 1 });
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  const packed = await through(bytes, new CompressionStream('deflate-raw'), MOST.city);
  return `LR${VERSION}.${toText(packed)}.${checksum(bytes)}`;
}

// Gives a city ready to play, or throws a CityCodeError. It touches nothing
// else: saving it somewhere is up to whoever asked.
export async function decodeCity(input) {
  // Chats break long lines and add spaces.
  const code = typeof input === 'string' && input.length <= MOST.code * 2 ? input.replace(/\s+/g, '') : '';
  const [, version, body, sum] = (code.length <= MOST.code && code.match(/^LR(\d{1,4})\.([\w-]+)\.([0-9a-f]{8})$/)) || [];
  if (!body) throw new CityCodeError('unreadable');
  if (Number(version) > VERSION) throw new CityCodeError('newer');
  try {
    const bytes = await through(toBytes(body), new DecompressionStream('deflate-raw'), MOST.city);
    if (checksum(bytes) !== sum) throw new Error('changed on the way');
    const state = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    // What is missing in an old save is filled in from the first town. Here
    // it only means that this is not a whole city.
    const missing = WHOLE.find((key) => state?.[key] === undefined);
    if (missing) throw new Error(`no ${missing}`);
    for (const key of LEFT_OUT) delete state[key];
    return restoreCity(state);
  } catch (error) {
    throw new CityCodeError('unreadable', error);
  }
}
