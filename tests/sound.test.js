import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSettings, parseSettings } from '../src/settings.js';
import { EFFECTS, EFFECT_NAMES, endOf } from '../src/sound-kit.js';
import { MOST_AT_ONCE, createSound } from '../src/sound.js';
import { TAPS, tapOf } from '../src/tap-sounds.js';
import { VOICES, hissesAt } from '../src/street-sounds.js';
import { ORDER_KINDS } from '../src/orders.js';
import { createGameState } from '../src/game-state.js';
import { isDistrict } from '../src/districts.js';
import { volumesFrom } from '../src/volume-view.js';

// Just enough Web Audio: it counts what is connected and runs a clock.
function fake() {
  const made = { contexts: [], sources: [], gains: [] };
  const param = () => ({ value: 0, target: null, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime(value) { assert.ok(value > 0); }, setTargetAtTime(value) { this.target = value; }, cancelScheduledValues() {} });
  const node = (more = {}) => ({ connected: false, connect() { this.connected = true; }, disconnect() { this.connected = false; }, ...more });
  class Context {
    constructor() { Object.assign(this, { currentTime: 0, state: 'suspended', sampleRate: 100, destination: node() }); made.contexts.push(this); }
    async resume() { this.state = 'running'; }
    async suspend() { this.state = 'suspended'; }
    createGain() { const gain = node({ gain: param() }); made.gains.push(gain); return gain; }
    createBiquadFilter() { return node({ frequency: param(), Q: param() }); }
    createDelay() { return node({ delayTime: param() }); }
    createBuffer(_, length) { const data = new Float32Array(length); return { getChannelData: () => data }; }
    source() {
      const source = node({ frequency: param(), playbackRate: param(), startAt: null, stopAt: null, over: false, start(at) { this.startAt = at; }, stop(at = -1) { this.stopAt = at; } });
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
  const called = new Set([...main.matchAll(/(?:sound\.play|playSeen)\(([^)]*)\)/g)].flatMap(([, inside]) => [...inside.matchAll(/'(\w+)'/g)].map(([, name]) => name)).filter((name) => name !== 'x'));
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
  assert.ok(waiting() <= VOICES.length + 1);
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

test('volumes are kept; the old setting for the street sounds still counts', () => {
  const kept = new Map();
  const storage = () => ({ getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) });
  const settings = createSettings({ storage, languages: [] });
  assert.deepEqual(volumesFrom(settings), { ambience: 0, effects: 0.7, music: 0.7 });
  settings.set({ music: true, effects: false, levels: { ambience: 0.5, effects: 0.5, music: 0.2 } });
  assert.deepEqual(volumesFrom(createSettings({ storage, languages: [] })), { ambience: 0, effects: 0, music: 0.2 });
  assert.deepEqual(parseSettings('{"sound":true}'), { sound: true });
  assert.deepEqual(parseSettings('{"music":1,"levels":{"ambience":2,"effects":0.5,"music":0.5}}'), {});
  // Who had switched the music off keeps it off (#102).
  assert.equal(volumesFrom(createSettings({ storage: () => ({ getItem: () => '{"music":false}' }), languages: [] })).music, 0);
  const old = createSettings({ storage: () => ({ getItem: () => '{"sound":true}' }), languages: [] });
  assert.equal(volumesFrom(old).ambience, 0.7);
});

test('every building has a sound of its own when it is tapped', () => {
  const seen = new Set();
  const things = [...ORDER_KINDS, ...createGameState().buildings.map(({ kind }) => kind)]
    .filter((kind) => !['road', 'aqueduct', 'housing', 'farm', 'statue'].includes(kind) && !isDistrict(kind));
  for (const kind of things) {
    assert.notEqual(tapOf({ kind }), 'other', kind);
    seen.add(JSON.stringify(TAPS[tapOf({ kind })]));
  }
  assert.equal(seen.size, new Set(things).size);
  assert.equal(tapOf({ residents: 4 }), 'house');
  assert.equal(tapOf({ kind: 'market', complete: false }), 'site');
  assert.equal(tapOf({ kind: 'market', fire: 3 }), 'fire');
  assert.equal(tapOf({ kind: 'toString' }), 'other');
  for (const [name, notes] of Object.entries(TAPS)) {
    assert.ok(endOf(notes) <= 1.2, name);
    for (const { from, to, length, loud } of notes) assert.ok(from > 60 && to > 60 && from < 5000 && length > 0 && loud > 0 && loud <= 0.45, name);
  }
  const { sound, pass } = start({ effects: 1 });
  assert.equal(sound.tap({ kind: 'market' }), false);
  sound.touch();
  assert.equal(sound.tap({ kind: 'market' }), true);
  assert.equal(sound.tap({ kind: 'market' }), false);
  assert.equal(sound.tap({ kind: 'school' }), true);
  pass(2);
  assert.equal(sound.sounding(), 0);
});

test('the street by day, by night and in the rain', () => {
  const heard = (around) => VOICES.filter(({ when }) => when(around)).map(({ name }) => name);
  assert.deepEqual(heard({ night: false, weather: 'clear', season: 'spring' }), ['bird', 'market', 'children']);
  assert.deepEqual(heard({ night: true, weather: 'clear', season: 'spring' }), ['cricket', 'owl']);
  assert.deepEqual(heard({ night: true, weather: 'snow', season: 'winter' }), ['owl']);
  assert.deepEqual(heard({ night: false, weather: 'rain', season: 'autumn' }), ['market', 'thunder']);
  for (const { notes } of VOICES) for (const { from, to, length, loud } of notes(() => 0.5)) assert.ok(from > 0 && to > 0 && length > 0 && loud > 0 && loud <= 0.5);
  const { sound, made, pass, waiting } = start({ ambience: 1 });
  sound.touch();
  pass(1);
  sound.setWeather('rain');
  const [murmur, rain] = made.gains.filter(({ gain }) => gain.target !== null).slice(-2);
  assert.equal(murmur.gain.target, hissesAt({ night: false, weather: 'rain' }).murmur);
  assert.ok(rain.gain.target > 0);
  sound.setNight(true);
  assert.ok(murmur.gain.target < 0.01);
  sound.setWeather('clear');
  assert.equal(rain.gain.target, 0);
  pass(60);
  assert.equal(waiting(), VOICES.length);
  sound.setVolume('ambience', 0);
  assert.deepEqual([sound.sounding(), waiting()], [0, 0]);
});

test('an event tune plays once over the music, and only for who has music on (#162)', () => {
  const { sound, made, pass } = start({ effects: 1, music: 1 });
  assert.equal(sound.event('fire'), false); // nothing before the first touch
  sound.touch();
  pass(1);
  const before = made.sources.length;
  assert.equal(sound.event('fire'), true);
  assert.ok(made.sources.length > before);
  assert.equal(sound.event('fire'), false);
  assert.throws(() => sound.event('nothing'), RangeError);
  sound.setHidden(true);
  assert.equal(sound.event('raid'), false);
  sound.setHidden(false);
  sound.setVolume('music', 0);
  assert.equal(sound.event('raid'), false);
  assert.equal(sound.play('fire'), true);
});
