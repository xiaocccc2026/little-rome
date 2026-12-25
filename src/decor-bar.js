// Putting decorations down one after another (#111): pick one in the panel
// and every tap on the map places it, or takes back the one that was tapped,
// until the player is done. The rules are src/decor.js.
import { DECOR_COSTS, DECOR_LIMIT, decorOn, placeDecor, takeBackDecor } from './decor.js';

const BUTTONS = ['flowers', 'cypress', 'bench-x', 'paving'];
const isBench = (kind) => kind?.startsWith('bench');
const labelOf = (kind) => (isBench(kind) ? 'decor_bench' : `decor_${kind}`);

// `onStart()` closes whatever else is open; `onChange(x, y, back)` and
// `onRefuse(x, y, reason, values)` tell the map and the message line.
export function createDecorBar({ bar, grid, city, t, fill, onStart, onChange, onRefuse }) {
  let kind = null; // what every tap puts down; null when the bar is closed
  const text = document.createElement('span');
  text.id = 'decor-text';
  const button = (parent, onClick) => {
    const made = document.createElement('button');
    made.type = 'button';
    made.addEventListener('click', onClick);
    parent.append(made);
    return made;
  };
  bar.append(text);
  const turn = button(bar, () => { kind = kind === 'bench-x' ? 'bench-y' : 'bench-x'; render(); });
  const done = button(bar, () => stop());
  done.id = 'decor-done';
  const choices = BUTTONS.map((which) => [which, button(grid, () => start(which))]);

  function render() {
    for (const [which, choice] of choices) {
      const price = document.createElement('small');
      price.textContent = fill('cost', { cost: DECOR_COSTS[which] });
      choice.replaceChildren(t(labelOf(which)), price);
      choice.setAttribute('aria-pressed', String(labelOf(which) === labelOf(kind ?? '')));
    }
    bar.hidden = !kind;
    if (!kind) return;
    text.textContent = fill('decorBar', {
      name: `${t(labelOf(kind))}${isBench(kind) ? (kind === 'bench-x' ? ' ↘' : ' ↙') : ''}`,
      count: city.decor.length, limit: DECOR_LIMIT, money: city.denarii.toLocaleString(document.documentElement.lang)
    });
    turn.hidden = !isBench(kind);
    turn.textContent = t('decorTurn');
    done.textContent = t('decorDone');
  }
  function start(which) {
    onStart(); // closes this bar too
    kind = which;
    render();
  }
  function stop() {
    if (!kind) return;
    kind = null;
    render();
  }
  function takeBack(x, y) {
    if (!takeBackDecor(city, x, y).items.length) return false;
    onChange(x, y, true);
    render();
    return true;
  }
  document.addEventListener('keydown', ({ key }) => { if (key === 'Escape') stop(); });

  return {
    render, stop, takeBack,
    get isOpen() { return Boolean(kind); },
    // `item` is the one the finger is on, `covered` says a building stands
    // in front of this tile. False when the bar is closed.
    tap({ x, y }, { item = null, covered = false } = {}) {
      if (!kind) return false;
      const there = item ?? (covered ? null : decorOn(city, x, y));
      if (there) return takeBack(there.x, there.y);
      const { reason } = covered ? { reason: 'taken' } : placeDecor(city, kind, x, y);
      if (reason) onRefuse(x, y, reason, { limit: DECOR_LIMIT, cost: DECOR_COSTS[kind] });
      else onChange(x, y, false);
      render();
      return true;
    }
  };
}
