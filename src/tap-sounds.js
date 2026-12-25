// What a building sounds like when the player taps it (#118): notes as in
// src/sound-kit.js, short and softer than the news of the city.
const note = (wave, from, to, at, length, loud) => ({ wave, from, to, at, length, loud });
const each = (times, make) => times.flatMap(make);
const drop = (at, from = 520) => note('sine', from, from * 2.1, at, 0.09, 0.14);
const rustle = (at, pitch, length = 0.22) => note('noise', pitch, pitch * 1.3, at, length, 0.2);
const coin = (at, pitch) => [note('sine', pitch, pitch, at, 0.16, 0.08), note('sine', pitch * 1.51, pitch * 1.51, at, 0.1, 0.05)];
const bell = (at, pitch, length, loud) => [note('sine', pitch, pitch, at, length, loud), note('sine', pitch * 2.4, pitch * 2.4, at, length * 0.5, loud * 0.35), note('sine', pitch * 0.5, pitch * 0.5, at, length, loud * 0.5)];

// Hisses and thin tones need more to be heard as well as the rest.
const louder = (much, notes) => notes.map((one) => ({ ...one, loud: one.loud * much }));

export const TAPS = Object.freeze({
  // Two knocks on a wooden door.
  house: each([0, 0.15], (at) => [note('triangle', 240, 150, at, 0.08, 0.22), note('noise', 700, 400, at, 0.05, 0.14)]),
  // A hammer rings on iron, twice and a little one.
  site: each([[0, 1], [0.22, 1], [0.36, 0.5]], ([at, much]) => [note('triangle', 1240, 1220, at, 0.16, 0.12 * much), note('sine', 3130, 3100, at, 0.1, 0.05 * much), note('noise', 2600, 1500, at, 0.03, 0.2 * much)]),
  // Fired pots against each other, over the hum of the wheel.
  workshop: [note('triangle', 92, 104, 0, 0.6, 0.16), ...each([[0.05, 880], [0.24, 1175], [0.4, 990]], ([at, pitch]) => [note('triangle', pitch, pitch * 0.97, at, 0.11, 0.13), note('noise', 1900, 1200, at, 0.03, 0.12)])],
  'clay-pit': each([0, 0.28], (at) => [note('noise', 420, 900, at, 0.13, 0.3), note('triangle', 130, 85, at + 0.1, 0.12, 0.2)]),
  // A beam creaks, and the oil runs.
  'oil-press': [note('sawtooth', 92, 128, 0, 0.42, 0.06), note('noise', 500, 340, 0, 0.4, 0.12), drop(0.45, 340), drop(0.56, 400)],
  // Wine out of a narrow neck.
  winery: [300, 345, 390, 440, 500].map((pitch, index) => note('sine', pitch, pitch * 1.5, index * 0.1, 0.1, 0.16)),
  // Water in a big room.
  bathhouse: [note('noise', 500, 1100, 0, 0.5, 0.18), note('noise', 1100, 450, 0.45, 0.55, 0.14), drop(0.2), drop(0.5, 640), drop(0.72, 470)],
  well: [drop(0), drop(0.16, 610), note('sine', 240, 420, 0.3, 0.2, 0.12)],
  fountain: [note('noise', 1700, 2100, 0, 0.7, 0.1), ...[700, 860, 610, 980].map((pitch, index) => drop(index * 0.13, pitch))],
  // The class says it after the teacher.
  school: [note('triangle', 294, 290, 0, 0.14, 0.18), note('triangle', 330, 326, 0.16, 0.18, 0.18), ...each([[0.42, 587], [0.57, 659]], ([at, pitch]) => [note('triangle', pitch, pitch * 0.99, at, 0.13, 0.09), note('triangle', pitch * 1.26, pitch * 1.25, at + 0.01, 0.13, 0.06), note('triangle', pitch * 0.75, pitch * 0.76, at + 0.02, 0.13, 0.06)])],
  // A scroll is rolled open.
  library: louder(1.6, [rustle(0, 2400, 0.3), rustle(0.24, 3200, 0.26), note('triangle', 330, 300, 0.5, 0.07, 0.1)]),
  // Coins on a table.
  market: [...coin(0, 2093), ...coin(0.09, 2637), ...coin(0.2, 2349), ...coin(0.27, 3136), note('triangle', 440, 523, 0.36, 0.16, 0.08)],
  temple: louder(0.75, bell(0, 294, 1.1, 0.16)),
  'small-temple': louder(0.9, bell(0, 440, 0.8, 0.13)),
  // A mortar goes round.
  clinic: louder(2.2, each([0, 0.24, 0.48], (at) => [note('noise', 1300, 2200, at, 0.17, 0.12), note('sine', 1568, 1560, at + 0.17, 0.08, 0.07)])),
  // Two notes on a small horn: ready.
  prefecture: louder(2.2, [note('sawtooth', 220, 220, 0, 0.14, 0.06), note('sawtooth', 330, 330, 0.16, 0.3, 0.07)]),
  // The crowd.
  theater: louder(1.6, [note('noise', 700, 1300, 0, 0.5, 0.2), ...[0.1, 0.2, 0.29, 0.38, 0.46].map((at) => note('noise', 1700, 1300, at, 0.04, 0.24))]),
  arena: louder(1.45, [note('noise', 420, 1100, 0, 0.9, 0.3), note('sawtooth', 196, 196, 0.1, 0.2, 0.05), note('sawtooth', 294, 294, 0.32, 0.45, 0.06)]),
  lighthouse: [note('sine', 392, 392, 0, 0.5, 0.08), note('sine', 587, 587, 0.18, 0.6, 0.06), note('noise', 300, 700, 0, 0.7, 0.05)],
  // Hooves and wheels going round, and the crowd over them (#174).
  circus: louder(1.4, [note('noise', 500, 1300, 0, 0.9, 0.28), ...each([[0.05, 0.07], [0.2, 0.07], [0.35, 0.07], [0.5, 0.07]], ([at, loud]) => note('triangle', 180, 140, at, 0.06, loud))]),
  // Wind in the wheat; leaves; a bird in the vines.
  'wheat-farm': louder(1.5, [rustle(0, 1500, 0.35), rustle(0.28, 1900, 0.4)]),
  'vegetable-farm': louder(1.5, [note('noise', 700, 380, 0, 0.12, 0.26), rustle(0.16, 2100, 0.2)]),
  'olive-farm': louder(1.3, [rustle(0, 2500, 0.3), ...[0.2, 0.3, 0.37].map((at) => note('triangle', 520, 380, at, 0.05, 0.12))]),
  vineyard: louder(1.5, [rustle(0, 2200, 0.25), note('sine', 2200, 2900, 0.26, 0.09, 0.07), note('sine', 2900, 2100, 0.36, 0.12, 0.06)]),
  // Grain on grain; a crate set down.
  granary: louder(1.8, [note('noise', 3000, 2300, 0, 0.55, 0.13), note('noise', 900, 600, 0.05, 0.45, 0.1)]),
  warehouse: louder(0.75, [note('triangle', 150, 72, 0, 0.17, 0.3), note('noise', 520, 260, 0, 0.12, 0.22), note('triangle', 190, 110, 0.24, 0.1, 0.18)]),
  // A plank, and the river under it.
  dock: [note('triangle', 175, 135, 0, 0.12, 0.22), note('noise', 380, 760, 0.12, 0.4, 0.18), note('noise', 760, 380, 0.45, 0.4, 0.12)],
  arch: [note('triangle', 196, 196, 0, 0.7, 0.12), note('triangle', 294, 294, 0.12, 0.7, 0.12), note('triangle', 392, 392, 0.24, 0.8, 0.12)],
  // It burns: nothing else can be heard.
  fire: louder(1.2, [note('noise', 500, 1100, 0, 0.7, 0.3), ...[0.06, 0.19, 0.27, 0.44, 0.52].map((at) => note('noise', 2600, 1700, at, 0.03, 0.3))]),
  // Anything else: a finger on stone.
  other: louder(1.3, [note('triangle', 330, 270, 0, 0.08, 0.16), note('noise', 1100, 800, 0, 0.04, 0.1)])
});

// Which of them for this home or building.
export function tapOf(thing) {
  if (thing.fire) return 'fire';
  if (thing.residents !== undefined) return 'house';
  if (thing.complete === false) return 'site';
  return Object.hasOwn(TAPS, thing.kind) ? thing.kind : 'other';
}
