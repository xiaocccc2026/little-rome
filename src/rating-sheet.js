// The city rating on the screen (#72): four bars, each opens to say what
// it is made of and what to build. Plain DOM; the rules are in
// src/city-rating.js.
import { RATINGS, ratingsOf, stepFor } from './city-rating.js';
import { pictureUrl } from './picture-url.js';

export function createRatingSheet({ sheet, city, t, fill, nameOf, onOpen, onBuild }) {
  const element = (tag, parent, className) => {
    const made = document.createElement(tag);
    if (tag === 'button') made.type = 'button';
    if (className) made.className = className;
    parent.append(made);
    return made;
  };
  const heading = element('div', sheet, 'panel-heading');
  const title = element('h2', heading);
  title.id = 'rating-title';
  const closeButton = element('button', heading);
  closeButton.textContent = '×';
  let shown = null; // the rating that stands open
  const rows = RATINGS.map((id) => {
    const box = element('section', sheet, 'rating');
    box.dataset.rating = id;
    const head = element('button', box, 'rating-head');
    Object.assign(element('img', head), { src: pictureUrl(`assets/ui/icon-${id}.png`), alt: '', width: 22, height: 22 });
    const name = element('b', head);
    const bar = element('span', element('span', head, 'rating-bar'));
    const score = element('span', head, 'rating-score');
    const more = element('div', box, 'rating-more');
    more.id = `rating-${id}`;
    head.setAttribute('aria-controls', more.id);
    const parts = element('ul', more);
    const hint = element('p', more);
    const build = element('button', more);
    let step = null;
    head.addEventListener('click', () => {
      shown = shown === id ? null : id;
      render();
    });
    build.addEventListener('click', () => step && onBuild(step));
    return { id, head, name, bar, score, more, parts, hint, build, setStep: (value) => { step = value; } };
  });
  const note = element('p', sheet, 'rating-note');

  function render() {
    if (sheet.hidden) return;
    title.textContent = t('ratings');
    closeButton.setAttribute('aria-label', t('close'));
    note.textContent = t('ratingNote');
    const ratings = ratingsOf(city);
    rows.forEach((row, index) => {
      const { id, score, parts } = ratings[index];
      const open = shown === id;
      row.name.textContent = t(`rating_${id}`);
      row.score.textContent = String(score);
      row.bar.style.width = `${score}%`;
      row.bar.dataset.level = score >= 60 ? 'good' : score >= 30 ? 'fair' : 'poor';
      row.head.setAttribute('aria-expanded', String(open));
      row.more.hidden = !open;
      if (!open) return;
      row.parts.replaceChildren(...parts.map((part) => {
        const line = document.createElement('li');
        element('span', line).textContent = fill(`ratingPart_${part.key}`, part);
        element('span', line).textContent = part.most ? `${part.points}/${part.most}` : String(part.points);
        return line;
      }));
      const step = stepFor(city, id);
      row.setStep(step);
      row.hint.textContent = t(`ratingHint_${id}`);
      row.build.hidden = !step;
      if (step) row.build.textContent = fill('ratingBuild', { building: nameOf(step.order) });
    });
  }
  function close() {
    sheet.hidden = true;
  }
  closeButton.addEventListener('click', close);
  sheet.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
  return {
    render, close,
    // Opens on the weakest one: that is what the player can do something about.
    open() {
      onOpen();
      shown = ratingsOf(city).sort((a, b) => a.score - b.score)[0].id;
      sheet.hidden = false;
      render();
      closeButton.focus();
    }
  };
}
