// How shall the new city begin (#58)? Plain DOM; the starts themselves are
// in src/scenarios.js.
import { SCENARIO_IDS } from './scenarios.js';
import { pictureUrl } from './picture-url.js';

export function createStartSheet({ sheet, t }) {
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
  const rows = element('div', sheet, 'starts');
  let answer = null; // resolves the question while the sheet is open
  let open = false; // may the player take all of them?

  function finish(id) {
    sheet.hidden = true;
    answer?.(id);
    answer = null;
  }
  closeButton.addEventListener('click', () => finish(null));
  sheet.addEventListener('keydown', (event) => { if (event.key === 'Escape') finish(null); });

  function render() {
    if (sheet.hidden) return;
    title.textContent = t('startTitle');
    closeButton.setAttribute('aria-label', t('close'));
    rows.replaceChildren(...SCENARIO_IDS.map((id) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.start = id;
      button.disabled = id !== 'road' && !open;
      const image = element('img', button);
      Object.assign(image, { src: pictureUrl(`assets/ui/opening-${id}.png`), alt: '', width: 160, height: 96 });
      const words = element('span', button);
      element('b', words).textContent = t(`start_${id}`);
      element('span', words).textContent = t(`startText_${id}`);
      element('small', words).textContent = t(button.disabled ? 'startLocked' : `startGoal_${id}`);
      button.addEventListener('click', () => finish(id));
      return button;
    }));
  }

  return {
    render,
    close: () => finish(null),
    // Resolves to the chosen start, or null when the player thinks better
    // of it.
    ask({ all }) {
      finish(null);
      open = all;
      sheet.hidden = false;
      render();
      rows.querySelector('button').focus();
      return new Promise((resolve) => { answer = resolve; });
    }
  };
}
