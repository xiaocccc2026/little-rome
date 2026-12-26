// The pictures for sounds (#155): DOM buttons over the map, gone in
// three seconds. `project([x, y])` gives screen pixels or null;
// `safe()` gives the rectangle clear of the bars.
import { SEEN, chooseSeen, seenPosition } from './seen-sounds.js';

export function createSeenSounds({ box, live, alert, t, calm, project, safe, onGo }) {
  let items = []; // {name, tile, at, button, timer}
  let next = 0;
  const place = (item) => {
    const point = item.tile ? project(item.tile) : null;
    const { x, y } = seenPosition(point, safe());
    item.button.style.left = `${x}px`;
    item.button.style.top = `${y}px`;
  };
  const remove = (item) => {
    clearTimeout(item.timer);
    item.button.remove();
    items = items.filter((other) => other !== item);
  };
  const render = () => {
    const kept = chooseSeen(items);
    items.filter((item) => !kept.includes(item)).forEach(remove);
    kept.forEach(place);
  };
  return {
    show(name, tile = null) {
      if (!SEEN[name]) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'seen-sound';
      button.textContent = SEEN[name].icon;
      button.setAttribute('aria-label', t(`seen_${name}`));
      const item = { name, tile, at: next++, button, timer: null };
      button.addEventListener('click', () => { if (tile) onGo(tile); remove(item); });
      box.append(button);
      items.push(item);
      (SEEN[name].assertive ? alert : live).textContent = t(`seen_${name}`);
      if (!calm) requestAnimationFrame(() => button.classList.add('shown'));
      else button.classList.add('shown');
      item.timer = setTimeout(() => {
        if (calm) remove(item);
        else { button.classList.remove('shown'); item.timer = setTimeout(() => remove(item), 300); }
      }, 3000);
      render();
    },
    refresh: render,
    clear: () => [...items].forEach(remove)
  };
}
