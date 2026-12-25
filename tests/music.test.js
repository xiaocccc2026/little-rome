import test from 'node:test';
import assert from 'node:assert/strict';
import { INSTRUMENTS, RATE } from '../src/instruments.js';
import { PIECES, PIECE_NAMES, barCount, hertz, musicBar } from '../src/music.js';
import { FADE, createMusicPlayer } from '../src/music-player.js';
import { createSound } from '../src/sound.js';

const samples = Object.fromEntries(Object.entries(INSTRUMENTS).map(([voice, { make }]) => [voice, make()]));
const key = (pitch) => Math.round(12 * Math.log2(pitch / 440)) + 120;
// The tune is louder than the strings under it.
const isTune = ({ voice, loud }) => ['pipe', 'reed', 'chime'].includes(voice) || (voice === 'lyre' && loud > 0.2);

test('every part has eight bars and every bar its beats', () => {
  for (const [name, piece] of Object.entries(PIECES)) {
    for (const [part, { chords, tune }] of Object.entries(piece.parts)) {
      assert.equal(chords.split(' ').length, 8, `${name} ${part}`);
      const bars = tune.split(' | ');
      assert.equal(bars.length, 8, `${name} ${part}`);
      for (const bar of bars) assert.equal(bar.split(' ').reduce((sum, one) => sum + Number(one.split('/')[1]), 0), piece.beats, `${name} ${part}: ${bar}`);
    }
  }
});

test('the tune fits the strings under it, and nobody plays out of reach', () => {
  for (const name of PIECE_NAMES) {
    let strong = 0;
    let fits = 0;
    for (let bar = 0; bar < barCount(name); bar += 1) {
      const { notes, length } = musicBar(name, bar);
      assert.ok(length > 1 && length < 5);
      const strings = new Set(notes.filter(({ voice, loud }) => voice === 'low' || voice === 'pad' || (voice === 'lyre' && loud <= 0.2)).map(({ pitch }) => key(pitch) % 12));
      for (const note of notes) {
        assert.ok(note.at >= 0 && note.at < length && note.length > note.release * 0.5 && note.loud > 0 && note.loud <= 0.4);
        assert.ok(INSTRUMENTS[note.voice]);
        const speed = note.pitch / INSTRUMENTS[note.voice].base;
        assert.ok(speed > 0.25 && speed < 3, `${name} ${bar} ${note.voice} ${speed}`);
        if (!isTune(note) || note.at > 0) continue;
        strong += 1;
        if (strings.has(key(note.pitch) % 12)) fits += 1;
      }
    }
    assert.ok(fits / strong >= 0.8, `${name}: ${fits} of ${strong}`);
  }
});

test('seven pieces, each its own, longer than a minute, and round again', () => {
  assert.deepEqual(PIECE_NAMES, ['spring', 'summer', 'autumn', 'winter', 'night', 'festival', 'title']);
  const tunes = PIECE_NAMES.map((name) => JSON.stringify(Object.values(PIECES[name].parts).map(({ tune }) => tune)));
  assert.equal(new Set(tunes).size, PIECE_NAMES.length);
  for (const name of PIECE_NAMES) {
    assert.ok(barCount(name) * PIECES[name].beat * PIECES[name].beats > 60, name);
    assert.deepEqual(musicBar(name, 3), musicBar(name, 3 + barCount(name)));
  }
  assert.equal(hertz('A4'), 440);
  assert.equal(Math.round(hertz('C5')), 523);
  assert.equal(Math.round(hertz('F#3')), 185);
});

test('the instruments are in tune, not too loud, and join their own beginning', () => {
  for (const [voice, { base, loop }] of Object.entries(INSTRUMENTS)) {
    const data = samples[voice];
    let peak = 0;
    let mean = 0;
    let steepest = 0;
    for (let index = 0; index < data.length; index += 1) {
      peak = Math.max(peak, Math.abs(data[index]));
      mean += data[index] / data.length;
      if (index) steepest = Math.max(steepest, Math.abs(data[index] - data[index - 1]));
    }
    assert.ok(peak > 0.85 && peak <= 0.901, `${voice} ${peak}`);
    assert.ok(Math.abs(mean) < 0.01, `${voice} ${mean}`);
    if (loop) assert.ok(Math.abs(data[0] - data.at(-1)) <= steepest * 1.05, `${voice} clicks`);
    if (['drum', 'rattle'].includes(voice)) continue;
    // Which pitch near its base is the strongest?
    const part = data.subarray(200, 200 + 8192);
    let best = { power: 0 };
    for (let cents = -50; cents <= 50; cents += 5) {
      const turn = 2 * Math.PI * base * 2 ** (cents / 1200) / RATE;
      let [real, imaginary] = [0, 0];
      part.forEach((value, index) => {
        const seen = value * (0.5 - 0.5 * Math.cos(2 * Math.PI * index / part.length));
        real += seen * Math.cos(turn * index);
        imaginary += seen * Math.sin(turn * index);
      });
      const power = real ** 2 + imaginary ** 2;
      if (power > best.power) best = { power, cents };
    }
    assert.ok(Math.abs(best.cents) <= 5, `${voice} is ${best.cents} cents off`);
  }
});

