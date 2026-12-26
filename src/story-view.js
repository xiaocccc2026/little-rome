// The story stage (#198): one lit protagonist at a time, everything else
// dimmed, words at the bottom centre. Plain DOM over the free city, whose
// time stands still while this is open. The rules are in src/story.js;
// this file only draws them and reports presses.
import { STORY_REPAIR_COST, advanceStory, newStory, protagonistOf, storyShowsCounts } from './story.js';
import { pictureUrl } from './picture-url.js';

const REPAIR_MS = 8000; // workers mend the roof, inside ten seconds
const WALK_MS = 6000;
const GATE_MS = 3000; // grandmother and granddaughter walk in, then wait
const LAMPS_MS = 2000; // population 1 -> 3, held so the player sees it

export function createStoryView({ app, screen, t, fill, kept, onChange, onTitle, onFree, onSettings }) {
  let story = kept ?? newStory();
  let open = false;
  let paused = false;
  let activeMs = 0; // time in this step, not counting pauses
  let lastTick = null;
  let frame = null;

  const element = (tag, parent, className) => {
    const made = document.createElement(tag);
    if (tag === 'button') made.type = 'button';
    if (className) made.className = className;
    parent.append(made);
    return made;
  };
  const world = element('div', screen, 'story-world');
  const road = element('div', world, 'story-road');
  road.setAttribute('aria-hidden', 'true');
  const house = (className, src) => {
    const box = element('div', world, `story-house ${className}`);
    const img = element('img', box);
    img.src = src;
    img.alt = '';
    return box;
  };
  const gate = house('story-gate', pictureUrl('assets/buildings/wall-gate-y.png'));
  const farHouse = house('story-far-house', pictureUrl('assets/buildings/house-2-damaged.png'));
  const sideHouse = house('story-side-house', pictureUrl('assets/buildings/house-0-damaged.png'));
  const veteranHouse = house('story-veteran-house', pictureUrl('assets/buildings/house-1.png'));
  const veteranLit = element('img', veteranHouse, 'story-lit');
  veteranLit.src = pictureUrl('assets/sky/lit-house-1.png');
  veteranLit.alt = '';
  // The broken house is the protagonist of its step, so it is a button;
  // the mended, lit house fades in over the broken one as work goes on.
  const brokenHouse = element('button', world, 'story-house story-broken-house');
  const brokenImg = element('img', brokenHouse);
  brokenImg.src = pictureUrl('assets/buildings/house-1-damaged.png');
  brokenImg.alt = '';
  const mendedImg = element('img', brokenHouse, 'story-mended');
  mendedImg.src = pictureUrl('assets/buildings/house-1.png');
  mendedImg.alt = '';
  const brokenLit = element('img', brokenHouse, 'story-lit');
  brokenLit.src = pictureUrl('assets/sky/lit-house-1.png');
  brokenLit.alt = '';

  const person = (className, look) => {
    const box = element('div', world, `story-person ${className}`);
    box.style.backgroundImage = `url("${look}")`;
    box.setAttribute('aria-hidden', 'true');
    return box;
  };
  const veteran = element('button', world, 'story-person story-veteran');
  veteran.style.backgroundImage = `url("${pictureUrl('assets/people/veteran.png')}")`;
  const grandmother = element('button', world, 'story-pair');
  const grandma = element('span', grandmother, 'story-person story-grandma');
  grandma.style.backgroundImage = `url("${pictureUrl('assets/people/elder-woman.png')}")`;
  const child = element('span', grandmother, 'story-person story-child');
  child.style.backgroundImage = `url("${pictureUrl('assets/people/child-green.png')}")`;
  const workerA = person('story-worker-a', pictureUrl('assets/people/builder.png'));
  const workerB = person('story-worker-b', pictureUrl('assets/people/builder.png'));
  const arrow = element('span', world, 'story-arrow');
  arrow.textContent = '▼';
  arrow.setAttribute('aria-hidden', 'true');

  const black = element('button', screen, 'story-black');
  const counts = element('div', screen, 'story-counts');
  const tools = element('div', screen, 'story-tools');
  const pauseButton = element('button', tools);
  const settingsButton = element('button', tools);
  const words = element('div', screen, 'story-words');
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

  const at = (box, x, y) => { box.style.left = `${x}%`; box.style.top = `${y}%`; };
  const between = (from, to, part) => from + (to - from) * Math.min(1, Math.max(0, part));

  function place() {
    const { step } = story;
    // The pair: in through the gate, waiting there, then home along the road.
    let pair = [16, 62];
    if (step === 'gate') pair = [between(-6, 16, activeMs / GATE_MS), 62];
    if (step === 'walking') {
      const part = activeMs / WALK_MS;
      pair = [between(16, 63, part), between(62, 58, part)];
    }
    if (['lit', 'lamps', 'twoLamps', 'done'].includes(step)) pair = [63, 58];
    at(grandmother, pair[0], pair[1]);
    grandmother.classList.toggle('walking',
      (step === 'gate' && activeMs < GATE_MS) || (step === 'walking' && activeMs < WALK_MS));
    grandmother.hidden = ['black', 'empty', 'veteran', 'lit', 'lamps', 'twoLamps', 'done'].includes(step);
    // The workers come over, then mend: the roof comes back over the work.
    const workPart = step === 'repairing' ? activeMs / REPAIR_MS : 0;
    const come = between(0, 1, workPart * 4);
    at(workerA, between(42, 60, come), between(60, 52, come));
    at(workerB, between(45, 70, come), between(63, 55, come));
    workerA.hidden = workerB.hidden = step !== 'repairing';
    workerA.classList.toggle('walking', step === 'repairing' && come < 1);
    workerB.classList.toggle('walking', step === 'repairing' && come < 1);
    workerA.classList.toggle('working', step === 'repairing' && come >= 1);
    workerB.classList.toggle('working', step === 'repairing' && come >= 1);
    const mended = ['walking', 'lit', 'lamps', 'twoLamps', 'done'].includes(step)
      ? 1 : step === 'repairing' ? Math.min(1, Math.max(0, (workPart - 0.25) / 0.75)) : 0;
    mendedImg.style.opacity = String(mended);
    brokenLit.style.opacity = ['lit', 'lamps', 'twoLamps', 'done'].includes(step) ? '1' : '0';
    // The arrow sits over the one protagonist.
    const hero = protagonistOf(step);
    const spots = {
      veteran: [47, 52], grandmother: [pair[0] + 2, pair[1] - 20],
      brokenHouse: [66, 38], repairButton: [66, 38]
    };
    arrow.hidden = !spots[hero];
    if (spots[hero]) at(arrow, spots[hero][0], spots[hero][1]);
  }

  function render() {
    if (!open) return;
    const { step } = story;
    const hero = protagonistOf(step);
    screen.dataset.step = step;
    screen.classList.toggle('paused', paused);
    pauseButton.textContent = t(paused ? 'resume' : 'pause');
    settingsButton.textContent = t('settings');
    counts.hidden = !storyShowsCounts(step);
    counts.textContent = `${t('denarii')} ${story.denarii} · ${t('population')} ${story.population}`;
    black.hidden = step !== 'black';
    black.textContent = t('storyBlack');
    world.classList.toggle('shown', step !== 'black');
    // Camera: the gate when they arrive, the broken house after.
    world.dataset.camera = step === 'gate' ? 'gate' : ['house', 'repair', 'repairing', 'walking'].includes(step) ? 'house' : 'town';
    // At the end the two lit houses stay bright together; the rest dim.
    const lamps = ['lit', 'lamps', 'twoLamps', 'done'].includes(step);
    const dim = (box, name) => box.classList.toggle('dim', hero !== name && !(lamps && name === 'lamp'));
    dim(gate, 'grandmother'); dim(farHouse, ''); dim(sideHouse, '');
    dim(veteranHouse, lamps ? 'lamp' : 'veteran'); dim(brokenHouse, lamps ? 'lamp' : 'brokenHouse');
    dim(veteran, 'veteran'); dim(grandmother, 'grandmother');
    veteran.disabled = hero !== 'veteran';
    veteran.setAttribute('aria-label', t('storyTapVeteran'));
    grandmother.disabled = hero !== 'grandmother';
    grandmother.setAttribute('aria-label', t('storyTapGrandmother'));
    brokenHouse.disabled = hero !== 'brokenHouse';
    brokenHouse.setAttribute('aria-label', t('storyTapHouse'));
    repairButton.hidden = step !== 'repair';
    repairButton.textContent = fill('storyRepair', { cost: STORY_REPAIR_COST });
    const lines = {
      veteran: t('storyVeteran'), gate: t('storyGrandmother'),
      lit: t('storyChild'), twoLamps: t('storyTwoLamps'), done: t('storyMore')
    };
    line.textContent = lines[step] ?? '';
    words.hidden = !lines[step];
    words.classList.toggle('pressable', hero === 'words');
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
      open = true;
      paused = false;
      activeMs = 0;
      lastTick = null;
      screen.hidden = false;
      app.classList.add('story');
      render();
      frame = requestAnimationFrame(tick);
    }
  };
}
