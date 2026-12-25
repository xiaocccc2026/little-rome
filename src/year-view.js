// The year report on the screen (#129): one page a year, three curves and
// what happened. Plain DOM; the rules are in src/yearbook.js.
import { FESTIVAL_NAMES } from './event-card.js';
import { dateOf } from './season.js';
import { headlineOf, yearsOf } from './yearbook.js';

const SVG = 'http://www.w3.org/2000/svg';
// The drawing, in its own units; the numbers beside it are ordinary text, so
// they never shrink with it.
const [WIDTH, HEIGHT, EDGE] = [240, 52, 6];
// The least a chart shows from bottom to top: two people more is no mountain.
const CHARTS = [['population', 'yearPopulation', 20], ['money', 'yearMoney', 100], ['happiness', 'yearHappiness', 20]];
const text = (value) => value.toLocaleString('en-US');

const element = (tag, parent, className = '') => {
  const made = document.createElement(tag);
  if (className) made.className = className;
  if (tag === 'button') made.type = 'button';
  parent.append(made);
  return made;
};
const draw = (tag, parent, attributes) => {
  const made = document.createElementNS(SVG, tag);
  Object.entries(attributes).forEach(([name, value]) => made.setAttribute(name, value));
  parent.append(made);
  return made;
};

// Where the points of one curve go. A year that began in the middle starts there.
export function curveOf({ start, months }, key, least) {
  const values = [start, ...months].map((point) => point[key]);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const span = Math.max(least, high - low);
  const bottom = (low + high - span) / 2;
  const began = dateOf(start.day).yearDay / 30;
  const points = values.map((value, index) => [
    Math.round(EDGE + (index ? Math.min(12, Math.floor(began) + index) : began) / 12 * (WIDTH - EDGE * 2)),
    Math.round(HEIGHT - EDGE - (value - bottom) / span * (HEIGHT - EDGE * 2))
  ]);
  return { values, low, high, points };
}

