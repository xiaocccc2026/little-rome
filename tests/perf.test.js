import test from 'node:test';
import assert from 'node:assert/strict';
import { createFrameLog, createPerf, readoutText } from '../src/perf.js';

test('the frame log averages, finds the slowest frame and counts slow ones', () => {
  const log = createFrameLog();
  for (const at of [0, 20, 40, 60, 160]) log.frame(at);
  const { fps, worst, slow } = log.stats();
  assert.equal(fps, 25); // four frames in 160 ms
  assert.equal(worst, 100);
  assert.equal(slow, 1);
});

test('the slowest frame leaves the window after ten seconds, the count stays', () => {
  const log = createFrameLog();
  log.frame(0);
  log.frame(300);
  for (let at = 320; at <= 10400; at += 20) log.frame(at);
  assert.equal(Math.round(log.stats().worst), 20);
  assert.equal(log.stats().slow, 1);
});

test('a slow frame is blamed on the longest work inside it, or on nothing known', () => {
  const log = createFrameLog();
  log.frame(0);
  log.mark('save', 1, 5);
  log.mark('season', 6, 90);
  log.frame(110); // season
  log.mark('save', 111, 2);
  log.frame(210); // 2 ms of saving does not explain 100 ms
  log.mark('repaint', 215, 60); // began after frame 210, so it is the next one's
  log.frame(290);
  const { causes, work } = log.stats();
  assert.deepEqual(Object.keys(causes), ['season', 'other', 'repaint']);
  assert.equal(causes.season.worst, 110);
  assert.deepEqual(work.save, { count: 2, worst: 5, total: 7 });
});

test('time away in another tab is not a slow frame', () => {
  const log = createFrameLog();
  log.frame(0);
  log.skip();
  log.frame(60000);
  log.frame(60020);
  assert.equal(log.stats().slow, 0);
  assert.equal(log.stats().fps, 50);
});

test('before any frame the readout has numbers, not NaN', () => {
  assert.equal(readoutText(createFrameLog().stats()), '0 fps, worst 0 ms (10 s)\nover 50 ms: 0');
});

test('without the flag the work just runs', () => {
  const perf = createPerf(false); // no document here: it must not touch the page
  assert.equal(perf.time('season', () => 7), 7);
  perf.begin('load')();
});
