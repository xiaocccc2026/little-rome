// Smoothness readout (#46): open the page with ?perf=1 and a corner box
// says how evenly frames arrive and what the game was doing in the slow
// ones. Without the flag nothing is measured and nothing is added.
//
// createFrameLog is pure, so tests can feed it made-up frames.

export const SLOW_FRAME_MS = 50;
export const WINDOW_MS = 10000;

export function createFrameLog({ slowMs = SLOW_FRAME_MS, windowMs = WINDOW_MS } = {}) {
  let frames = []; // { at, ms } inside the window
  let marks = []; // { label, at, ms } not yet given to a frame
  let previous = null;
  let slowCount = 0;
  const causes = new Map(); // label -> { count, worst }, slow frames only
  const work = new Map(); // label -> { count, worst, total }

  const add = (map, label, ms) => {
    const entry = map.get(label) ?? { count: 0, worst: 0, total: 0 };
    map.set(label, { count: entry.count + 1, worst: Math.max(entry.worst, ms), total: entry.total + ms });
  };

  return {
    // The game spent ms on something, starting at `at`.
    mark(label, at, ms) {
      marks.push({ label, at, ms });
      add(work, label, ms);
    },
    // A new frame begins at `now`: the time since the last one is how
    // long that one took. Work started after `now` belongs to the next.
    frame(now) {
      const inside = marks.filter(({ at }) => at < now);
      marks = marks.filter(({ at }) => at >= now);
      if (previous !== null) {
        const ms = now - previous;
        frames.push({ at: now, ms });
        if (ms > slowMs) {
          slowCount += 1;
          const longest = inside.reduce((best, mark) => (mark.ms > (best?.ms ?? 0) ? mark : best), null);
          add(causes, longest && longest.ms * 4 >= ms ? longest.label : 'other', ms);
        }
      }
      previous = now;
      if (frames.length && frames[0].at <= now - windowMs) {
        frames = frames.filter(({ at }) => at > now - windowMs);
      }
    },
    // The page was hidden: the gap is not a slow frame.
    skip() {
      previous = null;
      marks = [];
    },
    stats() {
      const time = frames.reduce((sum, { ms }) => sum + ms, 0);
      return {
        fps: time ? frames.length * 1000 / time : 0,
        worst: frames.reduce((most, { ms }) => Math.max(most, ms), 0),
        slow: slowCount,
        causes: Object.fromEntries(causes),
        work: Object.fromEntries(work)
      };
    }
  };
}

export function readoutText({ fps, worst, slow, causes }) {
  const lines = [
    `${Math.round(fps)} fps, worst ${Math.round(worst)} ms (10 s)`,
    `over ${SLOW_FRAME_MS} ms: ${slow}`
  ];
  const blamed = Object.entries(causes).sort(([, a], [, b]) => b.worst - a.worst).slice(0, 5);
  for (const [label, { count, worst: most }] of blamed) lines.push(`  ${label} ${count}x, max ${Math.round(most)} ms`);
  return lines.join('\n');
}

const OFF = { time: (label, work) => work(), begin: () => () => {} };

export function createPerf(enabled) {
  if (!enabled) return OFF;
  const log = createFrameLog();
  const begin = (label) => {
    const at = performance.now();
    return () => log.mark(label, at, performance.now() - at);
  };
  const time = (label, work) => {
    const end = begin(label);
    try { return work(); } finally { end(); }
  };

  // Under the buttons, below the panel, and never in the way of a tap.
  const box = document.createElement('pre');
  box.id = 'perf-readout';
  box.style.cssText = 'position:absolute;z-index:2;margin:0;padding:4px 7px;pointer-events:none;'
    + 'top:calc(max(10px,env(safe-area-inset-top)) + 86px);left:max(10px,env(safe-area-inset-left));'
    + 'background:#2a1c22;color:#f3eedd;font:12px/1.35 monospace';
  document.getElementById('app').append(box);

  let shownAt = 0;
  const tick = (now) => {
    log.frame(now);
    if (now - shownAt > 500) {
      shownAt = now;
      box.textContent = readoutText(log.stats());
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  document.addEventListener('visibilitychange', () => log.skip());
  window.__littleRomePerf = log;
  return { time, begin };
}
