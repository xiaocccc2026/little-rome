// The card about the house or building the player tapped (#128). Plain DOM;
// what it says comes from src/details.js.
import { detailsOf, isHome } from './details.js';
import { levelOfMood } from './info-map.js';

const FULL = ['shelfFull', 'shelfSelling'];
const MOST = 4; // things to mend at once; the rest follows when these are done

export function createDetailCard({ card, city, t, fill, nameOf, onAct, onClose, canMove, onMove }) {
  const element = (tag, parent, className) => {
    const made = document.createElement(tag);
    if (tag === 'button') made.type = 'button';
    if (className) made.className = className;
    parent.append(made);
    return made;
  };
  const heading = element('div', card, 'panel-heading');
  const title = element('h2', heading);
  title.id = 'detail-title';
  const closeButton = element('button', heading);
  closeButton.textContent = '×';
  const about = element('p', card, 'detail-about');
  const facts = element('ul', card, 'detail-facts');
  const needs = element('div', card, 'detail-needs');
  const moveButton = element('button', card, 'detail-move'); // (#129)
  let thing = null;
  let drawn = '';

  const listed = (kinds) => kinds.map((kind) => nameOf(kind)).join(t('listComma'));
  function words(prefix, { key, params }) {
    const { kinds, goods, good, raw, building, score } = params;
    return fill(`${prefix}_${key}`, {
      ...params,
      ...(kinds && { kinds: listed(kinds) }), ...(building && { building: nameOf(building) }),
      ...(good && { good: t(`good_${good}`) }), ...(raw && { raw: t(`good_${raw}`) }),
      ...(goods && { goods: goods.map(([id, amount]) => `${t(`good_${id}`)} ${amount}`).join(' · ') }),
      ...(score !== undefined && { feeling: t(`feeling_${levelOfMood(score)}`) })
    });
  }

  function render() {
    if (card.hidden) return;
    const { about: kind, lines, lacks } = detailsOf(city, thing);
    // Redrawn only when it says something else, so a press is never lost.
    const movable = canMove(thing);
    const now = JSON.stringify([movable, document.documentElement.lang, kind, lines, lacks, thing.level]);
    if (now === drawn) return;
    drawn = now;
    const held = document.activeElement?.closest?.('.detail-needs') ? [...needs.querySelectorAll('button')].indexOf(document.activeElement) : -1;
    title.textContent = isHome(thing) ? `${t('house')} · ${t('level')} ${thing.level + 1}/8` : nameOf(thing.kind);
    closeButton.setAttribute('aria-label', t('close'));
    const sentence = kind && t(`about_${kind}`);
    const own = kind && t(`aboutMore_${kind}`);
    about.hidden = !(sentence ?? own);
    about.textContent = sentence ?? own ?? '';
    facts.replaceChildren(...lines.map((item) => {
      const row = document.createElement('li');
      row.textContent = words('detail', item);
      return row;
    }));
    moveButton.hidden = !movable;
    moveButton.textContent = t('move');
    needs.replaceChildren();
    // A full shelf is worth knowing, but nothing is missing.
    if (lacks.length) element('h3', needs).textContent = t(lacks.every(({ key }) => FULL.includes(key)) ? 'detailNotice' : 'detailNeeds');
    for (const item of lacks.slice(0, MOST)) {
      const row = element('div', needs, 'detail-need');
      element('p', row).textContent = words('lack', item);
      if (!item.act) continue;
      const button = element('button', row);
      button.textContent = item.act.trade ? t('trade') : t(item.act.order);
      button.addEventListener('click', () => onAct(item.act));
    }
    if (lacks.length > MOST) element('p', needs).textContent = fill('detailMore', { count: lacks.length - MOST });
    if (held >= 0) needs.querySelectorAll('button')[held]?.focus();
  }
  function close() {
    thing = null;
    drawn = '';
    card.hidden = true;
  }
  closeButton.addEventListener('click', () => onClose());
  moveButton.addEventListener('click', () => onMove(thing));
  return {
    render, close,
    get thing() { return thing; },
    show(next) {
      thing = next;
      drawn = '';
      card.hidden = false;
      card.scrollTop = 0;
      render();
    }
  };
}
