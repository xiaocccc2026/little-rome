// How shall the new city begin (#58)? The start, how hard it is and what the
// last mayor left (#126). Plain DOM; the starts themselves are in
// src/scenarios.js, the rest in src/difficulty.js.
import { GIFT_IDS } from './difficulty.js';
import { DIFFICULTY_IDS, SCENARIOS, SCENARIO_IDS } from './scenarios.js';
import { pictureUrl } from './picture-url.js';

export function createStartSheet({ sheet, t, fill }) {
  const element = (tag, parent, className) => {
    const made = document.createElement(tag);
    if (tag === 'button') made.type = 'button';
    if (className) made.className = className;
    parent.append(made);
    return made;
  };
  const heading = element('div', sheet, 'panel-heading');
  const title = element('h2', heading);
  title.id = 'start-title';
  const closeButton = element('button', heading);
  closeButton.textContent = '×';
  let answer = null; // resolves the question while the sheet is open
  let open = false; // may the player take all of them?
  let legacy = false; // is there a gift to choose?
  let difficulty = 'usual';
  let gift = null;

  // A row of buttons, one of them down, and a line about it.
  function choice(ids, chosen, choose) {
    const box = element('div', sheet, 'start-choice');
    const name = element('b', box);
    const group = element('div', box);
    group.setAttribute('role', 'group');
    const buttons = ids.map((id) => {
      const button = element('button', group);
      button.dataset.choice = id;
      button.addEventListener('click', () => {
        choose(id);
        render();
      });
      return button;
    });
    const words = element('small', box);
    return (key) => {
      name.textContent = t(`${key}Title`);
      group.setAttribute('aria-label', name.textContent);
      buttons.forEach((button) => {
        button.textContent = t(`${key}_${button.dataset.choice}`);
        button.setAttribute('aria-pressed', String(button.dataset.choice === chosen()));
      });
      words.textContent = t(`${key}Text_${chosen()}`);
      return box;
    };
  }
  const showGift = choice(GIFT_IDS, () => gift, (id) => { gift = id; });
  const showDifficulty = choice(DIFFICULTY_IDS, () => difficulty, (id) => { difficulty = id; });
  const rows = element('div', sheet, 'starts');

  function finish(start) {
    sheet.hidden = true;
    answer?.(start);
    answer = null;
  }
  closeButton.addEventListener('click', () => finish(null));
  sheet.addEventListener('keydown', (event) => { if (event.key === 'Escape') finish(null); });

  function render() {
    if (sheet.hidden) return;
    title.textContent = t('startTitle');
    closeButton.setAttribute('aria-label', t('close'));
    showGift('gift').hidden = !legacy;
    showDifficulty('difficulty');
    rows.replaceChildren(...SCENARIO_IDS.map((id) => {
      const { challenge, by } = SCENARIOS[id];
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.start = id;
      button.disabled = id !== 'road' && !challenge && !open;
      const image = element('img', button);
      Object.assign(image, { src: pictureUrl(`assets/ui/opening-${id}.png`), alt: '', width: 160, height: 96 });
      const words = element('span', button);
      element('b', words).textContent = challenge ? fill('startChallenge', { name: t(`start_${id}`) }) : t(`start_${id}`);
      element('span', words).textContent = t(`startText_${id}`);
      element('small', words).textContent = button.disabled ? t('startLocked') : fill(`startGoal_${id}`, { days: by });
      button.addEventListener('click', () => finish({ scenario: id, difficulty, gift: legacy ? gift : null }));
      return button;
    }));
  }

  return {
    render,
    close: () => finish(null),
    // Resolves to { scenario, difficulty, gift }, or null when the player
    // thinks better of it.
    ask({ all, gifts = false }) {
      finish(null);
      [open, legacy, difficulty, gift] = [all, gifts, 'usual', GIFT_IDS[0]];
      sheet.hidden = false;
      render();
      sheet.scrollTop = 0;
      rows.querySelector('button').focus({ preventScroll: true });
      return new Promise((resolve) => { answer = resolve; });
    }
  };
}
