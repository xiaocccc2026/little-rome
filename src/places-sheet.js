// "My cities" (#69): three places, each with a picture, and what can be
// done with it. Plain DOM; the rules are in src/places.js.
import { dateOf } from './season.js';
import { PLACES } from './places.js';
import { SCENARIO_IDS } from './scenarios.js';
import { titleOf } from './titles.js';

const SURE_TIME = 5000;
const element = (tag, parent, className) => {
  const made = document.createElement(tag);
  if (tag === 'button') made.type = 'button';
  if (className) made.className = className;
  parent?.append(made);
  return made;
};

// `on` holds what the buttons do: open, begin, remove, save (to a file) and
// load (a file); each gets the place and says itself how it went. `live()` is
// the state of the city on the screen, for when it is not saved anywhere.
// With `codes` a city can also travel as a piece of text (#165): on.share
// gives the text when the browser would not copy it, on.receive takes one.
export function createPlacesSheet({ sheet, places, album, t, fill, playing, live = () => null, onOpen, on, codes = false }) {
  const heading = element('div', sheet, 'panel-heading');
  const title = element('h2', heading);
  title.id = 'places-title';
  const closeButton = element('button', heading);
  closeButton.textContent = '×';
  const why = element('p', sheet, 'places-why'); // what brought the player here
  const rows = element('div', sheet, 'places');
  const codeBox = element('label', sheet, 'places-code');
  codeBox.hidden = !codes;
  const codeWords = element('span', codeBox);
  const codeText = element('textarea', codeBox);
  Object.assign(codeText, { rows: 2, spellcheck: false, autocapitalize: 'off', autocomplete: 'off' });
  const note = element('p', sheet);
  const picker = element('input', sheet);
  picker.type = 'file';
  picker.accept = '.json,application/json';
  picker.hidden = true;
  let shown = []; // [{ record, picture, elsewhere }]
  let urls = [];
  let sure = null; // { place, what } once a button that loses a city was pressed
  let sureTimer = null;
  let picking = 0;
  let busy = false;
  let reason = null;
  // The saves, or null when the browser does not give them.
  const PATIENCE = 3000;
  const read = () => Promise.race([places.list(), new Promise((resolve) => { setTimeout(resolve, PATIENCE, null); })])
    .catch((error) => { console.warn('Could not list the cities:', error); return null; });

  const forget = () => {
    urls.forEach((url) => URL.revokeObjectURL(url));
    urls = [];
  };
  const describe = ({ state }) => {
    const people = state.residences?.reduce((sum, { residents }) => sum + residents, 0) ?? state.population;
    return fill('placeFacts', { year: dateOf(state.gameDay ?? 1).year, population: people.toLocaleString(document.documentElement.lang) });
  };
  const notSure = () => {
    clearTimeout(sureTimer);
    sure = null;
  };
  // The first press only asks, and says which city it is about.
  function askTwice(place, what) {
    if (sure?.place === place && sure.what === what) {
      notSure();
      return true;
    }
    notSure();
    sure = { place, what };
    sureTimer = setTimeout(() => { notSure(); render(); }, SURE_TIME);
    render();
    return false;
  }
  async function run(action, place, ...more) {
    if (busy) return;
    busy = true;
    reason = null;
    render();
    try {
      await action(place, ...more);
    } catch (error) {
      console.error('That did not work:', error);
      reason = 'placeTrouble';
    } finally {
      busy = false;
      await refresh();
    }
  }

  function row(place) {
    const { record, picture, elsewhere, unknown } = shown[place];
    const here = playing() === place;
    const box = document.createElement('section');
    box.dataset.place = String(place);
    if (here) box.className = 'here';
    const frame = element('div', box, 'place-picture');
    if (picture) {
      const image = element('img', frame);
      image.src = picture;
      image.alt = '';
    } else if (record) {
      element('span', frame).textContent = t('placeNoPicture');
    }
    const words = element('div', box, 'place-words');
    element('b', words).textContent = record ? describe(record) : t(unknown ? 'placeUnknown' : 'placeEmpty');
    if (record) {
      const { mostPeople } = record.state;
      const when = new Date(record.updatedAt).toLocaleString(document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' });
      element('span', words).textContent = [SCENARIO_IDS.includes(record.state.scenario) ? t(`start_${record.state.scenario}`) : '', ['easy', 'hard'].includes(record.state.difficulty) ? t(`difficulty_${record.state.difficulty}`) : '', mostPeople >= 0 ? t(`title_${titleOf(record.state)}`) : '', fill('placeWhen', { when })].filter(Boolean).join(' · ');
    }
    if (here || elsewhere) element('span', words).textContent = t(here ? 'placeHere' : 'placeElsewhere');
    if (unknown && !record) return box; // whatever lives there, leave it alone
    const buttons = element('div', box, 'panel-actions');
    const button = (what, label, action) => {
      const made = element('button', buttons);
      made.dataset.does = what;
      made.textContent = sure?.place === place && sure.what === what ? fill(`${label}Sure`, { city: describe(record) }) : t(label);
      made.disabled = busy;
      made.addEventListener('click', action);
    };
    if (!here && !elsewhere) button('open', record ? 'placeOpen' : 'placeBegin', () => run(record ? on.open : on.begin, place));
    if (record) button('export', 'placeExport', () => run(on.save, place));
    if (codes && record) {
      button('share', 'codeCopy', () => run(async () => {
        const text = await on.share(place);
        if (!text) return;
        codeText.value = text; // not copied: ready to be copied by hand
        codeText.focus();
        codeText.select();
      }, place));
    }
    // Only where no city lives.
    if (codes && !record && !here && !elsewhere) {
      button('receive', 'codeOpen', () => run(async () => {
        if (await on.receive(place, codeText.value)) codeText.value = '';
      }, place));
    }
    if (!elsewhere) {
      button('import', 'placeImport', () => {
        if (record && !askTwice(place, 'import')) return;
        render();
        picking = place;
        picker.value = '';
        picker.click();
      });
    }
    if (record && !here && !elsewhere) button('remove', 'placeRemove', () => { if (askTwice(place, 'remove')) run(on.remove, place); });
    return box;
  }

  function render() {
    if (sheet.hidden) return;
    title.textContent = t('places');
    closeButton.setAttribute('aria-label', t('close'));
    note.textContent = t('placesNote');
    codeWords.textContent = t('codeHere');
    why.hidden = !reason;
    why.textContent = reason ? t(reason) : '';
    // Pressing a button redraws it; the keyboard must not lose its place.
    const { place, does } = { ...document.activeElement?.dataset, place: document.activeElement?.closest?.('[data-place]')?.dataset.place };
    rows.replaceChildren(...PLACES.map(row));
    if (does) rows.querySelector(`[data-place="${place}"] [data-does="${does}"]`)?.focus();
  }
  async function refresh() {
    if (sheet.hidden) return;
    const records = await read();
    const pictures = records ? await Promise.all(PLACES.map((place) => album.cover(place).catch(() => null))) : [];
    const elsewhere = await Promise.all(PLACES.map((place) => playing() !== place && places.isElsewhere(place)));
    forget();
    shown = PLACES.map((place) => {
      const here = playing() === place && !records?.[place] && live();
      const record = here ? { state: here, updatedAt: Date.now() } : records?.[place] ?? null;
      const image = record && pictures[place];
      if (image) urls.push(URL.createObjectURL(image));
      return { record, unknown: !records, picture: image ? urls.at(-1) : null, elsewhere: elsewhere[place] };
    });
    render();
  }
  function close() {
    notSure();
    sheet.hidden = true;
    forget();
  }
  picker.addEventListener('change', () => {
    const [file] = picker.files;
    if (file) run(on.load, picking, file);
  });
  closeButton.addEventListener('click', close);
  return {
    async open(because = null) {
      onOpen();
      reason = because;
      shown = PLACES.map(() => ({ record: null, picture: null, elsewhere: false }));
      sheet.hidden = false;
      await refresh();
      closeButton.focus();
    },
    close,
    // A line at the top, until the next button.
    say(key) { reason = key; render(); },
    render,
    refresh
  };
}
