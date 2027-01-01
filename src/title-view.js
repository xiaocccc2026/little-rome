// The opening screen (#94): the name of the game over a city at dusk. Plain
// DOM. The page shows the picture at once and the game loads behind it; the
// town stands still until the player goes in.
import { PLACES } from './places.js';

// Where a new city can go without costing the player an old one: a place
// with no save, never the one that is open. Null when there is none.
export const freePlace = (records, playing) => PLACES.find((place) => place !== playing && !records[place]) ?? null;

// `facts()` is the line about the city that waits, or null when there is none
// yet. `onBegin` and `onNew` say whether a city was begun. `music` is a
// button for the tune: { name(), toggle() } (#118).
export function createTitleView({ app, screen, t, facts, storyBegun, music, onBegin, onNew, onPlaces, onStory, onStoryAgain, onClose }) {
  const element = (tag, parent, className) => {
    const made = document.createElement(tag);
    if (tag === 'button') made.type = 'button';
    if (className) made.className = className;
    parent.append(made);
    return made;
  };
  const tagline = screen.querySelector('p');
  const note = screen.querySelector('.title-note');
  const box = element('div', screen.querySelector('.title-front'), 'title-buttons');
  const go = element('button', box, 'title-go');
  const goWords = element('b', go);
  const goFacts = element('span', go);
  const story = element('button', box, 'title-story');
  const others = element('div', box);
  const fresh = element('button', others);
  const cities = element('button', others);
  const again = element('button', box, 'title-again');
  const tune = element('button', box, 'title-music');
  let againSure = false; // playing again asks once first (#202)
  let open = !screen.hidden;
  let ready = false;
  let busy = false;

  function render() {
    if (!open) return;
    const line = facts();
    tagline.textContent = t('openTagline');
    // Story first for a first visit; with a city waiting, Continue stays
    // on top and the story is second (#198). Free building is below.
    const storyWords = t(storyBegun?.() ? 'openStoryContinue' : 'openStory');
    goWords.textContent = line ? t('openContinue') : storyWords;
    goFacts.textContent = line ?? '';
    goFacts.hidden = !line;
    story.textContent = line ? storyWords : t('openFree');
    go.dataset.action = line ? 'continue' : 'story';
    story.dataset.action = line ? 'story' : 'free';
    // Once the story is begun (or finished), it can be played again
    // from the start, to keep the other family (#202).
    again.hidden = !storyBegun?.();
    again.textContent = t(againSure ? 'storyAgainSure' : 'storyAgain');
    fresh.textContent = t('openNew');
    fresh.hidden = !line;
    cities.textContent = t('places');
    tune.textContent = `♪ ${music.name()}`;
    note.textContent = ready ? '' : t('loading');
    // The city they would leave is only there once the game has loaded.
    fresh.disabled = cities.disabled = story.disabled = again.disabled = !ready || busy;
    go.disabled = busy;
  }
  function close() {
    if (!open) return;
    open = false;
    screen.hidden = true;
    app.classList.remove('titled');
    onClose();
  }
  // One thing at a time; a sheet may be asking something meanwhile.
  const press = (action) => async () => {
    if (busy) return;
    busy = true;
    render();
    try {
      if (await action()) close();
    } finally {
      busy = false;
      render();
    }
  };
  go.addEventListener('click', press(() => (facts() ? true : onStory())));
  story.addEventListener('click', press(() => (facts() ? onStory() : onBegin())));
  again.addEventListener('click', () => {
    if (!againSure) { againSure = true; render(); return; }
    againSure = false;
    press(onStoryAgain)();
  });
  fresh.addEventListener('click', press(onNew));
  cities.addEventListener('click', press(onPlaces));
  tune.addEventListener('click', () => {
    music.toggle();
    render();
  });

  return {
    get isOpen() { return open; },
    close,
    reopen() {
      open = true;
      screen.hidden = false;
      app.classList.add('titled');
      render();
    },
    render,
    start() {
      render();
      if (open) go.focus({ preventScroll: true });
    },
    ready() {
      ready = true;
      render();
    }
  };
}
