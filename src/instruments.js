// The instruments of the music (#102): short samples worked out once by
// arithmetic, the way a 16-bit console kept them, and played faster or
// slower for every other pitch. No recordings. `make()` gives the samples,
// `base` is the pitch they sound at, `loop` says they can be held.
export const RATE = 22050;

// Always the same noise, so a sound is the same on every phone.
function noiseFrom(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 31 - 1;
  };
}
function level(data, peak = 0.9) {
  let most = 0;
  for (const value of data) most = Math.max(most, Math.abs(value));
  return most ? data.map((value) => value * peak / most) : data;
}
const filled = (seconds, valueAt) => {
  const data = new Float32Array(Math.round(seconds * RATE));
  for (let index = 0; index < data.length; index += 1) data[index] = valueAt(index / RATE, index);
  return data;
};

// A plucked string: a burst of noise goes round a line as long as one wave
// and loses a little each time (Karplus and Strong, 1983).
function pluck({ period, seconds, keep, soft }) {
  const random = noiseFrom(7);
  const line = Float32Array.from({ length: period }, random);
  for (let pass = 0; pass < soft; pass += 1) {
    for (let index = 0; index < period; index += 1) line[index] = (line[index] + line[(index + 1) % period]) / 2;
  }
  const mean = line.reduce((sum, value) => sum + value, 0) / period;
  let at = 0;
  let last = 0;
  const data = filled(seconds, (time) => {
    const value = line[at] - mean;
    line[at] = mean + keep * (value + last) / 2;
    last = value;
    at = (at + 1) % period;
    return value * Math.min(1, time / 0.002) * Math.min(1, (seconds - time) / 0.1);
  });
  return level(data);
}
// The averaging above holds each round up by half a sample.
const pluckBase = (period) => RATE / (period + 0.5);

// Sines are looked up: on a phone that is several times quicker.
const STEPS = 16384;
let table = null;
function sine(turns) {
  table ??= Float32Array.from({ length: STEPS }, (_, index) => Math.sin(2 * Math.PI * index / STEPS));
  return table[Math.floor(turns * STEPS) & (STEPS - 1)];
}

// A held tone that joins its own beginning: whole waves, whole wobbles.
// `twin` is a second voice, that many waves faster in one round.
function held({ seconds, waves, partials, wobble = 0, turns = 1, twin = 0 }) {
  return level(filled(seconds, (time) => {
    const round = time / seconds;
    const phase = waves * round + (wobble ? wobble * sine(turns * round) : 0) + 1;
    let sum = 0;
    for (let index = 0; index < partials.length; index += 1) {
      sum += partials[index] * sine((index + 1) * phase);
      if (twin) sum += partials[index] * sine((index + 1) * (phase + twin * round) + index / 6);
    }
    return sum;
  }));
}

const PIPE = { seconds: 0.4, waves: 235 };
const REED = { seconds: 0.4, waves: 235 };
const PAD = { seconds: 2, waves: 440 };
const CHIME = [[1, 1, 3.2], [2.76, 0.35, 5], [5.4, 0.12, 9]]; // pitch, loud, how fast it is gone

export const INSTRUMENTS = Object.freeze({
  // The strings of a lyre, low and high.
  lyre: { base: pluckBase(50), make: () => pluck({ period: 50, seconds: 1.8, keep: 0.996, soft: 2 }) },
  low: { base: pluckBase(150), make: () => pluck({ period: 150, seconds: 2.4, keep: 0.993, soft: 6 }) },
  // The wooden pipe that has the tune, and a sharper one for feast days.
  pipe: { base: PIPE.waves / PIPE.seconds, loop: true, make: () => held({ ...PIPE, partials: [1, 0.28, 0.16, 0.05, 0.02], wobble: 0.055, turns: 2 }) },
  reed: { base: REED.waves / REED.seconds, loop: true, make: () => held({ ...REED, partials: [1, 0.55, 0.6, 0.3, 0.22, 0.1, 0.06], wobble: 0.04, turns: 2 }) },
  // Two voices a hair apart, far behind.
  pad: { base: PAD.waves / PAD.seconds, loop: true, make: () => held({ ...PAD, partials: [1, 0.4, 0.22, 0.1, 0.05], twin: 1 }) },
  chime: { base: 880, make: () => level(filled(1.6, (time) => CHIME
    .reduce((sum, [pitch, loud, fade]) => sum + loud * Math.exp(-fade * time) * sine(880 * pitch * time), 0) * Math.min(1, (1.6 - time) / 0.1))) },
  // A hand on a frame drum, and the jingles of a sistrum.
  drum: { base: 100, make: () => {
    const random = noiseFrom(3);
    let tap = 0;
    return level(filled(0.4, (time) => {
      tap += (random() - tap) * 0.25;
      return Math.exp(-11 * time) * Math.sin(2 * Math.PI * (100 * time + 2.2 * (1 - Math.exp(-22 * time)))) + 0.5 * tap * Math.exp(-70 * time);
    }));
  } },
  rattle: { base: 1000, make: () => {
    const random = noiseFrom(11);
    let last = 0;
    return level(filled(0.16, (time) => {
      const value = random();
      const high = value - last;
      last = value;
      return high * Math.exp(-28 * time) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 46 * time)) * Math.min(1, time / 0.004);
    }));
  } }
});
