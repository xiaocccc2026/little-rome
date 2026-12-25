import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSettings, parseSettings } from '../src/settings.js';
import { EFFECTS, EFFECT_NAMES, KEYS, LOOP_BARS, beatLength, endOf, musicBar } from '../src/sound-kit.js';
import { MOST_AT_ONCE, createSound } from '../src/sound.js';
import { volumesFrom } from '../src/volume-view.js';

// Just enough Web Audio: it counts what is connected and runs a clock.
function fake() {
  const made = { contexts: [], sources: [], gains: [] };
  const param = () => ({ value: 0, target: null, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime(value) { assert.ok(value > 0); }, setTargetAtTime(value) { this.target = value; } });
  const node = (more = {}) => ({ connected: false, connect() { this.connected = true; }, disconnect() { this.connected = false; }, ...more });
  class Context {
    constructor() { Object.assign(this, { currentTime: 0, state: 'suspended', sampleRate: 100, destination: node() }); made.contexts.push(this); }
    async resume() { this.state = 'running'; }
    async suspend() { this.state = 'suspended'; }
    createGain() { const gain = node({ gain: param() }); made.gains.push(gain); return gain; }
    createBiquadFilter() { return node({ frequency: param(), Q: param() }); }
    createBuffer(_, length) { const data = new Float32Array(length); return { getChannelData: () => data }; }
    source() {
      const source = node({ frequency: param(), startAt: null, stopAt: null, over: false, start(at) { this.startAt = at; }, stop(at = -1) { this.stopAt = at; } });
      made.sources.push(source);
      return source;
    }
    createOscillator() { return this.source(); }
    createBufferSource() { return this.source(); }
  }
  let waiting = [];
  let id = 0;
  const timers = {
    set: (callback, delay) => { waiting.push({ id: ++id, callback, due: made.contexts[0].currentTime + delay / 1000 }); return id; },
    clear: (timer) => { waiting = waiting.filter((one) => one.id !== timer); }
  };
  const pass = (seconds) => {
    const [context] = made.contexts;
    const until = context.currentTime + seconds;
    while (context.currentTime < until) {
      context.currentTime += 0.05;
      for (const one of waiting.filter(({ due }) => due <= context.currentTime)) {
        waiting = waiting.filter((other) => other !== one);
        one.callback();
      }
      for (const source of made.sources) {
        if (source.over || source.stopAt === null || source.stopAt > context.currentTime) continue;
        source.over = true;
        source.onended?.();
      }
    }
  };
  return { made, Context, timers, pass, waiting: () => waiting.length };
}
const start = (volumes) => {
  const kit = fake();
  const sound = createSound({ volumes, contextClass: kit.Context, timers: kit.timers, random: () => 0.5 });
  return { ...kit, sound };
};

test('every name the game calls has a sound, and every sound is called', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const called = new Set([...main.matchAll(/sound\.play\(([^)]*)\)/g)].flatMap(([, inside]) => [...inside.matchAll(/'(\w+)'/g)].map(([, name]) => name)).filter((name) => name !== 'x'));
  assert.deepEqual([...called].sort(), [...EFFECT_NAMES].sort());
  for (const notes of Object.values(EFFECTS)) {
    assert.ok(endOf(notes) <= 1.2);
    for (const { from, to, length, loud } of notes) assert.ok(from > 0 && to > 0 && length > 0 && loud > 0 && loud <= 0.5);
  }
  const { sound } = start({ effects: 1 });
  assert.throws(() => sound.play('trumpet'), RangeError);
});

test('silent until the first touch; then one context for everything', () => {
  const { sound, made } = start({ ambience: 1, effects: 1, music: 1 });
  assert.equal(sound.play('built'), false);
  assert.equal(made.contexts.length, 0);
  sound.touch();
  sound.touch();
  sound.setVolume('ambience', 0);
  sound.setVolume('ambience', 0.5);
  assert.equal(made.contexts.length, 1);
  assert.equal(made.contexts[0].state, 'running');
  assert.equal(sound.play('built'), true);
});

test('the same effect not twice in 0.3 seconds, and six at most together', () => {
  const { sound, pass } = start({ effects: 1 });
  sound.touch();
  assert.equal(sound.play('goal'), true);
  assert.equal(sound.play('goal'), false);
  pass(0.35);
  assert.equal(sound.play('goal'), true);
  pass(2);
  assert.equal(EFFECT_NAMES.map((name) => sound.play(name)).filter(Boolean).length, MOST_AT_ONCE);
  pass(2);
  assert.equal(sound.sounding(), 0);
  assert.equal(sound.play('fire'), true);
});

