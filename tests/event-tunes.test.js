import test from 'node:test';
import assert from 'node:assert/strict';
import { EVENT_TUNES, EVENT_TUNE_NAMES, eventTune, tuneFor } from '../src/event-tunes.js';
import { INSTRUMENTS, RATE } from '../src/instruments.js';
import { createMusicPlayer } from '../src/music-player.js';

test('all voices of a tune end together, in reach, within eight seconds', () => {
  assert.deepEqual(EVENT_TUNE_NAMES, ['fire', 'raid', 'harvest', 'arch']);
  for (const name of EVENT_TUNE_NAMES) {
    const { notes, length } = eventTune(name);
    assert.ok(length > 3.5 && length < 8, `${name} ${length}`);
    const long = EVENT_TUNES[name].voices.map(([, , line]) => line.split(' ').reduce((sum, one) => sum + Number(one.split('/')[1]), 0));
    assert.ok(Math.max(...long) - Math.min(...long) <= 0.5, `${name} ${long}`);
    for (const { voice, pitch, at, length: lasts, loud } of notes) {
      const speed = pitch / INSTRUMENTS[voice].base;
      assert.ok(speed > 0.25 && speed < 3 && at >= 0 && at < length && lasts > 0 && loud > 0 && loud < 0.5, `${name} ${voice} ${speed}`);
    }
  }
});

test('none of them clips over the music', () => {
  const samples = Object.fromEntries(Object.entries(INSTRUMENTS).map(([voice, { make }]) => [voice, make()]));
  for (const name of EVENT_TUNE_NAMES) {
    const { notes, length } = eventTune(name);
    const out = new Float32Array(Math.ceil((length + 2) * RATE));
    for (const { voice, pitch, at, length: lasts, loud, attack, release } of notes) {
      const { base, loop } = INSTRUMENTS[voice];
      for (let index = 0; index < lasts * RATE; index += 1) {
        const place = Math.floor(index * pitch / base);
        if (!loop && place >= samples[voice].length) break;
        const time = index / RATE;
        out[Math.round(at * RATE) + index] += samples[voice][place % samples[voice].length] * loud * Math.min(1, attack ? time / attack : 1, (lasts - time) / release);
      }
    }
    // 0.65 of this goes out; the music under it is a quarter of its usual.
    const peak = out.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
    assert.ok(peak > 0.25 && peak < 1.2, `${name} ${peak}`);
  }
});

test('the music steps back; only what matters more cuts in; nothing is left', () => {
  const param = () => ({ value: 1, targets: [], setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime(value) { this.targets.push(value); } });
  const nodes = [];
  const node = (more = {}) => { const made = { to: [], connect(other) { this.to.push(other); }, disconnect() { this.to = []; }, ...more }; nodes.push(made); return made; };
  let tick = null;
  const context = {
    currentTime: 0, createGain: () => node({ gain: param() }), createDelay: () => node({ delayTime: param() }), createBiquadFilter: () => node({ frequency: param() }),
    createBuffer: (_, length) => ({ getChannelData: () => new Float32Array(length) }), createBufferSource: () => node({ playbackRate: param(), start() {}, stop() {} })
  };
  const player = createMusicPlayer({ context, out: {}, timers: { set: (callback) => { tick = callback; return 1; }, clear: () => { tick = null; } } });
  assert.equal(player.interrupt('fire'), false);
  player.want('spring');
  player.start();
  assert.equal(player.interrupt('fire'), true);
  assert.deepEqual(nodes[0].gain.targets, [0.25, 1]);
  assert.equal(player.interrupt('harvest'), false);
  assert.equal(player.interrupt('raid'), true);
  context.currentTime = 20;
  tick();
  assert.equal(player.interrupt('harvest'), true);
  player.stop();
  assert.equal(player.sounding(), 0);
  assert.equal(nodes.filter(({ to }) => to.length).length, 0);
});

test('which news has a tune', () => {
  assert.equal(tuneFor({ type: 'fire', item: {} }), 'fire');
  assert.equal(tuneFor({ type: 'repaired', item: {} }), null);
  assert.equal(tuneFor({ type: 'card' }, { type: 'raid' }), 'raid');
  assert.equal(tuneFor({ type: 'card' }, { type: 'fire' }), null);
  assert.equal(tuneFor({ type: 'card' }), null);
  assert.equal(tuneFor({ type: 'story', what: 'harvest_good' }), 'harvest');
  assert.equal(tuneFor({ type: 'story', what: 'harvest_dry' }), null);
});
