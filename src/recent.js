// The kinds built last, one press away (#157). The newest comes first; a
// thing the city can have only once is left out, since there is no second.
// `specs` is ORDER_SPECS of src/orders.js.
export const RECENT_LIMIT = 4;

export function canRepeat(kind, specs) {
  const spec = Object.hasOwn(specs, kind) ? specs[kind] : null;
  return Boolean(spec) && !spec.once && !spec.gift && !spec.single;
}

// A new list with `kind` in front.
export function noteBuilt(recent, kind, specs) {
  if (!canRepeat(kind, specs)) return recent;
  return [kind, ...recent.filter((other) => other !== kind)].slice(0, RECENT_LIMIT);
}

// True when the row can only hold the goal's kind: nothing built yet.
export function recentIsGoal(recent, specs) {
  return ![...new Set(recent)].some((kind) => canRepeat(kind, specs));
}

// What the row shows: the kept list without what this version does not know,
// or, before anything was built, the one the goal asks for.
export function recentRow(recent, goalKind, specs) {
  const known = [...new Set(recent)].filter((kind) => canRepeat(kind, specs)).slice(0, RECENT_LIMIT);
  if (known.length) return known;
  return canRepeat(goalKind, specs) ? [goalKind] : [];
}