test('a volume of nothing makes no sound at all', () => {
  const { sound, made, waiting, pass } = start({ ambience: 0, effects: 0, music: 0 });
  sound.touch();
  assert.equal(sound.play('built'), false);
  assert.equal(made.contexts.length, 0);
  sound.setVolume('music', 1);
  sound.setVolume('ambience', 1);
  pass(1);
  assert.ok(sound.sounding() > 2);
  sound.setVolume('music', 0);
  sound.setVolume('ambience', 0);
  assert.deepEqual([sound.sounding(), waiting(), made.contexts[0].state], [0, 0, 'suspended']);
});

test('nothing piles up while it plays for ten minutes', () => {
  const { sound, made, pass, waiting } = start({ ambience: 1, effects: 1, music: 1 });
  sound.touch();
  let most = 0;
  for (let second = 0; second < 600; second += 1) {
    EFFECT_NAMES.forEach((name) => sound.play(name));
    pass(1);
    most = Math.max(most, sound.sounding());
  }
  assert.ok(most < 60, `${most} at once`);
  assert.ok(waiting() <= 4);
  assert.ok(made.sources.length > 2000);
  assert.ok(made.sources.filter(({ over, connected }) => over && connected).length === 0);
  assert.ok(made.gains.filter(({ connected }) => connected).length < 70);
});

test('a hidden page stops everything and goes on when it is back', () => {
  const { sound, made, waiting, pass } = start({ ambience: 1, effects: 1, music: 1 });
  sound.touch();
  sound.play('goal');
  sound.setHidden(true);
  assert.deepEqual([sound.sounding(), waiting(), made.contexts[0].state, sound.play('built')], [0, 0, 'suspended', false]);
  sound.setHidden(false);
  pass(1);
  assert.equal(made.contexts[0].state, 'running');
  assert.ok(sound.sounding() > 2);
  assert.equal(made.contexts.length, 1);
});

test('softer music at night', () => {
  const { sound, made } = start({ effects: 1, music: 1 });
  sound.touch();
  const [, effects, music] = made.gains;
  const day = [effects.gain.target, music.gain.target];
  sound.setNight(true);
  assert.equal(effects.gain.target, day[0]);
  assert.ok(music.gain.target > 0 && music.gain.target < day[1]);
  sound.setNight(false);
  assert.equal(music.gain.target, day[1]);
});

test('without Web Audio, or with a broken one, the game goes on in silence', () => {
  const none = createSound({ volumes: { effects: 1 }, contextClass: null });
  none.touch();
  none.setVolume('music', 1);
  none.setHidden(true);
  assert.equal(none.play('built'), false);
  const { warn } = console;
  console.warn = () => {};
  try {
    const broken = createSound({ volumes: { effects: 1 }, contextClass: class { constructor() { throw new Error('no device'); } } });
    broken.touch();
    assert.equal(broken.play('built'), false);
  } finally {
    console.warn = warn;
  }
});

test('the tune: a key for each season, quicker at a festival, with a rest', () => {
  const pitches = Object.keys(KEYS).map((season) => Array.from({ length: LOOP_BARS }, (_, bar) => musicBar(bar, { season }).notes.map(({ from }) => Math.round(from))));
  assert.equal(new Set(pitches.map((tune) => JSON.stringify(tune))).size, 4);
  for (const tune of pitches) {
    assert.ok(tune.flat().every((pitch) => pitch > 70 && pitch < 1200));
    assert.equal(tune.filter((bar) => bar.length === 0).length, 6);
  }
  assert.ok(beatLength(true) < beatLength(false));
  assert.ok(musicBar(0, { festival: true }).length < musicBar(0).length);
  assert.deepEqual(musicBar(3), musicBar(3 + LOOP_BARS));
});

test('volumes are kept; the old setting for the street sounds still counts', () => {
  const kept = new Map();
  const storage = () => ({ getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) });
  const settings = createSettings({ storage, languages: [] });
  assert.deepEqual(volumesFrom(settings), { ambience: 0, effects: 0.7, music: 0 });
  settings.set({ music: true, effects: false, levels: { ambience: 0.5, effects: 0.5, music: 0.2 } });
  assert.deepEqual(volumesFrom(createSettings({ storage, languages: [] })), { ambience: 0, effects: 0, music: 0.2 });
  assert.deepEqual(parseSettings('{"sound":true}'), { sound: true });
  assert.deepEqual(parseSettings('{"music":1,"levels":{"ambience":2,"effects":0.5,"music":0.5}}'), {});
  const old = createSettings({ storage: () => ({ getItem: () => '{"sound":true}' }), languages: [] });
  assert.equal(volumesFrom(old).ambience, 0.7);
});
