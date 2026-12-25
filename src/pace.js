// How often the game draws (#127). A phone that draws half as often uses
// much less battery, and behind the opening screen nothing is seen at all.
export const PACE = { full: 0, saver: 30, covered: 10 };

export const paceFor = ({ saver, covered }) => (covered ? PACE.covered : saver ? PACE.saver : PACE.full);

// Phaser 3.90 takes a limit only when it starts, so the clock is handed the
// other of its two step functions. The game's own time comes from `delta`,
// which stays the real time since the last frame: days go by just as fast.
export function setPace(loop, fps) {
  if (loop.fpsLimit === fps) return;
  loop.fpsLimit = fps;
  loop.hasFpsLimit = fps > 0;
  // A little under the full time: screens do not tick exactly on the beat.
  loop._limitRate = fps > 0 ? 1000 / fps - 2 : 0;
  loop.raf.callback = (fps > 0 ? loop.stepLimitFPS : loop.step).bind(loop);
}
