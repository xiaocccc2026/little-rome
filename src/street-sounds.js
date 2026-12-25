// What is heard in the street (#71), by day, by night and in the rain
// (#118): notes as in src/sound-kit.js, now and then, over two hisses.
const note = (wave, from, to, at, length, loud) => ({ wave, from, to, at, length, loud });

// `first` and `again`: the least wait in ms, and up to how much more.
export const VOICES = Object.freeze([
  { name: 'bird', first: [900, 1800], again: [1800, 4200], when: ({ night, weather }) => !night && weather === 'clear', notes: (random) => {
    const base = 1900 + random() * 1100;
    return [note('sine', base, base * 1.35, 0, 0.11, 0.035), note('sine', base * 1.35, base * 0.9, 0.1, 0.14, 0.03)];
  } },
  { name: 'market', first: [3000, 5000], again: [6500, 9000], when: ({ night }) => !night, notes: () => [520, 660, 780]
    .map((from, index) => note('triangle', from, from * 1.08, index * 0.13, 0.16, 0.018)) },
  { name: 'children', first: [9000, 9000], again: [9000, 9000], when: ({ night, weather }) => !night && weather !== 'rain', notes: (random) => Array.from({ length: 2 + Math.floor(random() * 2) }, (_, index) => {
    const from = 700 + random() * 450;
    return note('triangle', from, Math.min(1150, from + 60 + random() * 120), index * 0.14, 0.09 + random() * 0.05, 0.011);
  }) },
  { name: 'cricket', first: [600, 900], again: [900, 1500], when: ({ night, weather, season }) => night && weather === 'clear' && season !== 'winter', notes: (random) => {
    const pitch = 3900 + random() * 250;
    return [0, 0.055, 0.11, 0.165].map((at) => note('sine', pitch, pitch, at, 0.04, 0.014));
  } },
  { name: 'owl', first: [5000, 9000], again: [14000, 16000], when: ({ night }) => night, notes: () => [
    note('sine', 390, 360, 0, 0.3, 0.05), note('sine', 380, 372, 0.5, 0.12, 0.035), note('sine', 392, 345, 0.7, 0.5, 0.05)] },
  { name: 'thunder', first: [9000, 14000], again: [24000, 30000], when: ({ weather, season }) => weather === 'rain' && season === 'autumn', notes: () => [
    note('noise', 170, 75, 0, 2.2, 0.5), note('noise', 240, 90, 0.5, 1.8, 0.3)] }
]);

// How loud the two hisses are: the murmur of the town, and the rain.
export const hissesAt = ({ night, weather }) => ({
  murmur: night ? 0.006 : 0.018, rain: weather === 'rain' ? 0.07 : 0
});
export const HISSES = Object.freeze({ murmur: { frequency: 650, Q: 0.7 }, rain: { frequency: 2600, Q: 0.4 } });
