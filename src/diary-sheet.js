// The diary of one of the people (#160): a button under the one the camera
// follows, and a page with what happened to them, the newest first. Plain DOM;
// the rules are in src/diary.js.
import { diaryOf } from './diary.js';
import { citizens } from './townspeople.js';

const element = (tag, parent, words) => {
  const made = document.createElement(tag);
  if (tag === 'button') made.type = 'button';
  if (words !== undefined) made.textContent = words;
  parent.append(made);
  return made;
};

export function createDiarySheet({ sheet, button, city, t, fill, locale, dateText, onOpen }) {
  let writer = null; // whose button it is
  let open = null; // whose diary is open

  function render() {
    button.textContent = t('diary');
    if (open === null) return;
    const scroll = sheet.scrollTop;
    sheet.replaceChildren();
    const heading = element('div', sheet);
    heading.className = 'panel-heading';
    element('h2', heading, fill('diaryOf', { name: citizens()[open].name[locale()] })).id = 'diary-title';
    const shut = element('button', heading, '×');
    shut.setAttribute('aria-label', t('close'));
    shut.addEventListener('click', close);
    const lines = diaryOf(city, open, { t, fill, locale: locale() });
    if (!lines.length) element('p', sheet, t('diaryEmpty'));
    const list = element('ol', sheet);
    for (const { day, text } of lines) {
      const line = element('li', list);
      element('b', line, dateText(Math.floor((day - 1) / 30)));
      element('span', line, text);
    }
    sheet.scrollTop = scroll;
  }
  function close() {
    open = null;
    sheet.hidden = true;
    sheet.replaceChildren();
  }
  button.addEventListener('click', () => {
    const index = writer;
    if (index === null) return;
    onOpen();
    open = index;
    sheet.hidden = false;
    render();
    sheet.scrollTop = 0;
    sheet.querySelector('button').focus();
  });
  return {
    render,
    close,
    // `index` of the person, or null for nobody.
    offer(index) {
      writer = index;
      button.hidden = index === null;
      button.textContent = t('diary');
    },
    // Under their feet, in pixels of the map.
    place(x, y) {
      if (writer !== null) button.style.transform = `translate(calc(${Math.round(x)}px - 50%), ${Math.round(y)}px)`;
    }
  };
}
