// The story layer (#198, #202): a transparent stage over the real town.
// The map, roads, gate, houses and lit windows are the game's own, drawn
// by the usual scene; this file only puts the actors on their tiles,
// dims everything but the one protagonist, and reports presses. The
// rules are in src/story.js; `stage` (src/main.js) swaps the player's
// city for the story town and back, projects tiles to the screen, and
// moves the camera.
import {
  STORY_REPAIR_COST, STORY_WELL_COST, advanceStory, newStory, normalizeStory,
  protagonistOf, storyShowsCounts, storyShowsFood, storyTimeOfDay
} from './story.js';
import { STORY_TOWN } from './scenarios.js';
import { pictureUrl } from './picture-url.js';

const REPAIR_MS = 8000; // workers mend the roof, inside ten seconds
const WALK_MS = 6000;
const GATE_MS = 3000; // grandmother and granddaughter walk in, then wait
const LAMPS_MS = 2000; // population 1 -> 3, held so the player sees it
const DIG_MS = 5000; // workers dig the well
const FETCH_MS = 6000; // the granddaughter runs for water and back
const CHOSEN_MS = 8000; // one family walks in, the other leaves for Rome
const LAMPS_LIT_MS = 2400; // the three lamps are lit and seen before the line
const SCARF_MS = 2000; // the camera rests on the scarf at the gate
// A person on the map: a 17x22 frame, feet 20px below its top.
const PERSON = { width: 17, height: 22, anchorX: 8, anchorY: 20 };
const VETERAN_AT = [6.6, 6.1]; // in the road, in front of his door
const PAIR_WAIT = [15.6, 6]; // just inside the east gate, on the road
const PAIR_HOME = [8.2, 5.8]; // at the mended house's door
const WORKERS_AT = [[7.2, 6], [9, 6]]; // on the road beside the house
const DIGGERS_AT = [[6.7, 6], [7.7, 6]]; // on the road beside the well plot
const WELL_AT = [7.35, 5.85]; // where the granddaughter stands to draw water
const FAMILY_AT = { baker: [13.8, 6.1], mason: [15.4, 6.1] }; // side by side inside the gate
const THIRD_DOOR = [10.2, 5.85];
const ROME_AT = [21.5, 6]; // east through the gate, up the road to Rome
const FAMILY_LOOKS = {
  baker: ['man-red', 'woman-violet', 'child-orange', 'child-green'],
  mason: ['man-blue', 'woman-teal', 'child-orange']
};

