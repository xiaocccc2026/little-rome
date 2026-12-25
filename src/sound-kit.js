// The effects of the game as numbers (#71): what the Web Audio code in
// src/sound.js has to play. No recordings. The music is in src/music.js.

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