export function createYearView({ sheet, button, toggle, city, t, fill, yearText, onOpen }) {
  let shown = null; // the year on the page; null picks one
  const heading = element('div', sheet, 'panel-heading');
  const title = element('h2', heading);
  title.id = 'year-title';
  const closeButton = element('button', heading);
  closeButton.textContent = '×';
  const paging = element('div', sheet, 'sheet-paging');
  const older = element('button', paging);
  const name = element('span', paging);
  const newer = element('button', paging);
  [older.textContent, newer.textContent] = ['‹', '›'];
  const page = element('div', sheet, 'year-page');

  const nameOf = (kind) => t(`label_${kind}`) ?? t(kind);
  const wordsOf = (prefix, { key, params }) => fill(`${prefix}_${key}`, {
    ...Object.fromEntries(Object.entries(params).map(([hole, value]) => [hole, typeof value === 'number' ? text(value) : value])),
    ...(params.kinds ? { what: params.kinds.map(nameOf).join(t('listComma')) } : {}),
    ...(params.title ? { title: t(`title_${params.title}`) } : {}),
    ...(params.festival ? { festival: t(FESTIVAL_NAMES[params.festival]) } : {})
  });

  function chart(year, key, label, least) {
    const { values, low, high, points } = curveOf(year, key, least);
    const [from, to] = [values[0], values.at(-1)];
    const box = element('figure', page, 'year-chart');
    box.dataset.measure = key;
    const words = element('figcaption', box);
    element('b', words).textContent = t(label);
    // An arrow and a number: the colour of the curve says nothing alone.
    if (year.months.length) element('span', words).textContent = to === from ? t('yearSame') : `${to > from ? '▲' : '▼'} ${text(Math.abs(to - from))}`;
    const side = (value, [, y]) => {
      const place = element('span', box, 'year-value');
      const number = element('span', place);
      number.textContent = text(value);
      number.style.top = `${y / HEIGHT * 100}%`;
    };
    side(from, points[0]);
    const picture = draw('svg', box, {
      viewBox: `0 0 ${WIDTH} ${HEIGHT}`, role: 'img', 'shape-rendering': 'crispEdges',
      'aria-label': fill('yearChart', { name: t(label), from: text(from), to: text(to), low: text(low), high: text(high) })
    });
    // One tick for each month, a line for each season.
    for (let month = 0; month <= 12; month += 1) {
      const x = EDGE + month / 12 * (WIDTH - EDGE * 2);
      draw('path', picture, { class: 'year-tick', d: `M${x} ${HEIGHT}V${month % 3 ? HEIGHT - 4 : 0}` });
    }
    const line = points.map((point) => point.join(',')).join(' ');
    draw('polyline', picture, { class: 'year-line-edge', points: line });
    draw('polyline', picture, { class: 'year-line', points: line });
    points.forEach(([x, y], index) => {
      const size = index === 0 || index === points.length - 1 ? 8 : 4; // the two that are written out
      draw('rect', picture, { class: size === 8 ? 'year-end' : 'year-point', x: x - size / 2, y: y - size / 2, width: size, height: size });
    });
    if (points.length > 1) side(to, points.at(-1));
  }

  function render() {
    const book = city.yearbook;
    button.textContent = t('yearReport');
    button.classList.toggle('unread', Boolean(book?.unread));
    toggle.classList.toggle('year-unread', Boolean(book?.unread)); // the panel may be closed
    if (sheet.hidden || !book) return;
    const years = yearsOf(book);
    let index = years.findIndex(({ year }) => year === shown);
    if (index < 0) index = Math.max(0, years.length - 2); // the last one that is over
    const year = years[index];
    shown = year.year;
    title.textContent = t('yearReport');
    name.textContent = yearText(year.year);
    older.disabled = index === 0;
    newer.disabled = index === years.length - 1;
    older.setAttribute('aria-label', t('yearOlder'));
    newer.setAttribute('aria-label', t('yearNewer'));
    closeButton.setAttribute('aria-label', t('close'));
    older.onclick = () => turn(years[index - 1].year);
    newer.onclick = () => turn(years[index + 1].year);

    page.replaceChildren();
    element('strong', page, 'year-headline').textContent = wordsOf('yearHead', headlineOf(year));
    const began = dateOf(year.start.day);
    const notes = [year.open && t('yearOpen'), began.yearDay > 0 && fill('yearBegan', { month: began.month })].filter(Boolean);
    if (notes.length) element('p', page).textContent = notes.join(' ');
    CHARTS.forEach(([key, label, least]) => chart(year, key, label, least));
    const months = element('div', page, 'year-months');
    months.setAttribute('aria-hidden', 'true');
    for (const word of [t('yearMonths'), 1, 4, 7, 10]) element('span', months).textContent = word;
    element('h3', page).textContent = t('yearMoments');
    if (!year.moments.length) element('p', page).textContent = t('yearQuiet');
    const list = element('ol', page);
    for (const moment of year.moments) {
      const line = element('li', list);
      element('b', line).textContent = fill('yearMonth', { month: dateOf(moment.day).month });
      element('span', line).textContent = wordsOf('yearMoment', moment);
    }
  }
  function turn(to) {
    shown = to;
    render();
    sheet.scrollTop = 0;
    // An arrow at its end cannot keep the keyboard.
    if (document.activeElement?.disabled || document.activeElement === document.body) (older.disabled ? newer : older).focus();
  }
  const close = () => { sheet.hidden = true; };
  closeButton.addEventListener('click', close);
  sheet.addEventListener('keydown', ({ key }) => { if (key === 'Escape') close(); });
  function open() {
    onOpen();
    shown = null;
    if (city.yearbook) city.yearbook.unread = false;
    sheet.hidden = false;
    render();
    sheet.scrollTop = 0;
    closeButton.focus();
  }
  button.addEventListener('click', open);
  return { render, close, open };
}
