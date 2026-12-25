// The kinds built last, one press away (#157). The newest comes first; a
// thing the city can have only once is left out, since there is no second.
// A pinned kind keeps its place however much else gets built.
// `specs` is ORDER_SPECS of src/orders.js.
export const RECENT_LIMIT = 4;

export function canRepeat(kind, specs) {
  const spec = Object.hasOwn(specs, kind) ? specs[kind] : null;
  return Boolean(spec) && !spec.once && !spec.gift && !spec.single;
}

const known = (kinds, specs) => [...new Set(kinds ?? [])].filter((kind) => canRepeat(kind, specs));

// A new list with `kind` in front.
export function noteBuilt(recent, kind, specs) {
  if (!canRepeat(kind, specs)) return recent;
  return [kind, ...recent.filter((other) => other !== kind)].slice(0, RECENT_LIMIT);
}

// Pin `kind`, or unpin it when it already is. A full row takes no more.
export function togglePin(pinned, kind, specs) {
  const kept = known(pinned, specs).slice(0, RECENT_LIMIT);
  if (kept.includes(kind)) return kept.filter((other) => other !== kind);
  if (!canRepeat(kind, specs) || kept.length >= RECENT_LIMIT) return kept;
  return [...kept, kind];
}

// True when the row can only hold the goal's kind: nothing built yet.
export function recentIsGoal(recent, specs, pinned = []) {
  return !known([...pinned, ...recent], specs).length;
}

// What the row shows: the pinned kinds first, then the ones built last,
// without what this version does not know; or, before anything was built,
// the one the goal asks for.
export function recentRow(recent, goalKind, specs, pinned = []) {
  const row = known([...pinned, ...recent], specs).slice(0, RECENT_LIMIT);
  if (row.length) return row;
  return canRepeat(goalKind, specs) ? [goalKind] : [];
}