// All the notes of a piece added up the way the player plays them.
function mix(name, bars) {
  const { length } = musicBar(name, 0);
  const out = new Float32Array(Math.ceil((bars * length + 4) * RATE));
  for (let bar = 0; bar < bars; bar += 1) {
    for (const { voice, pitch, at, length: lasts, loud, attack, release } of musicBar(name, bar).notes) {
      const data = samples[voice];
      const { base, loop } = INSTRUMENTS[voice];
      const first = Math.round((bar * length + at) * RATE);
      const count = Math.round(lasts * RATE);
      for (let index = 0; index < count; index += 1) {
        const place = Math.floor(index * pitch / base);
        if (!loop && place >= data.length) break;
        const time = index / RATE;
        out[first + index] += data[place % data.length] * loud * Math.min(1, attack ? time / attack : 1, (lasts - time) / release);
      }
    }
  }
  return out;
}
test('no piece is far louder than another, and none can clip', () => {
  const loudness = {};
  for (const name of PIECE_NAMES) {
    const out = mix(name, 18);
    let peak = 0;
    let power = 0;
    for (const value of out) {
      peak = Math.max(peak, Math.abs(value));
      power += value ** 2 / out.length;
    }
    // On the way out it is 0.65 of this at most, with an echo of a third.
    assert.ok(peak < 1.05, `${name} ${peak}`);
    loudness[name] = 10 * Math.log10(power);
  }
  const { night, ...others } = loudness;
  const all = Object.values(others);
  assert.ok(Math.max(...all) - Math.min(...all) < 5, JSON.stringify(loudness));
  assert.ok(night < Math.min(...all), JSON.stringify(loudness));
});

// A clock and nodes that remember what they were told.
function stage() {
  const param = () => ({ value: 0, ends: [], setValueAtTime() {}, linearRampToValueAtTime(value, at) { this.ends.push([value, at]); }, setTargetAtTime() {}, exponentialRampToValueAtTime() {} });
  const nodes = [];
  const node = (more = {}) => {
    const made = { to: [], connect(other) { this.to.push(other); }, disconnect() { this.to = []; }, ...more };
    nodes.push(made);
    return made;
  };
  const sources = [];
  const context = {
    currentTime: 0, state: 'running', sampleRate: 100, destination: {}, resume() {}, suspend() {},
    createGain: () => node({ gain: param() }), createDelay: () => node({ delayTime: param() }),
    createBiquadFilter: () => node({ frequency: param(), Q: param() }), createOscillator: () => context.createBufferSource(),
    createBuffer: (_, length) => { const data = new Float32Array(length); return { getChannelData: () => data }; },
    createBufferSource() {
      const source = node({ playbackRate: param(), frequency: param(), start(at) { this.at = at; }, stop(at = 0) { this.end = at; } });
      sources.push(source);
      return source;
    }
  };
  let due = [];
  let id = 0;
  const timers = { set: (callback, delay) => { due.push({ id: ++id, callback, at: context.currentTime + delay / 1000 }); return id; }, clear: (one) => { due = due.filter((other) => other.id !== one); } };
  const pass = (seconds) => {
    for (const until = context.currentTime + seconds; context.currentTime < until;) {
      context.currentTime += 0.05;
      for (const one of due.filter(({ at }) => at <= context.currentTime)) {
        due = due.filter((other) => other !== one);
        one.callback();
      }
      for (const source of sources) if (!source.over && source.end <= context.currentTime) { source.over = true; source.onended?.(); }
    }
  };
  return { context, timers, pass, sources, nodes, waiting: () => due.length };
}

test('another piece comes at the end of a phrase and fades in; the last one is let go', () => {
  const { context, timers, pass, nodes, waiting } = stage();
  const player = createMusicPlayer({ context, out: {}, timers });
  player.want('spring');
  player.start();
  pass(4);
  player.want('night');
  const decks = () => nodes.filter(({ gain, to }) => gain?.ends.some(([value, at]) => value === 1 || (value === 0 && at > 0)) && to.length === 2);
  pass(musicBar('spring', 0).length * 0.8);
  const [old, fresh] = decks();
  assert.equal(old.gain.ends.at(-1)[0], 0);
  assert.equal(fresh.gain.ends.at(-1)[0], 1);
  pass(FADE + 1);
  assert.equal(old.to.length, 0);
  assert.ok(player.sounding() > 0);
  player.stop();
  assert.deepEqual([player.sounding(), waiting(), nodes.filter(({ to }) => to.length).length], [0, 0, 0]);
});

test('ten minutes of music leave nothing behind', () => {
  const { context, timers, pass, nodes } = stage();
  const player = createMusicPlayer({ context, out: {}, timers });
  let most = 0;
  player.want('festival');
  player.start();
  for (let minute = 0; minute < 10; minute += 1) {
    player.want(PIECE_NAMES[minute % PIECE_NAMES.length]);
    for (let second = 0; second < 60; second += 5) {
      pass(5);
      most = Math.max(most, player.sounding());
    }
  }
  assert.ok(most < 60, `${most} at once`);
  assert.ok(nodes.filter(({ to }) => to.length).length < 130);
});

test('a festival comes before the night, the night before the season', () => {
  const { context, timers, pass, sources } = stage();
  const sound = createSound({ volumes: { music: 1 }, contextClass: function Context() { return context; }, timers, random: () => 0.5 });
  sound.setMood({ season: 'winter', festival: false });
  sound.setNight(true);
  sound.touch();
  const lengths = new Set(sources.map(({ buffer }) => buffer));
  assert.ok(lengths.size >= 3);
  const [first] = musicBar('night', 0).notes;
  assert.equal(sources[0].playbackRate.value, first.pitch / INSTRUMENTS[first.voice].base);
  const before = sources.length;
  sound.setMood({ season: 'winter', festival: true });
  pass(12);
  const reed = sources.slice(before).some(({ buffer }) => buffer.getChannelData(0).length === samples.reed.length && buffer.getChannelData(0)[5] === samples.reed[5]);
  assert.ok(reed);
});