export function createStoryView({ app, screen, t, fill, kept, stage, onChange, onTitle, onFree, onSettings }) {
  let story = kept ? normalizeStory(kept) : newStory();
  let open = false;
  let paused = false;
  let activeMs = 0; // time in this step, not counting pauses
  let lastTick = null;
  let frame = null;
  let lookedFor = null; // step + scene generation the camera was sent for
  let looking = null; // which family the player is hearing out (#202)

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
  // target, laid over its picture. The well plot is empty ground, so its
  // target is drawn as a lit outline on the tile.
  const brokenHouse = element('button', screen, 'story-house-target');
  const wellPlot = element('button', screen, 'story-plot-target');
  const person = (className, look, parent = screen, tag = 'div') => {
    const box = element(tag, parent, `story-person ${className}`);
    box.style.backgroundImage = `url("${pictureUrl(`assets/people/${look}.png`)}")`;
    return box;
  };
  const veteran = person('story-veteran', 'veteran', screen, 'button');
  const grandmother = element('button', screen, 'story-pair');
  const grandma = person('story-grandma', 'elder-woman', grandmother, 'span');
  const child = person('story-child', 'child-green', grandmother, 'span');
  const runner = person('story-runner', 'child-green');
  const workers = [person('story-worker', 'builder'), person('story-worker', 'builder')];
  const families = {};
  for (const [who, looks] of Object.entries(FAMILY_LOOKS)) {
    const box = element('button', screen, `story-family story-family-${who}`);
    families[who] = { box, members: looks.map((look) => person('story-member', look, box, 'span')) };
  }
  const scarf = element('div', screen, 'story-scarf');
  scarf.setAttribute('aria-hidden', 'true');
  const smoke = element('div', screen, 'story-smoke');
  smoke.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 5; i += 1) element('span', smoke); // a steady column, not two dots
  const arrow = element('span', screen, 'story-arrow');
  arrow.textContent = '▼';
  arrow.setAttribute('aria-hidden', 'true');
  const black = element('button', screen, 'story-black');
  const blackLine = element('span', black, 'story-black-line');
  const blackHint = element('small', black, 'story-black-hint');
  const counts = element('div', screen, 'story-counts');
  const tools = element('div', screen, 'story-tools');
  const pauseButton = element('button', tools);
  const settingsButton = element('button', tools);
  const words = element('div', screen, 'story-words');
  const speaker = element('b', words, 'story-speaker');
  const line = element('p', words);
  const detail = element('div', words, 'story-detail');
  const gain = element('span', detail, 'story-gain');
  const loss = element('span', detail, 'story-loss');
  const yesButton = element('button', words, 'story-yes');
  const keepButton = element('button', words, 'story-yes story-keep');
  const repairButton = element('button', screen, 'story-repair');
  const wellButton = element('button', screen, 'story-repair story-dig');
  const ending = element('div', words, 'story-ending');
  const againButton = element('button', ending, 'story-again');
  const titleButton = element('button', ending);
  const freeButton = element('button', ending);
  let againSure = false; // playing again asks once first (#202)

  const press = (action) => () => {
    if (!open || paused) return;
    const next = advanceStory(story, action);
    if (next === story) return;
    story = next;
    activeMs = 0;
    if (story.step !== 'families') looking = null;
    onChange(story);
    if (story.step === 'walking') stage.mend(); // the roof is whole again
    if (story.step === 'lit') stage.arrive(); // in through the door: the window lights
    if (story.step === 'fetching') stage.digWell(); // the well stands where they dug
    if (story.step === 'lampsLit') stage.settle(story.choice);
    stage.setTime(story.step);
    render();
  };
  black.addEventListener('click', press('next'));
  veteran.addEventListener('click', press('talk'));
  yesButton.addEventListener('click', press('yes'));
  grandmother.addEventListener('click', press('next'));
  brokenHouse.addEventListener('click', press('talk'));
  repairButton.addEventListener('click', press('repair'));
  wellPlot.addEventListener('click', press('talk'));
  wellButton.addEventListener('click', press('dig'));
  for (const who of Object.keys(families)) {
    families[who].box.addEventListener('click', () => {
      if (!open || paused || story.step !== 'families') return;
      looking = who; // hearing them out is not keeping them
      render();
    });
  }
  keepButton.addEventListener('click', () => {
    if (looking) press(looking === 'baker' ? 'keepBaker' : 'keepMason')();
  });
  words.addEventListener('click', (event) => {
    if (event.target.closest('button')) return;
    if (['lit', 'twoLamps', 'morning', 'gateNews', 'threeLamps'].includes(story.step)) press('next')();
  });
  pauseButton.addEventListener('click', () => { paused = !paused; render(); });
  settingsButton.addEventListener('click', () => onSettings());
  againButton.addEventListener('click', () => {
    if (!againSure) { againSure = true; render(); return; }
    againSure = false;
    restart();
  });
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
  // The granddaughter's run for water: there, a pause at the well, back.
  function runnerAt() {
    const part = activeMs / FETCH_MS;
    if (part < 0.4) return along(PAIR_HOME, WELL_AT, part / 0.4);
    if (part < 0.55) return WELL_AT;
    return along(WELL_AT, PAIR_HOME, (part - 0.55) / 0.45);
  }
  // Where a family stands: at the gate, then one walks in and the
  // other walks east for Rome.
  function familyAt(who) {
    if (story.step !== 'chosen') return FAMILY_AT[who];
    const part = activeMs / CHOSEN_MS;
    return who === story.choice
      ? along(FAMILY_AT[who], THIRD_DOOR, part)
      : along(FAMILY_AT[who], ROME_AT, part);
  }
  // Where the camera looks, in tiles.
  function focusAt() {
    const { step } = story;
    if (step === 'gate') return [16.2, 6];
    if (step === 'walking') return pairAt();
    if (['house', 'repair', 'repairing', 'lit', 'lamps'].includes(step)) return [8, 5.4];
    if (['morning', 'wellPlot', 'well', 'digging', 'fetching'].includes(step)) return [7.6, 5.4];
    if (step === 'families') return [15.6, 6];
    if (step === 'chosen') return familyAt(story.choice);
    if (['twoLamps', 'lampsLit', 'threeLamps'].includes(step)) return [8, 5.4]; // the lamps
    if (['scarf', 'done'].includes(step)) return STORY_TOWN.gate; // the red scarf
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
  // A group standing together: the button spans them, members are
  // offsets inside it, as with the pair.
  function placeGroup(box, members, offsets, center, { walking = false, flip = false } = {}) {
    const at = stage.project(center);
    if (!at) { box.hidden = true; return null; }
    const z = at.zoom;
    box.hidden = false;
    const width = (members.length * 13 + 16) * z;
    box.style.left = `${at.x - width / 2}px`;
    box.style.top = `${at.y - PERSON.anchorY * z - 6}px`;
    box.style.width = `${width}px`;
    box.style.height = `${PERSON.height * z + 6}px`;
    members.forEach((member, index) => {
      placePerson(member, [center[0] + offsets[index][0], center[1] + offsets[index][1]],
        { walking, flip });
      member.style.left = `${parseFloat(member.style.left) - parseFloat(box.style.left)}px`;
      member.style.top = `${parseFloat(member.style.top) - parseFloat(box.style.top)}px`;
    });
    return at;
  }

  function place() {
    const { step } = story;
    const hero = protagonistOf(step);
    // The camera goes to the scene once per step (and again after the
    // scene is rebuilt under us); while somebody walks it follows them.
    const lookKey = `${step}:${stage.generation()}`;
    if (step !== 'black' && (lookedFor !== lookKey || step === 'walking' || step === 'chosen')) {
      lookedFor = lookKey;
      stage.look(focusAt());
    }
    const veteranAt = placePerson(veteran, VETERAN_AT);
    veteran.hidden = step === 'black';
    // The pair: in through the gate, waiting there, then home, and at
    // their door the next morning. They walk west, so their pictures
    // are mirrored, as on the map. Once the third act moves to the
    // gate they are indoors.
    const pair = pairAt();
    const pairWalking = (step === 'gate' && activeMs < GATE_MS)
      || (step === 'walking' && activeMs < WALK_MS);
    const pairShown = ['gate', 'house', 'repair', 'repairing', 'walking',
      'morning', 'wellPlot', 'well', 'digging', 'fetching'].includes(step);
    const pairAtScreen = pairShown
      ? placeGroup(grandmother, [grandma, child], [[0, 0], [0.55, 0.18]], pair,
        { walking: pairWalking, flip: true })
      : null;
    grandmother.hidden = !pairShown || !pairAtScreen;
    child.hidden = step === 'fetching'; // she is the runner just now
    // The granddaughter runs to the well and back with the water.
    const fetching = step === 'fetching';
    const runnerTile = fetching ? runnerAt() : PAIR_HOME;
    const runnerAtScreen = fetching
      ? placePerson(runner, runnerTile, {
        walking: activeMs < FETCH_MS * 0.4 || activeMs > FETCH_MS * 0.55,
        working: activeMs >= FETCH_MS * 0.4 && activeMs <= FETCH_MS * 0.55,
        flip: activeMs < FETCH_MS * 0.55
      })
      : null;
    runner.hidden = !fetching || !runnerAtScreen;
    // The workers come along the road, then mend or dig from the road
    // beside the house — never up on the roof or in the air.
    const workStep = step === 'repairing' ? REPAIR_MS : step === 'digging' ? DIG_MS : 0;
    const workPart = workStep ? activeMs / workStep : 0;
    const come = Math.min(1, workPart * 4);
    workers.forEach((worker, index) => {
      worker.hidden = !workStep;
      if (worker.hidden) return;
      const at = step === 'repairing' ? WORKERS_AT[index] : DIGGERS_AT[index];
      placePerson(worker, along([6.4, 6], at, come),
        { walking: come < 1, working: come >= 1 });
    });
    // The two families at the gate, side by side; then one walks in
    // and the other east. The one being heard out is ringed.
    const familyShown = ['gateNews', 'families', 'chosen'].includes(step);
    const familyAtScreen = {};
    for (const [who, { box, members }] of Object.entries(families)) {
      const offsets = members.map((_, index) => [(index - (members.length - 1) / 2) * 0.36, (index % 2) * 0.14]);
      familyAtScreen[who] = familyShown
        ? placeGroup(box, members, offsets, familyAt(who), {
          walking: step === 'chosen' && activeMs < CHOSEN_MS,
          flip: step === 'chosen' && who === story.choice
        })
        : null;
      box.hidden = !familyShown || !familyAtScreen[who];
      box.classList.toggle('looking', step === 'families' && looking === who);
    }
    // The red scarf the leaving child hangs on the gate; it stays.
    const scarfShown = Boolean(story.choice)
      && ['chosen', 'lampsLit', 'threeLamps', 'scarf', 'done'].includes(step);
    const gateAt = scarfShown ? stage.project(STORY_TOWN.gate) : null;
    scarf.hidden = !gateAt;
    if (gateAt) {
      scarf.style.left = `${gateAt.x - 2 * gateAt.zoom}px`;
      scarf.style.top = `${gateAt.y - 30 * gateAt.zoom}px`;
      scarf.style.width = `${9 * gateAt.zoom}px`;
      scarf.style.height = `${3 * gateAt.zoom}px`;
    }
    // The baker's chimney smoke, once they are in.
    const smokeShown = story.choice === 'baker'
      && (['lampsLit', 'threeLamps', 'scarf', 'done'].includes(step)
        || (step === 'chosen' && activeMs > CHOSEN_MS * 0.85));
    const thirdFrame = smokeShown ? stage.homeFrame(STORY_TOWN.thirdHome) : null;
    smoke.hidden = !thirdFrame;
    if (thirdFrame) {
      // From the ridge by the peak of the little tent roof, not off
      // its east side over the road.
      smoke.style.left = `${thirdFrame.left + thirdFrame.width * 0.4}px`;
      smoke.style.top = `${thirdFrame.top + thirdFrame.height * 0.18}px`;
    }
    // The broken house's press target over its picture on the map, and
    // the empty plot's over its tile.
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
    const plotAt = stage.project(STORY_TOWN.wellPlot);
    wellPlot.hidden = !['wellPlot', 'well'].includes(step) || !plotAt;
    if (plotAt) {
      const z = plotAt.zoom;
      wellPlot.style.left = `${plotAt.x - 26 * z}px`;
      wellPlot.style.top = `${plotAt.y - 13 * z}px`;
      wellPlot.style.width = `${52 * z}px`;
      wellPlot.style.height = `${26 * z}px`;
      wellButton.style.left = `${plotAt.x}px`;
      wellButton.style.top = `${plotAt.y - 30 * z}px`;
    }
    // Dim everything but the protagonist: a pool of light on them, the
    // rest of the town under a veil — dusk-dark in the evening acts,
    // lighter in the morning. At the end the lamps shine together.
    const spots = [];
    const spot = (tile, radius) => {
      const at = stage.project(tile);
      if (at) spots.push({ x: at.x, y: at.y - 10 * at.zoom, radius: radius * at.zoom });
    };
    if (hero === 'veteran') spot(VETERAN_AT, 62);
    if (hero === 'grandmother') spot(pair, 62);
    if (hero === 'granddaughter') spot(runnerTile, 62);
    if (hero === 'brokenHouse') spot(STORY_TOWN.brokenHome, 74);
    if (hero === 'wellPlot') spot(STORY_TOWN.wellPlot, 66);
    if (hero === 'families' && step === 'families') spot([15.6, 6], 96);
    if (hero === 'families' && step === 'chosen') spot(familyAt(story.choice), 74);
    if (hero === 'lamps') spot([8, 5], 132); // all three lit windows together
    if (hero === 'scarf' || step === 'done') spot(STORY_TOWN.gate, 96);
    dim.hidden = step === 'black' || !spots.length;
    if (spots.length) {
      const veil = storyTimeOfDay(step) === 'morning' ? 0.3 : 0.52;
      dim.style.background = spots.map(({ x, y, radius }) =>
        `radial-gradient(circle ${radius}px at ${x}px ${y}px, transparent 0, transparent 58%, rgba(16,12,28,${veil}) 100%)`
      ).join(', ');
    }
    // The arrow sits over the protagonist's head — the person's head,
    // the house's roof, the empty plot, or between the two families.
    // Over the veteran it stands aside, so it never covers his window.
    const arrowAt = hero === 'veteran' && veteranAt
      ? { x: veteranAt.x + 10 * veteranAt.zoom, y: veteranAt.y - PERSON.anchorY * veteranAt.zoom - 4 }
      : hero === 'grandmother' && pairAtScreen
        ? { x: pairAtScreen.x, y: pairAtScreen.y - PERSON.anchorY * pairAtScreen.zoom }
        : hero === 'brokenHouse' && houseFrame
          ? { x: houseFrame.left + houseFrame.width / 2, y: houseFrame.top }
          : hero === 'wellPlot' && plotAt
            ? { x: plotAt.x, y: plotAt.y - 14 * plotAt.zoom }
            : hero === 'families' && step === 'families' && !looking
              ? (() => { const at = stage.project([15.6, 6]); return at && { x: at.x, y: at.y - PERSON.anchorY * at.zoom }; })()
              : null;
    arrow.hidden = !arrowAt || ['veteran', 'repairing', 'walking', 'lit', 'lamps',
      'twoLamps', 'digging', 'fetching', 'gateNews', 'chosen', 'lampsLit', 'threeLamps', 'scarf', 'done'].includes(step);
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
    counts.textContent = `${t('denarii')} ${story.denarii} · ${t('population')} ${story.population}`
      + (storyShowsFood(step) ? ` · ${fill('storyFood', { months: story.foodMonths })}` : '');
    black.hidden = step !== 'black';
    blackLine.textContent = t('storyBlack');
    blackHint.textContent = t('storyTapContinue');
    veteran.disabled = step !== 'empty';
    veteran.setAttribute('aria-label', t('storyTapVeteran'));
    grandmother.disabled = !['gate', 'morning'].includes(step);
    grandmother.setAttribute('aria-label', t('storyTapGrandmother'));
    brokenHouse.disabled = step !== 'house';
    brokenHouse.setAttribute('aria-label', t('storyTapHouse'));
    repairButton.hidden = step !== 'repair';
    repairButton.textContent = fill('storyRepair', { cost: STORY_REPAIR_COST });
    wellPlot.disabled = step !== 'wellPlot';
    wellPlot.setAttribute('aria-label', t('storyTapWellPlot'));
    wellButton.hidden = step !== 'well';
    wellButton.textContent = fill('storyWell', { cost: STORY_WELL_COST });
    for (const who of Object.keys(families)) {
      families[who].box.disabled = step !== 'families';
      families[who].box.setAttribute('aria-label', t(who === 'baker' ? 'storyTapBaker' : 'storyTapMason'));
    }
    const lines = {
      veteran: ['storySpeakerVeteran', t('storyVeteran')],
      gate: ['storySpeakerGrandmother', t('storyGrandmother')],
      lit: ['storySpeakerChild', t('storyChild')],
      twoLamps: ['storySpeakerVeteran', t('storyTwoLamps')],
      morning: ['storySpeakerGrandmother', t('storyMorning')],
      gateNews: ['storySpeakerVeteran', t('storyGateNews')],
      threeLamps: ['storySpeakerVeteran', t('storyThreeLamps')],
      done: [null, t('storyMore')]
    };
    if (step === 'families' && looking) {
      lines.families = [looking === 'baker' ? 'storySpeakerBaker' : 'storySpeakerMason',
        t(looking === 'baker' ? 'storyBaker' : 'storyMason')];
    }
    const [who, said] = lines[step] ?? [null, ''];
    speaker.textContent = who ? t(who) : '';
    speaker.hidden = !who;
    line.textContent = said;
    const hearing = step === 'families' && looking;
    detail.hidden = !hearing;
    if (hearing) {
      gain.textContent = t(looking === 'baker' ? 'storyBakerGain' : 'storyMasonGain');
      loss.textContent = t(looking === 'baker' ? 'storyBakerLoss' : 'storyMasonLoss');
    }
    words.hidden = !said;
    words.classList.toggle('pressable',
      ['lit', 'twoLamps', 'morning', 'gateNews', 'threeLamps'].includes(step));
    yesButton.hidden = step !== 'veteran';
    yesButton.textContent = t('storyYes');
    keepButton.hidden = !hearing;
    keepButton.textContent = t('storyKeep');
    ending.hidden = step !== 'done';
    againButton.textContent = t(againSure ? 'storyAgainSure' : 'storyAgain');
    titleButton.textContent = t('storyBackTitle');
    freeButton.textContent = t('openFree');
    place();
  }

  // Scenes that play themselves, and the waiting that does not: at the
  // gate, and before the two families, nothing advances until the
  // player presses.
  function tick(now) {
    if (!open) return;
    if (lastTick !== null && !paused) {
      activeMs += now - lastTick;
      if (story.step === 'repairing' && activeMs >= REPAIR_MS * 0.6) stage.mend(); // the roof comes back over the work
      if (story.step === 'repairing' && activeMs >= REPAIR_MS) press('repaired')();
      else if (story.step === 'walking' && activeMs >= WALK_MS) press('arrived')();
      else if (story.step === 'lamps' && activeMs >= LAMPS_MS) press('next')();
      else if (story.step === 'digging' && activeMs >= DIG_MS) press('dug')();
      else if (story.step === 'fetching' && activeMs >= FETCH_MS) press('fetched')();
      else if (story.step === 'chosen' && activeMs >= CHOSEN_MS) press('settled')();
      else if (story.step === 'lampsLit' && activeMs >= LAMPS_LIT_MS) press('next')();
      else if (story.step === 'scarf' && activeMs >= SCARF_MS) press('next')();
      else place();
    }
    lastTick = now;
    frame = requestAnimationFrame(tick);
  }

  // From the start again (#202): the kept progress is replaced, the
  // town goes back to the empty evening, and the other family can be
  // kept this time. From the title the story is not open yet, so this
  // only clears the progress and start() opens it.
  function restart() {
    story = newStory();
    looking = null;
    againSure = false;
    activeMs = 0;
    lookedFor = null;
    onChange(story);
    if (!open) return;
    stage.again();
    stage.setTime(story.step);
    render();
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
    again() { restart(); if (!open) this.start(); },
    start() {
      // The story carries on from where it stands — a finished third
      // act included, so the kept family and the scarf are still
      // there — brought up to date first if an older version kept it.
      story = normalizeStory(story);
      looking = null;
      onChange(story);
      stage.enter(story.step, story.choice);
      stage.setTime(story.step);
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
