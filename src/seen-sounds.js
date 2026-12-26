// Sounds you can see (#155): which effects get a picture, how urgent
// they are, and where on the edge of the screen the picture stands.
export const SEEN = Object.freeze({
  fire: { icon: '🔥', priority: 0, assertive: true },
  raid: { icon: '⚔️', priority: 0, assertive: true },
  built: { icon: '🏠', priority: 2 },
  houseUp: { icon: '⬆️', priority: 2 },
  shipIn: { icon: '⛵', priority: 1 },
  shipOut: { icon: '⛵', priority: 1 },
  noMoney: { icon: '🪙', priority: 1 },
  // Heard only: the player just did these, or a card already says it.
  confirm: null, work: null, demolish: null, goal: null,
  festival: null, repaired: null
});
export const SEEN_MODES = ['auto', 'on', 'off'];
export const shouldShowSeen = (mode, effectsOn) =>
  mode === 'on' || (mode === 'auto' && !effectsOn);
// At most three, fire and bandits first, then the newest.
export const chooseSeen = (items) => [...items]
  .sort((a, b) => SEEN[a.name].priority - SEEN[b.name].priority || b.at - a.at)
  .slice(0, 3);
// Where the button stands: over the place when it is on screen, else on
// the safe edge nearest its direction from the middle. `safe` keeps it
// clear of the bars: {left, top, right, bottom} in screen pixels.
export function seenPosition(point, safe) {
  const { left, top, right, bottom } = safe;
  if (!point) return { x: right, y: bottom, inside: false };
  const inside = point.x >= left && point.x <= right && point.y >= top && point.y <= bottom;
  if (inside) return { x: point.x, y: Math.max(top, point.y - 56), inside: true };
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  const dx = point.x - cx;
  const dy = point.y - cy;
  const scale = Math.min(
    dx > 0 ? (right - cx) / dx : dx < 0 ? (left - cx) / dx : Infinity,
    dy > 0 ? (bottom - cy) / dy : dy < 0 ? (top - cy) / dy : Infinity
  );
  return { x: cx + dx * scale, y: cy + dy * scale, inside: false };
}
