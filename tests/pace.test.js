import test from 'node:test';
import assert from 'node:assert/strict';
import { PACE, paceFor, setPace } from '../src/pace.js';

// The two step functions of Phaser 3.90's clock, as far as they matter here.
function clock() {
  const drawn = [];
  const loop = {
    fpsLimit: 0, hasFpsLimit: false, _limitRate: 0, delta: 0, lastTime: 0, raf: {},
    step(time) { drawn.push(time - loop.lastTime); loop.lastTime = time; },
    stepLimitFPS(time) {
      loop.delta += time - loop.lastTime;
      loop.lastTime = time;
      if (loop.delta < loop._limitRate) return;
      drawn.push(loop.delta);
      loop.delta = 0;
    }
  };
  loop.raf.callback = loop.step;
  const run = (seconds, hertz) => {
    drawn.length = 0;
    for (let tick = 1, from = loop.lastTime; tick <= seconds * hertz; tick += 1) loop.raf.callback(from + tick * 1000 / hertz);
    return drawn;
  };
  return { loop, run };
}

test('sparing the battery draws half as often, whatever the screen', () => {
  for (const hertz of [60, 90, 120]) {
    const { loop, run } = clock();
    assert.equal(run(1, hertz).length, hertz);
    setPace(loop, paceFor({ saver: true, covered: false }));
    const drawn = run(2, hertz);
    assert.ok(drawn.length >= 58 && drawn.length <= 62, `${hertz} Hz: ${drawn.length} in two seconds`);
    // No time is lost: the days go by as fast as before.
    assert.ok(Math.abs(drawn.reduce((sum, ms) => sum + ms, 0) - 2000) < 50);
    setPace(loop, PACE.full);
    assert.equal(run(1, hertz).length, hertz);
  }
});

test('behind the opening screen the city is hardly drawn', () => {
  assert.equal(paceFor({ saver: false, covered: true }), PACE.covered);
  assert.equal(paceFor({ saver: true, covered: true }), PACE.covered);
  assert.equal(paceFor({ saver: false, covered: false }), 0);
});
