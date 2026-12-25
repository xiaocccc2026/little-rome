// Every sound of the game as numbers (#71): what the Web Audio code in
// src/sound.js has to play. No recordings. The melody was written for this
// game; it is nobody else's tune.

// A note of an effect: `wave` ('noise' for a hiss through a filter), the
// pitch it starts at and glides `to`, when, how long, how loud. In seconds
// and hertz.
const note = (wave, from, to, at, length, loud) => ({ wave, from, to, at, length, loud });
const run = (wave, pitches, step, length, loud) => pitches.map((pitch, index) => note(wave, pitch, pitch, index * step, length, loud));

export const EFFECTS = Object.freeze({
  // The stamp on an order.
  confirm: [note('triangle', 520, 520, 0, 0.09, 0.3), note('triangle', 780, 780, 0.07, 0.14, 0.3)],
  // Two blows of a hammer: the builders are there.
  work: [0, 0.2].flatMap((at) => [note('noise', 1800, 900, at, 0.06, 0.35), note('square', 210, 150, at, 0.07, 0.1)]),
  built: run('triangle', [392, 494, 587, 784], 0.09, 0.28, 0.28),
  demolish: [note('noise', 900, 180, 0, 0.5, 0.5), note('triangle', 130, 55, 0, 0.35, 0.4)],
  houseUp: run('sine', [659, 880], 0.1, 0.22, 0.2),
  goal: [...run('triangle', [523, 659, 784], 0.12, 0.2, 0.28), note('triangle', 1047, 1047, 0.36, 0.6, 0.3), note('triangle', 784, 784, 0.36, 0.6, 0.18)],
  // A horn on the river, up when it comes and down when it goes.
  shipIn: [note('sawtooth', 147, 147, 0, 0.35, 0.12), note('sawtooth', 196, 196, 0.38, 0.6, 0.13)],
  shipOut: [note('sawtooth', 196, 196, 0, 0.35, 0.12), note('sawtooth', 147, 147, 0.38, 0.6, 0.12)],
  festival: [...run('square', [392, 392, 523, 659], 0.13, 0.16, 0.09), note('square', 784, 784, 0.52, 0.5, 0.1)],
  fire: [note('noise', 500, 1400, 0, 0.7, 0.4), note('square', 740, 740, 0, 0.13, 0.12), note('square', 587, 587, 0.18, 0.13, 0.12), note('square', 740, 740, 0.36, 0.13, 0.12)],
  repaired: run('sine', [440, 554, 659], 0.11, 0.25, 0.22),
  noMoney: [note('triangle', 233, 220, 0, 0.16, 0.32), note('triangle', 175, 165, 0.17, 0.26, 0.32)]
});
export const EFFECT_NAMES = Object.keys(EFFECTS);
export const endOf = (notes) => Math.max(...notes.map(({ at, length }) => at + length));

// The tune: eight bars of four beats, as [step of the scale, beats]. Null
// is a rest. Four bars ask, four answer.
const TUNE = [
  [[0, 1], [2, 1], [4, 1.5], [3, 0.5]],
  [[2, 1], [1, 1], [2, 2]],
  [[4, 1], [5, 0.5], [4, 0.5], [2, 1], [1, 1]],
  [[1, 3], [null, 1]],
  [[0, 1], [2, 1], [4, 1], [7, 1]],
  [[6, 0.5], [5, 0.5], [4, 1], [5, 2]],
  [[4, 0.5], [3, 0.5], [2, 1], [1, 1], [-1, 1]],
  [[0, 3], [null, 1]]
];
const BASS = [0, -3, 2, -3, 0, -2, -3, 0]; // step of the scale under each bar
const SILENT_BARS = 6; // between one time and the next, so it does not wear out
export const LOOP_BARS = TUNE.length + SILENT_BARS;
export const BEATS_IN_BAR = 4;

// Each season has a key and a scale of its own.
export const KEYS = Object.freeze({
  spring: { root: 392, scale: [0, 2, 4, 5, 7, 9, 11] },
  summer: { root: 440, scale: [0, 2, 4, 5, 7, 9, 10] },
  autumn: { root: 349.23, scale: [0, 2, 3, 5, 7, 9, 10] },
  winter: { root: 329.63, scale: [0, 2, 3, 5, 7, 8, 10] }
});
const pitchOf = ({ root, scale }, step) => root
  * 2 ** ((scale[((step % 7) + 7) % 7] + 12 * Math.floor(step / 7)) / 12);
export const beatLength = (festival) => 60 / (festival ? 116 : 80);

// The notes of one bar, `bar` counting on for ever.
export function musicBar(bar, { season = 'spring', festival = false } = {}) {
  const key = KEYS[season];
  const beat = beatLength(festival);
  const place = bar % LOOP_BARS;
  const notes = [];
  if (place < TUNE.length) {
    let at = 0;
    for (const [step, beats] of TUNE[place]) {
      if (step !== null) notes.push(note('triangle', pitchOf(key, step), pitchOf(key, step), at * beat, Math.min(beats * beat * 1.4, 1.8), 0.24));
      at += beats;
    }
    const low = pitchOf(key, BASS[place]) / 2;
    notes.push(note('sine', low, low, 0, beat * 2, 0.2), note('sine', low * 1.5, low * 1.5, 2 * beat, beat * 1.8, 0.1));
  }
  return { notes, length: BEATS_IN_BAR * beat };
}
