// The bar under the info button (#128): five questions, what the colours
// mean and how many homes have each. Plain DOM; the rules are in
// src/info-map.js.
import { LEVELS, MAP_VIEWS, infoMap, stepForView } from './info-map.js';

export const SIGNS = { good: '✓', fair: '–', poor: '✕' };

// `onChange(map)` draws the city: what infoMap says, or null for the usual look.
export function createInfoView({ button, bar, city, t, fill, nameOf, onChange, onBuild, onOpen }) {
  const element = (tag, parent, className) => {
    const made = document.createElement(tag);
    if (tag === 'button') made.type = 'button';
    if (className) made.className = className;
    parent.append(made);
    return made;
  };
  let view = null;
  let last = 'water';
  const tabs = element('div', bar, 'info-tabs');
  tabs.setAttribute('role', 'group');
  const choices = MAP_VIEWS.map((id) => {
    const tab = element('button', tabs);
    tab.dataset.view = id;
    tab.addEventListener('click', () => show(id));
    return tab;
  });
  const legend = element('div', bar, 'info-legend');
  const entries = LEVELS.map((level) => {
    const entry = element('span', legend);
    const sign = element('i', entry);
    sign.dataset.level = level;
    sign.textContent = SIGNS[level];
    sign.setAttribute('aria-hidden', 'true');
    return element('span', entry);
  });
  const foot = element('div', bar, 'info-foot');
  const words = element('p', foot);
  const build = element('button', foot);
  let step = null;
  let asked = ''; // the city `step` was worked out for
  build.addEventListener('click', () => step && onBuild(step));

  // What to build is worked out again only when something was built since.
  function render() {
    button.setAttribute('aria-label', t('infoMap'));
    button.title = t('infoMap');
    button.setAttribute('aria-pressed', String(view !== null));
    button.setAttribute('aria-expanded', String(view !== null));
    bar.hidden = view === null;
    if (view === null) return;
    tabs.setAttribute('aria-label', t('infoMap'));
    choices.forEach((tab) => {
      tab.textContent = t(`info_${tab.dataset.view}`);
      tab.setAttribute('aria-pressed', String(tab.dataset.view === view));
    });
    const map = infoMap(city, view);
    entries.forEach((entry, index) => {
      entry.textContent = `${t(`info_${view}_${LEVELS[index]}`)} ${map.counts[LEVELS[index]]}`;
    });
    words.textContent = view === 'mood' ? fill('infoText_mood', { score: map.mood }) : t(`infoText_${view}`);
    const now = [view, city.buildings.length, city.projects.length, city.residences.length, city.roads.length].join();
    if (now !== asked) step = map.counts.poor + map.counts.fair ? stepForView(city, view) : null;
    asked = now;
    build.hidden = !step;
    if (step) build.textContent = fill('infoBuild', { building: nameOf(step.order) });
    onChange(map);
  }
  function show(id) {
    if (view === null) onOpen();
    view = id;
    last = id;
    render();
  }
  function close() {
    if (view === null) return;
    view = null;
    asked = '';
    render();
    onChange(null);
  }
  button.addEventListener('click', () => (view === null ? show(last) : close()));
  bar.addEventListener('keydown', (event) => { if (event.key === 'Escape') { close(); button.focus(); } });
  return { render, close, get isOpen() { return view !== null; } };
}
