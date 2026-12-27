// The story layer (#198): a transparent stage over the real town. The
// map, roads, gate, houses and lit windows are the game's own, drawn by
// the usual scene; this file only puts the actors on their tiles, dims
// everything but the one protagonist, and reports presses. The rules
// are in src/story.js; `stage` (src/main.js) swaps the player's city
// for the story town and back, projects tiles to the screen, and moves
// the camera.
import { STORY_REPAIR_COST, advanceStory, newStory, protagonistOf, storyShowsCounts } from './story.js';
import { STORY_TOWN } from './scenarios.js';
import { pictureUrl } from './picture-url.js';

const REPAIR_MS = 8000; // workers mend the roof, inside ten seconds
const WALK_MS = 6000;
const GATE_MS = 3000; // grandmother and granddaughter walk in, then wait
const LAMPS_MS = 2000; // population 1 -> 3, held so the player sees it
// A person on the map: a 17x22 frame, feet 20px below its top.
const PERSON = { width: 17, height: 22, anchorX: 8, anchorY: 20 };
const VETERAN_AT = [6.6, 6.1]; // in the road, in front of his door
const PAIR_WAIT = [15.6, 6]; // just inside the east gate, on the road
const PAIR_HOME = [8.2, 5.8]; // at the mended house's door
const WORKERS_AT = [[7.2, 6], [9, 6]]; // on the road beside the house

