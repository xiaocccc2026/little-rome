// The card about the house or building the player tapped (#128). Plain DOM;
// what it says comes from src/details.js.
import { detailsOf, isHome } from './details.js';
import { levelOfMood } from './info-map.js';
import { GOD_IDS, TEMPLES, askBlessing, blessedBy, blessingDays, offeringFor, whyNoBlessing } from './blessings.js';

const FULL = ['shelfFull', 'shelfSelling'];
const MOST = 4; // things to mend at once; the rest follows when these are done

export function createDetailCard({ card, city, t, fill, nameOf, onAct, onClose, canMove, onMove, onBless }) {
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
  // Asking a god for a blessing (#151): one button, then the four gods.
  const blessing = element('div', card, 'detail-blessing');
  const blessingText = element('p', blessing);
  const askButton = element('button', blessing);
  const gods = element('div', blessing, 'detail-gods');
  const godButtons = GOD_IDS.map((god) => {
    const button = element('button', gods);
    const [name, gain] = [element('b', button), element('small', button)];
    button.addEventListener('click', () => {
      const asked = askBlessing(city, god);
      choosing = false;
      renderBlessing();
      if (asked) onBless(asked);
    });
    return { god, button, name, gain };
  });
  let choosing = false;
  askButton.addEventListener('click', () => {
    choosing = !choosing;
    renderBlessing();
    if (choosing) godButtons[0].button.focus();
  });
  function renderBlessing() {
    blessing.hidden = !TEMPLES.includes(thing.kind) || thing.complete === false || Boolean(thing.fire);
    if (blessing.hidden) return;
    const [god, why] = [blessedBy(city), whyNoBlessing(city)];
    if (why) choosing = false;
    const say = (element, text) => { if (element.textContent !== text) element.textContent = text; };
    const cost = offeringFor(city);
    say(blessingText, god ? fill('blessingNow', { god: t(`god_${god}`), days: city.blessing.until - city.gameDay })
      : why ? fill(`blessingNot_${why}`, { cost }) : fill('blessingAbout', { cost, days: blessingDays(city) }));
    askButton.hidden = why === 'year';
    askButton.disabled = Boolean(why);
    say(askButton, t('blessingAsk'));
    askButton.setAttribute('aria-expanded', String(choosing));
    gods.hidden = !choosing;
    for (const row of godButtons) {
      say(row.name, t(`god_${row.god}`));
      say(row.gain, t(`godGain_${row.god}`));
    }
  }
  let thing = null;
  let drawn = '';

  const listed = (kinds) => kinds.map((kind) => nameOf(kind)).join(t('listComma'));
  function words(prefix, { key, params }) {
    const { kinds, goods, good, raw, building, score, lacks: villaLacks, name } = params;
    return fill(`${prefix}_${key}`, {
      ...params,
      ...(kinds && { kinds: listed(kinds) }), ...(building && { building: nameOf(building) }),
      ...(good && { good: t(`good_${good}`) }), ...(raw && { raw: t(`good_${raw}`) }),
      ...(goods && { goods: goods.map(([id, amount]) => `${t(`good_${id}`)} ${amount}`).join(' · ') }),
      ...(score !== undefined && { feeling: t(`feeling_${levelOfMood(score)}`) }),
      ...(villaLacks && { lacks: villaLacks.map((lack) => t(`villaLack_${lack}`)).join(t('listComma')) }),
      ...(name && typeof name === 'object' && { name: name[document.documentElement.lang] ?? name.en })
    });
  }

  function render() {
    if (card.hidden) return;
    renderBlessing();
    const { about: kind, lines, lacks } = detailsOf(city, thing);
    // Redrawn only when it says something else, so a press is never lost.
    const movable = canMove(thing);
    const now = JSON.stringify([movable, document.documentElement.lang, kind, lines, lacks, thing.level]);
    if (now === drawn) return;
    drawn = now;
    const held = document.activeElement?.closest?.('.detail-needs') ? [...needs.querySelectorAll('button')].indexOf(document.activeElement) : -1;
    title.textContent = isHome(thing) ? (thing.villa ? t(thing.villa.until !== undefined ? 'villaBuildingTitle' : 'villa') : `${t('house')} · ${t('level')} ${thing.level + 1}/8`) : nameOf(thing.kind);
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
      choosing = false;
      drawn = '';
      card.hidden = false;
      card.scrollTop = 0;
      render();
    }
  };
}
