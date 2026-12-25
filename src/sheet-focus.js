// Playing by keyboard (#109): one place that knows which sheets are open.
// It moves the focus into a sheet and back out, closes the topmost one on
// Escape, and makes what lies behind a modal sheet or in the closed side
// panel `inert`. The sheets themselves only show and hide.

const CONTROL = 'button, input, select, textarea, summary, a[href], [contenteditable]';

// What a key means while the map has the focus: pause, a speed, or nothing.
export function gameKey({ key, ctrlKey, metaKey, altKey, repeat, isComposing }, speeds = 6) {
  if (ctrlKey || metaKey || altKey || repeat || isComposing) return null;
  if (key === ' ') return { pause: true };
  return /^[1-9]$/.test(key) && Number(key) <= speeds ? { speed: Number(key) - 1 } : null;
}

const onScreen = (element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';

// `surfaces` is a list of { element, close, modal, soft }. Without `close`
// Escape leaves it alone, and everything under it too. `modal`: nothing
// behind it can be reached. `soft`: not a sheet but a bar over the map, which
// only takes the focus from somebody who uses the keyboard.
// `drawer` is { element, toggle, isShut }, the side panel. `homes` says in
// one selector where the focus goes when the way back is gone. `map` stays
// usable at all times. `onKey` gets what gameKey() makes of a key.
export function watchSheets({
  app, surfaces, drawer, map, homes, isBusy = () => false, onKey,
  isShown = onScreen, later = (run) => setTimeout(run), Observer = globalThis.MutationObserver
}) {
  const page = app.ownerDocument;
  const stack = []; // the open ones, the topmost last
  const openers = new Map(); // surface -> what had the focus before it
  const trail = new Map(); // surface or null -> what last had the focus in it
  let byKeyboard = false;

  const surfaceOf = (node) => surfaces.find(({ element }) => element.contains(node)) ?? null;
  // Shown for real: the opening screen hides a sheet without closing it.
  const isOpen = ({ element }) => !element.hidden && isShown(element);
  const canFocus = (node) => node.isConnected && !node.disabled && !node.closest('[inert]') && isShown(node);
  const focus = (node) => node?.focus({ preventScroll: true });
  // Never a text field: that would bring up a phone's keyboard.
  const firstButton = ({ element }) => [
    ...element.querySelectorAll('.panel-heading button'), ...element.querySelectorAll('button')
  ].find(canFocus);
  const sheetOpen = () => stack.some(({ soft }) => !soft);

  function remember(node) {
    if (!node?.closest || node === page.body) return;
    const surface = surfaceOf(node);
    trail.delete(surface); // the newest goes last
    trail.set(surface, node);
  }

  // The way back from a sheet: the button that opened it, else the sheet that
  // button stood in, else whatever opened that one, else a fixed place.
  function wayBack(surface, seen = new Set()) {
    const opener = openers.get(surface);
    if (opener && canFocus(opener)) return opener;
    seen.add(surface);
    const from = opener && surfaceOf(opener);
    if (from && !seen.has(from)) return stack.includes(from) ? firstButton(from) : wayBack(from, seen);
    const top = stack.at(-1);
    return (top && firstButton(top)) || [...app.querySelectorAll(homes)].find(canFocus);
  }

  function setInert() {
    const at = stack.findLastIndex(({ modal }) => modal);
    const above = stack.slice(Math.max(at, 0)).map(({ element }) => element);
    for (const child of app.children) {
      const behind = at >= 0 && child !== map && !above.includes(child);
      const inert = behind || (child === drawer?.element && drawer.isShut());
      if (Boolean(child.inert) !== inert) child.inert = inert;
    }
  }

  // Brings everything in line with what is open now.
  function sync() {
    const active = page.activeElement;
    const shut = stack.filter((surface) => !isOpen(surface));
    const fresh = surfaces.filter((surface) => isOpen(surface) && !stack.includes(surface));
    for (const surface of shut) stack.splice(stack.indexOf(surface), 1);
    stack.push(...fresh);
    for (const surface of fresh) {
      openers.set(surface, [...trail].filter(([from]) => from !== surface).at(-1)?.[1]);
    }
    const inDrawer = Boolean(drawer?.element.contains(active)) && !drawer.element.inert;
    setInert();

    const top = stack.at(-1);
    if (fresh.includes(top) && (byKeyboard || !top.soft) && !top.element.contains(active)) focus(firstButton(top));
    else if (inDrawer && drawer.element.inert && !fresh.length) focus(top ? firstButton(top) : drawer.toggle);
    const left = shut.filter(({ soft }) => byKeyboard || !soft).at(-1);
    if (!left) return;
    // A moment later: the button may only come back to life after the answer,
    // or the next sheet may open at once.
    later(() => {
      const now = page.activeElement;
      const lost = !now || now === page.body || shut.some((surface) => !stack.includes(surface) && surface.element.contains(now));
      if (lost) focus(wayBack(left));
    });
  }

  function onKeyDown(event) {
    byKeyboard = true;
    if (event.key === 'Escape') {
      const top = stack.at(-1);
      if (event.isComposing || (!top && !event.repeat)) return;
      // One press closes one thing, and the view behind it stays.
      event.stopPropagation();
      if (event.repeat) return;
      top.close?.();
      sync();
      return;
    }
    if (sheetOpen() || isBusy() || event.target?.closest?.(CONTROL)) return;
    const meaning = gameKey(event);
    if (!meaning) return;
    event.preventDefault();
    onKey?.(meaning);
  }

  page.addEventListener('keydown', onKeyDown, true);
  page.addEventListener('focusin', ({ target }) => remember(target), true);
  // Safari does not focus a button that is clicked.
  page.addEventListener('click', ({ target }) => remember(target?.closest?.('button')), true);
  page.addEventListener('pointerdown', ({ target }) => {
    byKeyboard = false;
    // Phaser keeps the browser from doing this: a press on the map takes the
    // focus off the last button, so that Space pauses again.
    if (map?.contains(target) && !sheetOpen() && page.activeElement !== page.body) page.activeElement?.blur?.();
  }, true);
  if (Observer) {
    const observer = new Observer(sync);
    for (const { element } of surfaces) observer.observe(element, { attributes: true, attributeFilter: ['hidden'] });
    observer.observe(app, { attributes: true, attributeFilter: ['class'] });
  }
  remember(page.activeElement);
  sync();
  return { sync, get open() { return stack.map(({ element }) => element); } };
}