export function createStoryView({ app, screen, t, fill, kept, stage, onChange, onTitle, onFree, onSettings }) {
  let story = kept ?? newStory();
  let open = false;
  let paused = false;
  let activeMs = 0; // time in this step, not counting pauses
  let lastTick = null;
  let frame = null;
  let lookedFor = null; // step + scene generation the camera was sent for

  const element = (tag, parent, className) => {
    const made = document.createElement(tag);
    if (tag === 'button') made.type = 'button';
    if (className) made.className = className;
    parent.append(made);
    return made;
  };
  const dim = element('div', screen, 'story-dim');
  dim.setAttribute('aria-hidden', 'true');
  // The broken house is a real house on the map; this is only its press
  // target, laid over its picture.
  const brokenHouse = element('button', screen, 'story-house-target');
  const person = (className, look, parent = screen, tag = 'div') => {
    const box = element(tag, parent, `story-person ${className}`);
    box.style.backgroundImage = `url("${pictureUrl(`assets/people/${look}.png`)}")`;
    return box;
  };
  const veteran = person('story-veteran', 'veteran', screen, 'button');
  const grandmother = element('button', screen, 'story-pair');
  const grandma = person('story-grandma', 'elder-woman', grandmother, 'span');
  const child = person('story-child', 'child-green', grandmother, 'span');
  const workers = [person('story-worker', 'builder'), person('story-worker', 'builder')];
  const arrow = element('span', screen, 'story-arrow');
  arrow.textContent = '▼';
  arrow.setAttribute('aria-hidden', 'true');
  const black = element('button', screen, 'story-black');
  const counts = element('div', screen, 'story-counts');
  const tools = element('div', screen, 'story-tools');
  const pauseButton = element('button', tools);
  const settingsButton = element('button', tools);
  const words = element('div', screen, 'story-words');
  const speaker = element('b', words, 'story-speaker');
  const line = element('p', words);
  const yesButton = element('button', words, 'story-yes');
  const repairButton = element('button', screen, 'story-repair');
  const ending = element('div', words, 'story-ending');
  const titleButton = element('button', ending);
  const freeButton = element('button', ending);

  const press = (action) => () => {
    if (!open || paused) return;
    const next = advanceStory(story, action);
    if (next === story) return;
    story = next;
    activeMs = 0;
    onChange(story);
    if (story.step === 'walking') stage.mend(); // the roof is whole again
    render();
  };
  black.addEventListener('click', press('next'));
  veteran.addEventListener('click', press('talk'));
  yesButton.addEventListener('click', press('yes'));
  grandmother.addEventListener('click', press('next'));
  brokenHouse.addEventListener('click', press('talk'));
  repairButton.addEventListener('click', press('repair'));
  words.addEventListener('click', () => {
    if (['lit', 'twoLamps'].includes(story.step)) press('next')();
  });
  pauseButton.addEventListener('click', () => { paused = !paused; render(); });
  settingsButton.addEventListener('click', () => onSettings());
  titleButton.addEventListener('click', () => { close(); onTitle(); });
  freeButton.addEventListener('click', () => { close(); onFree(); });

  const between = (from, to, part) => from + (to - from) * Math.min(1, Math.max(0, part));
  const along = (from, to, part) => [between(from[0], to[0], part), between(from[1], to[1], part)];

  // Where the pair stands in this step, in tiles.
  function pairAt() {
    const { step } = story;
    if (step === 'gate') return along([20.5, 6], PAIR_WAIT, activeMs / GATE_MS);
    if (step === 'walking') return along(PAIR_WAIT, PAIR_HOME, activeMs / WALK_MS);
    // They wait at the gate while the house is chosen and mended.
    if (['house', 'repair', 'repairing'].includes(step)) return PAIR_WAIT;
    return PAIR_HOME;
  }
  // Where the camera looks, in tiles.
  function focusAt() {
    const { step } = story;
    if (step === 'gate') return [16.2, 6];
    if (step === 'walking') return pairAt();
    if (['house', 'repair', 'repairing', 'lit', 'lamps'].includes(step)) return [8, 5.4];
    if (['twoLamps', 'done'].includes(step)) return [7, 5.4]; // both lamps
    return [6, 5.4]; // the veteran's house
  }

  // Lay one actor over its tile, at the map's own size for people.
  function placePerson(box, tile, { walking = false, working = false, flip = false } = {}) {
    const at = stage.project(tile);
    if (!at) { box.hidden = true; return null; }
    const z = at.zoom;
    box.hidden = false;
    box.style.width = `${PERSON.width * z}px`;
    box.style.height = `${PERSON.height * z}px`;
    box.style.backgroundSize = `${PERSON.width * 4 * z}px ${PERSON.height * 2 * z}px`;
    box.style.backgroundPositionX = walking ? '' : `${-PERSON.width * z}px`; // standing frame
    box.style.setProperty('--story-frame', `${PERSON.width * z}px`);
    box.style.left = `${at.x - PERSON.anchorX * z}px`;
    box.style.top = `${at.y - PERSON.anchorY * z}px`;
    box.classList.toggle('walking', walking);
    box.classList.toggle('working', working);
    box.classList.toggle('flip', flip);
    return at;
  }

  function place() {
    const { step } = story;
    const hero = protagonistOf(step);
    // The camera goes to the scene once per step (and again after the
    // scene is rebuilt under us); while the pair walks it follows them.
    const lookKey = `${step}:${stage.generation()}`;
    if (step !== 'black' && (lookedFor !== lookKey || step === 'walking')) {
      lookedFor = lookKey;
      stage.look(focusAt());
    }
    const veteranAt = placePerson(veteran, VETERAN_AT);
    veteran.hidden = step === 'black';
    // The pair: in through the gate, waiting there, then home. They walk
    // west, so their pictures are mirrored, as on the map.
    const pair = pairAt();
    const pairWalking = (step === 'gate' && activeMs < GATE_MS)
      || (step === 'walking' && activeMs < WALK_MS);
    const pairAtScreen = stage.project(pair);
    grandmother.hidden = !['gate', 'house', 'repair', 'repairing', 'walking'].includes(step) || !pairAtScreen;
    if (!grandmother.hidden) {
      const z = pairAtScreen.zoom;
      grandmother.style.left = `${pairAtScreen.x - 30 * z}px`;
      grandmother.style.top = `${pairAtScreen.y - PERSON.anchorY * z - 6}px`;
      grandmother.style.width = `${60 * z}px`;
      grandmother.style.height = `${PERSON.height * z + 6}px`;
      placePerson(grandma, pair, { walking: pairWalking, flip: true });
      placePerson(child, [pair[0] + 0.55, pair[1] + 0.18], { walking: pairWalking, flip: true });
      // placePerson positions in screen pixels; inside the pair's button
      // they are offsets from its corner instead.
      for (const box of [grandma, child]) {
        box.style.left = `${parseFloat(box.style.left) - parseFloat(grandmother.style.left)}px`;
        box.style.top = `${parseFloat(box.style.top) - parseFloat(grandmother.style.top)}px`;
      }
    }
    // The workers come along the road, then mend from the road beside
    // the house — never up on the roof or in the air.
    const workPart = step === 'repairing' ? activeMs / REPAIR_MS : 0;
    const come = Math.min(1, workPart * 4);
    workers.forEach((worker, index) => {
      worker.hidden = step !== 'repairing';
      if (worker.hidden) return;
      placePerson(worker, along([6.4, 6], WORKERS_AT[index], come),
        { walking: come < 1, working: come >= 1 });
    });
    // The broken house's press target over its picture on the map.
    const houseFrame = stage.homeFrame(STORY_TOWN.brokenHome);
    brokenHouse.hidden = step === 'black' || !houseFrame;
    if (houseFrame) {
      brokenHouse.style.left = `${houseFrame.left}px`;
      brokenHouse.style.top = `${houseFrame.top}px`;
      brokenHouse.style.width = `${houseFrame.width}px`;
      brokenHouse.style.height = `${houseFrame.height}px`;
      repairButton.style.left = `${houseFrame.left + houseFrame.width / 2}px`;
      repairButton.style.top = `${houseFrame.top - 14}px`;
    }
    // Dim everything but the protagonist: a pool of light on them, the
    // rest of the town under a dusk veil. At the end both lamps shine.
    const spots = [];
    const spot = (tile, radius) => {
      const at = stage.project(tile);
      if (at) spots.push({ x: at.x, y: at.y - 10 * at.zoom, radius: radius * at.zoom });
    };
    if (hero === 'veteran') spot(VETERAN_AT, 62);
    if (hero === 'grandmother') spot(pair, 62);
    if (hero === 'brokenHouse') spot(STORY_TOWN.brokenHome, 74);
    // One pool of light only: two layered veils would double-darken
    // everything outside them. The other lamp still shines through.
    if (step === 'done') spot(STORY_TOWN.brokenHome, 74);
    dim.hidden = step === 'black' || !spots.length;
    if (spots.length) {
      dim.style.background = spots.map(({ x, y, radius }) =>
        `radial-gradient(circle ${radius}px at ${x}px ${y}px, transparent 0, transparent 58%, rgba(16,12,28,0.52) 100%)`
      ).join(', ');
    }
    // The arrow sits over the protagonist's head — the person's head,
    // or the house's roof.
    const arrowAt = hero === 'veteran' && veteranAt
      ? { x: veteranAt.x, y: veteranAt.y - PERSON.anchorY * veteranAt.zoom }
      : hero === 'grandmother' && pairAtScreen
        ? { x: pairAtScreen.x, y: pairAtScreen.y - PERSON.anchorY * pairAtScreen.zoom }
        : hero === 'brokenHouse' && houseFrame
          ? { x: houseFrame.left + houseFrame.width / 2, y: houseFrame.top }
          : null;
    arrow.hidden = !arrowAt || ['veteran', 'repairing', 'walking', 'lit', 'lamps', 'twoLamps', 'done'].includes(step);
    if (arrowAt) {
      arrow.style.left = `${arrowAt.x}px`;
      arrow.style.top = `${arrowAt.y - 4}px`;
    }
  }

  function render() {
    if (!open) return;
    const { step } = story;
    screen.dataset.step = step;
    screen.classList.toggle('paused', paused);
    pauseButton.textContent = t(paused ? 'resume' : 'pause');
    settingsButton.textContent = t('settings');
    counts.hidden = !storyShowsCounts(step);
    counts.textContent = `${t('denarii')} ${story.denarii} · ${t('population')} ${story.population}`;
    black.hidden = step !== 'black';
    black.textContent = t('storyBlack');
    veteran.disabled = step !== 'empty';
    veteran.setAttribute('aria-label', t('storyTapVeteran'));
    grandmother.disabled = step !== 'gate';
    grandmother.setAttribute('aria-label', t('storyTapGrandmother'));
    brokenHouse.disabled = step !== 'house';
    brokenHouse.setAttribute('aria-label', t('storyTapHouse'));
    repairButton.hidden = step !== 'repair';
    repairButton.textContent = fill('storyRepair', { cost: STORY_REPAIR_COST });
    const lines = {
      veteran: ['storySpeakerVeteran', t('storyVeteran')],
      gate: ['storySpeakerGrandmother', t('storyGrandmother')],
      lit: ['storySpeakerChild', t('storyChild')],
      twoLamps: ['storySpeakerVeteran', t('storyTwoLamps')],
      done: [null, t('storyMore')]
    };
    const [who, said] = lines[step] ?? [null, ''];
    speaker.textContent = who ? t(who) : '';
    speaker.hidden = !who;
    line.textContent = said;
    words.hidden = !said;
    words.classList.toggle('pressable', ['lit', 'twoLamps'].includes(step));
    yesButton.hidden = step !== 'veteran';
    yesButton.textContent = t('storyYes');
    ending.hidden = step !== 'done';
    titleButton.textContent = t('storyBackTitle');
    freeButton.textContent = t('openFree');
    place();
  }

  // Scenes that play themselves, and the waiting that does not: at the
  // gate nothing advances until the player presses the pair.
  function tick(now) {
    if (!open) return;
    if (lastTick !== null && !paused) {
      activeMs += now - lastTick;
      if (story.step === 'repairing' && activeMs >= REPAIR_MS * 0.6) stage.mend(); // the roof comes back over the work
      if (story.step === 'repairing' && activeMs >= REPAIR_MS) press('repaired')();
      else if (story.step === 'walking' && activeMs >= WALK_MS) press('arrived')();
      else if (story.step === 'lamps' && activeMs >= LAMPS_MS) press('next')();
      else place();
    }
    lastTick = now;
    frame = requestAnimationFrame(tick);
  }

  function close() {
    open = false;
    screen.hidden = true;
    app.classList.remove('story');
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastTick = null;
    stage.exit(); // the player's own city comes back
  }

  return {
    get isOpen() { return open; },
    render,
    close,
    start() {
      // A finished step starts again; an unfinished one carries on.
      if (story.step === 'done') {
        story = newStory();
        onChange(story);
      }
      stage.enter(story.step);
      open = true;
      paused = false;
      activeMs = 0;
      lastTick = null;
      lookedFor = null;
      screen.hidden = false;
      app.classList.add('story');
      render();
      frame = requestAnimationFrame(tick);
    }
  };
}
