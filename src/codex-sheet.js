// The codex (#75): buildings, people and badges on three pages. Plain DOM,
// made when it is opened and gone when it is closed; the rules are in
// src/codex.js.
import { BADGES, BADGE_IDS, codexBuildings } from './codex.js';
import { pictureUrl } from './picture-url.js';

const PAGES = ['buildings', 'people', 'badges'];
const element = (tag, parent, className = '') => {
  const made = document.createElement(tag);
  if (className) made.className = className;
  if (tag === 'button') made.type = 'button';
  parent.append(made);
  return made;
};
const picture = (parent, src, className = '') => Object.assign(element('img', parent, className), { src, alt: '' });

export function createCodexSheet({ sheet, buttons, city, t, fill, people, badges, isNew, onSeen, dateText, onOpen }) {
  let page = 'buildings';

  const DRAW = {
    buildings(list) {
      for (const { kind, count, stands, picture: src } of codexBuildings(city)) {
        const card = element('figure', list, count || stands ? '' : 'unknown');
        picture(element('div', card, 'codex-picture'), pictureUrl(src));
        const words = element('figcaption', card);
        element('b', words).textContent = t(`label_${kind}`);
        element('span', words).textContent = t(`about_${kind}`);
        element('small', words).textContent = count ? fill('codexBuilt', { count }) : t(stands ? 'codexStands' : 'codexNever');
      }
    },
    people(list) {
      for (const { picture: src, name, words: says } of people()) {
        const card = element('figure', list);
        picture(element('div', card, 'codex-picture'), src);
        const words = element('figcaption', card);
        element('b', words).textContent = name;
        element('span', words).textContent = says;
      }
    },
    badges(list) {
      const won = badges();
      for (const id of BADGE_IDS) {
        const card = element('figure', list, won[id] === undefined ? 'locked' : '');
        const box = element('div', card, 'codex-badge');
        picture(box, pictureUrl(`assets/ui/badge-${won[id] === undefined ? 'locked' : 'won'}.png`));
        picture(box, pictureUrl(`assets/ui/emblem-${BADGES[id].emblem}.png`), 'emblem');
        const words = element('figcaption', card);
        element('b', words).textContent = t(`badge_${id}`);
        element('span', words).textContent = t(`badgeHow_${id}`);
        if (won[id] !== undefined) element('small', words).textContent = fill('badgeWonOn', { date: dateText(won[id]) });
      }
    }
  };

  function render() {
    buttons.forEach((button) => button.classList.toggle('unread', isNew()));
    if (sheet.hidden) return;
    const [scroll, inside] = [sheet.scrollTop, document.activeElement?.dataset.page];
    sheet.replaceChildren();
    const heading = element('div', sheet, 'panel-heading');
    const title = element('h2', heading);
    title.id = 'codex-title';
    title.textContent = t('codex');
    const shut = element('button', heading);
    shut.textContent = '×';
    shut.setAttribute('aria-label', t('close'));
    shut.addEventListener('click', close);
    const tabs = element('div', sheet, 'codex-tabs');
    for (const name of PAGES) {
      const tab = element('button', tabs);
      tab.dataset.page = name;
      tab.textContent = t(`codex_${name}`);
      tab.setAttribute('aria-pressed', String(name === page));
      tab.addEventListener('click', () => {
        page = name;
        if (page === 'badges') onSeen();
        sheet.scrollTop = 0;
        render();
      });
    }
    if (page === 'people') element('p', sheet).textContent = t('codexPeopleNote');
    if (page === 'badges') element('p', sheet).textContent = fill('badgeCount', { count: Object.keys(badges()).filter((id) => BADGES[id]).length, all: BADGE_IDS.length });
    DRAW[page](element('div', sheet, `codex-list codex-${page}`));
    sheet.scrollTop = scroll;
    if (inside) tabs.querySelector(`[data-page="${inside}"]`).focus();
  }
  function close() {
    sheet.hidden = true;
    sheet.replaceChildren();
  }
  sheet.addEventListener('keydown', ({ key }) => { if (key === 'Escape') close(); });
  return {
    render,
    close,
    // Straight to the badges when there is a new one.
    open() {
      onOpen();
      if (isNew()) {
        page = 'badges';
        onSeen();
      }
      sheet.hidden = false;
      render();
      sheet.scrollTop = 0;
      sheet.querySelector('.panel-heading button').focus();
    }
  };
}
