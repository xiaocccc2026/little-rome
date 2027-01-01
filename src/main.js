import { adviceFor, advanceGoals, currentGoal, foodWarning } from './guidance.js';
import { foodRunsOutSoon } from './food-supply.js';
import { GROW_DAYS, growthStep, homeNeeds, missingServices, surveyHomes } from './housing.js';
import { advanceVillas } from './villa.js';
import { SERVICE_RANGE, homesReached, isServing, rangeOf, tilesOfBuilding, tilesReached } from './services.js';
import { MONTHLY_FOOD_PER_FARM, MONTHLY_FOOD_PER_VEGETABLE_FARM, SECONDS_PER_DAY, buildingOf, createGameState, populationOf, settleCityMonth, immigrationOutlook } from './game-state.js';
import { DRINKS, aqueductArt, aqueductSite, isBesideWater } from './aqueduct.js';
import { createSkyView, loadSky } from './sky-view.js';
import { createCrittersView, loadCritters } from './critters-view.js';
import { createRiverLifeView, loadRiverLife } from './river-life-view.js';
import { createLighthouseView, loadLighthouse } from './lighthouse-view.js';
import { STORY_TOWN, challengeDays, harvestOf, hasWall, scenarioOf } from './scenarios.js';
import { WAREHOUSE_CAPACITY, totalStock, warehouseFillLevel } from './warehouse-stock.js';
import { PILE, advanceWorkshops, daysLeft, handsIn, worksState } from './workshops.js';
import { createWorkshopView } from './workshop-view.js';
import { chainOf, isSite } from './chains.js';
import { DISTRICTS, DISTRICT_KINDS, areasOf, gainOf, isDistrict, isOldWall, newWalls } from './districts.js';
import { chooseImmigrantHome } from './migration.js';
import {
  PALETTE, PIXEL_TILES, SEASON_GROUND, SEASON_LEAVES, TILE_W, TILE_H, recolourPixels,
  anchoredScroll, clampZoom, groundTile, inBoxShadow, inRoundShadow,
  riverKind, snapScroll, snapZoom, stepZoom,
  ROAD_EAST, ROAD_NORTH, ROAD_SOUTH, ROAD_WEST
} from './pixel-art.js';
import {
  CITY_ART, CITY_ART_KEYS, WINTER_ART, EFFECT_ART, GUARDS, TREES, artFor, artHeight, artTiles, footprint, footprintCentre, gardenTiles, halvesOf, houseArt, housePlace, siteArt
} from './city-art.js';
import { advanceEvents, arrivalRate, clockSpeed, festivalOn, growSteps, hasCircus } from './events.js';
import { CIRCUS } from './balance.js';
import { FESTIVAL_NAMES, createEventCard } from './event-card.js';
import { createFestiveView, loadFestive } from './festive-view.js';
import { promiseOf } from './petitions.js';
import { createEventsView } from './events-view.js';
import { storyParams } from './families.js';
import { helpLeft } from './guests.js';
import { isDry, warningsOf } from './stories.js';
import { createStoriesView, startOf, wayOf } from './stories-view.js';
import { dateOf } from './season.js';
import { COVER_WIDTH, createAlbum, drawPhoto, photoArea, takePhoto } from './album.js';
import { MAX_IMPORT, createPlaces, lastPlayed, placeOf, slotsOf } from './places.js';
import { takeCheer } from './city-rating.js';
import { createRatingSheet } from './rating-sheet.js';
import { createCityHallSheet, senateLine } from './cityhall-sheet.js';
import { guildDay } from './guild.js';
import { beginCity } from './difficulty.js';
import { createStartSheet } from './start-sheet.js';
import { createPlacesSheet } from './places-sheet.js';
import { canShareCode, decodeCity, encodeCity } from './city-code.js';
import { createTitleView, freePlace } from './title-view.js';
import { createStoryView } from './story-view.js';
import { STORY_FAMILY_SIZE, storyBegun, storyTimeOfDay, storyTown } from './story.js';
import { startChronicle, writeIssue } from './chronicle.js';
import { takeBadges } from './codex.js';
import { advanceRecord } from './record.js';
import { CARD_NIGHT, cardArea, cardFrame, fileName } from './postcard.js';
import { createPostcardSheet } from './postcard-sheet.js';
import { SKY, litHomes, weatherOn } from './sky.js';
import { createCodexSheet } from './codex-sheet.js';
import { writeDiary } from './diary.js';
import { createDiarySheet } from './diary-sheet.js';
import { SIGNS, createInfoView } from './info-view.js';
import { createDetailCard } from './details-view.js';
import { wayToMend } from './details.js';
import { createAlbumSheet, createNewsSheet } from './chronicle-view.js';
import { recordMonth, startYearbook } from './yearbook.js';
import { createYearView } from './year-view.js';
import { homeText, personText } from './people-talk.js';
import { citizenOf, citizens } from './townspeople.js';
import { PEOPLE, WALK_FRAMES, facingFor, frameOf, walkFrame } from './people-art.js';
import { CARTS, RECRUITER_ROUTES, STROLLERS, cartLook, cartRoute, routeTiles } from './street-life.js';
import {
  ORDER_COSTS, ORDER_KINDS, ORDER_SPECS, BUILDER_RATE, CITY_ENTRY, FARM_KIND, advanceProject, completeProject, costOf, isInsideWalls, orderChoices, placeOrder, planAt, planOrder, reachableRoads, roadKeysOf, waitsForMoney
} from './orders.js';
import { clearingFor, orderOf, planDemolish, thingOn } from './demolish.js';
import { moveBuilding, moveLine, movePreview, pickForMove, tapForMove, whyNotMove } from './move.js';
import { createUndo } from './undo.js';
import { createUndoView } from './undo-view.js';
import { loadDecor, createDecorView, PAVING } from './decor-view.js';
import { createDecorBar } from './decor-bar.js';
import { canDraw, draw, orderBlueprint, pieceAt, readBlueprint, sumUp } from './blueprint.js';
import { createBlueprintView } from './blueprint-view.js';
import { noteBuilt, recentIsGoal, recentRow, togglePin } from './recent.js';
import { createFindOrderView } from './find-order-view.js';
import { createRecentView } from './recent-view.js';
import { createEndingView } from './ending-view.js';
import { advanceTitle, nextRecord, nextTitleAt, takeEnding, titleOf } from './titles.js';
import { keepForOffline, offerInstall, watchForUpdate } from './offline.js';
import { EVERYONE, VISITOR_ROUTES, advanceVisitors, meetVisitor, statueWaits, veteranPost, visitorsHere } from './visitors.js';
import { cartHasLoad, settleShip } from './harbour.js';
import { openRoute, paveRoute, settleRoutes, toggleRoute } from './neighbours.js';
import { createHarbourView } from './harbour-view.js';
import { createTradeSheet } from './trade-sheet.js';
import { restoreCity, saveSnapshot, serializeCity } from './city-save.js';
import { SAVE_SCHEMA_VERSION, createSaveStore } from './save.js';
import { counted, translations, unwalled, withCommas } from './i18n.js';
import { tuneFor } from './event-tunes.js';
import { createSound } from './sound.js';
import { createVolumeView, volumesFrom } from './volume-view.js';
import { SEEN_MODES, shouldShowSeen } from './seen-sounds.js';
import { createSeenSounds } from './seen-sounds-view.js';
import { createPerf } from './perf.js';
import { paceFor, setPace } from './pace.js';
import { createSettings } from './settings.js';
import { createSettingsSheet } from './settings-view.js';
import { watchSheets } from './sheet-focus.js';
import { openingTutorial } from './tutorial.js';
import { createTutorial } from './tutorial-view.js';
import { createGround, groundScreen, paletteNumbers, readPixels } from './ground-paint.js';

const paletteColor = (key) => parseInt(PALETTE[key].slice(1), 16);

const APP_VERSION = '0.4.1';
const LABEL_DEPTH = 100000;
const SKY_DEPTH = LABEL_DEPTH - 100; // the night (#70), over the map and under the words
const LABEL_FONT = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", "Hiragino Sans", sans-serif';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const settings = createSettings({ storage: () => window.localStorage, languages: navigator.languages, calm });
let activeLocale = settings.get('locale');
const loading = document.getElementById('loading');
// Every new city gets dice of its own (#44); a saved one keeps them.
const newCity = (start) => {
  const fresh = beginCity(start); // (#126)
  fresh.events.seed = Math.floor(Math.random() * 2 ** 31);
  startChronicle(fresh, Date.now());
  startYearbook(fresh);
  return fresh;
};
const city = newCity();
const shelfRoom = () => WAREHOUSE_CAPACITY * scenarioOf(city).shelves;
window.__littleRome = city;
// ?perf=1 shows how smoothly the game runs (#46).
const perf = createPerf(new URLSearchParams(location.search).get('perf') === '1');

const groundTiles = new Map(); // tile pictures as palette numbers, read once
let currentSeason = 'spring';
function updateSeasonState() {
  currentSeason = dateOf(city.gameDay).season;
}

const speedInput = document.getElementById('speed');
const pauseButton = document.getElementById('pause');
const saveButton = document.getElementById('save');
const loadButton = document.getElementById('load');
const languageInput = document.getElementById('language');
const languageLabel = document.getElementById('language-label');
const speedLabel = document.getElementById('speed-label');
const versionLabel = document.getElementById('version');
const app = document.getElementById('app');
const panelToggle = document.getElementById('panel-toggle');
const panelClose = document.getElementById('panel-close');
const appreciationButton = document.getElementById('appreciation');
const appreciationExit = document.getElementById('appreciation-exit');
const sound = createSound({ volumes: volumesFrom(settings) }); // (#71)
// Pictures for sounds (#155), placed by the scene once it stands.
const seenSounds = createSeenSounds({
  box: document.getElementById('seen-sounds'),
  live: document.getElementById('seen-live'), alert: document.getElementById('seen-alert'),
  t: (key) => t(key), calm,
  project: (tile) => sceneView?.screenOf(tile) ?? null,
  safe: () => {
    const top = document.getElementById('topbar').getBoundingClientRect().bottom + 30;
    const goal = document.getElementById('goal-bar');
    const bottom = Math.min(messageBar.getBoundingClientRect().top, goal.hidden ? Infinity : goal.getBoundingClientRect().top) - 30;
    return { left: 30, top, right: innerWidth - 30, bottom: Math.max(top, bottom) };
  },
  onGo: ([x, y]) => sceneView?.lookAt(x, y)
});
const playSeen = (name, tile = null) => {
  sound.play(name);
  if (shouldShowSeen(settings.get('seenSounds'), settings.get('effects'))) seenSounds.show(name, tile);
};
const messageBar = document.getElementById('message-bar');
const updateButton = document.getElementById('update');
const installButton = document.getElementById('install');
const installSteps = document.getElementById('install-steps');
const messageText = document.getElementById('message-text');
// Long news or a long goal takes two lines on a phone: what stands above
// them moves up.
for (const [name, bar] of [['--message', messageBar], ['--goal', document.getElementById('goal-bar')]]) {
  new ResizeObserver(() => document.documentElement.style.setProperty(name, `${bar.offsetHeight}px`)).observe(bar);
}
const ordersTab = document.getElementById('orders-tab');
const advisorsTab = document.getElementById('advisors-tab');
const ordersSection = document.getElementById('orders-section');
const advisorsSection = document.getElementById('advisors-section');
const t = (key) => {
  const text = translations[activeLocale][key];
  return hasWall(city) || !text ? text : unwalled(activeLocale, text);
};
// Bigger words everywhere, on the map too (#127).
const labelSize = () => (settings.get('bigText') ? '18px' : '14px');
const applyTextSize = () => document.documentElement.classList.toggle('big-text', settings.get('bigText'));
applyTextSize();
let landmarkLabels = [];
let roadSign = null; // "Road to Rome", always there except when admiring the city
let detailLabels = [];
let detailLabelsVisible = settings.get('labels');
const detailLabelsButton = document.getElementById('detail-labels');
function applyLabelVisibility() {
  const appreciating = app.classList.contains('appreciation') || app.classList.contains('ending') || storyView?.isOpen;
  detailLabels.forEach((label) => label.setVisible(detailLabelsVisible && !appreciating));
  landmarkLabels.forEach(({ text }) => text.setVisible(detailLabelsVisible && !appreciating && hasWall(city)));
  roadSign?.setVisible(!appreciating);
  if (appreciating) sceneView?.select(null);
  detailLabelsButton.textContent = t(detailLabelsVisible ? 'labelsOn' : 'labelsOff');
  detailLabelsButton.setAttribute('aria-pressed', String(detailLabelsVisible));
}
detailLabelsButton.addEventListener('click', () => {
  detailLabelsVisible = !detailLabelsVisible;
  settings.set({ labels: detailLabelsVisible });
  applyLabelVisibility();
});
// Nights and weather can each be turned off (#70), words made bigger and the
// battery spared (#127).
const skyButtons = ['night', 'weather', 'bigText', 'saver'].map((name) => ({ name, button: document.getElementById(name) }));
function renderSkyButtons() {
  for (const { name, button } of skyButtons) {
    button.textContent = t(`${name}${settings.get(name) ? 'On' : 'Off'}`);
    button.setAttribute('aria-pressed', String(settings.get(name)));
  }
}
skyButtons.forEach(({ name, button }) => button.addEventListener('click', () => {
  settings.set({ [name]: !settings.get(name) });
  renderSkyButtons();
  if (name === 'bigText') {
    applyTextSize();
    sceneView?.resizeLabels();
  }
  if (name === 'saver') sceneView?.savePower();
}));
const seenModeButton = document.getElementById('seen-sounds-mode');
function renderSeenMode() { seenModeButton.textContent = t(`seenSounds_${settings.get('seenSounds')}`); }
seenModeButton.addEventListener('click', () => {
  const modes = SEEN_MODES;
  settings.set({ seenSounds: modes[(modes.indexOf(settings.get('seenSounds')) + 1) % modes.length] });
  renderSeenMode();
});
let refreshSimulationLabels = () => {};

function formatDate() {
  const month = Math.floor(((city.gameDay - 1) % 360) / 30) + 1;
  const day = ((city.gameDay - 1) % 30) + 1;
  const year = 753 + Math.floor((city.gameDay - 1) / 360);
  if (activeLocale === 'en') return `${day} / ${month} / ${year} AUC`;
  if (activeLocale === 'ja') return `${year}年 ${month}月 ${day}日`;
  return `建城第 ${year - 752} 年 ${month}月 ${day}日`;
}

// "Year 1, month 3" for the paper: month 0 is the first.
const monthText = (month) => fill('newsMonth', {
  year: Math.floor(month / 12) + (activeLocale === 'zh-TW' ? 1 : 753), month: month % 12 + 1
});
const photoCaption = ({ day, population }) => fill('photoCaption', {
  year: Math.floor((day - 1) / 360) + (activeLocale === 'zh-TW' ? 1 : 753), season: t(dateOf(day).season), population: population.toLocaleString('en-US')
});

// The page of people the player has noticed (#56).
const peopleMet = () => EVERYONE.map((id) => {
  const day = city.visitors.met[id];
  const left = helpLeft(city, id); // (#114)
  return day === undefined
    ? { picture: `assets/ui/portrait-${id}-unknown.png?v=${APP_VERSION}`, name: t('visitorUnknown'), words: '' }
    : { picture: `assets/ui/portrait-${id}.png?v=${APP_VERSION}`, name: `${t(`visitor_${id}`)} · ${monthText(Math.floor((day - 1) / 30))}`, words: `${t(`visitorSays_${id}`)}${left ? `\n${fill(`help_${id}`, { days: left })}` : ''}` };
});

const fill = (key, params) => counted(activeLocale, t(key).replace(/\{(\w+)\}/g, (_, name) => withCommas(name, params[name])));
const citizenName = (index) => citizens()[index].name[activeLocale];
let messageAt = 0;
function showMessage(key, params = {}) {
  messageAt = performance.now();
  messageText.textContent = fill(key, params);
}

// Small news must not push out something the player just did, but newer
// news replaces older.
function showNews(key, params) {
  const saidAt = messageAt;
  if (performance.now() - saidAt <= 6000) return;
  showMessage(key, params);
  messageAt = saidAt;
}

// The goal strip and the advisor (#8, src/guidance.js).
const goalBar = document.getElementById('goal-bar');
const romeBar = document.getElementById('rome-bar');
const advisorOrder = document.getElementById('advisor-order');
function renderGuidance() {
  const goal = currentGoal(city);
  const record = goal ? null : nextRecord(city);
  const promise = promiseOf(city);
  const ahead = warningsOf(city); // (#115)
  goalBar.hidden = !goal && !record && !promise && !ahead.length;
  goalBar.textContent = record ? fill('record', record) : '';
  if (goal) {
    const [now, target] = goal.progress(city);
    goalBar.textContent = fill('goal', { goal: t(`goal_${goal.id}`), now, target });
  }
  // What was promised to someone, and how long there still is (#74).
  if (promise) {
    const line = document.createElement('small');
    line.textContent = fill('promise', { name: citizenName(promise.person), what: t(`promise_${promise.id}`), days: promise.days });
    goalBar.append(line);
  }
  for (const { key, days } of ahead) goalBar.append(Object.assign(document.createElement('small'), { textContent: fill(key, { days }) }));
  // How long the badge of a challenge can still be won (#126).
  const left = challengeDays(city);
  if (left !== null) {
    const line = document.createElement('small');
    line.textContent = left >= 0 ? fill('challengeLeft', { days: left }) : t('challengeLate');
    goalBar.append(line);
  }
  const rome = senateLine(city, { t, fill }); // (#116)
  // Food first: the letter also waits in the city hall (#179).
  const hunger = foodWarning(city);
  romeBar.hidden = !hunger && !rome;
  romeBar.classList.toggle('hunger', Boolean(hunger));
  romeBar.textContent = hunger
    ? fill(hunger.key, { count: hunger.months, amount: hunger.buy })
      + (city.speedScale > 1 && foodRunsOutSoon(city) ? ` · ${t('foodSlow')}` : '')
    : rome ?? '';
  renderAdvice();
}

// Working out the advice takes a while in a large city, so only for someone
// who is looking at it.
function renderAdvice() {
  if (advisorsSection.hidden || app.classList.contains('panel-collapsed')) return;
  const { key, params, order: kind, turn, demolish: clearing, trade, route, guild } = perf.time('advisor', () => adviceFor(city));
  document.getElementById('advisor-message').textContent = fill(`advice_${key}`, {
    ...params, rating: t(`rating_${params.rating}`), good: t(`good_${params.good}`), order: t(params.building), building: t(`label_${params.building}`),
    craft: params.craft ? t(`craft_${params.craft}`) : ''
  });
  advisorOrder.hidden = !kind && !clearing && !trade && !route && !guild;
  advisorOrder.dataset.route = route ?? ''; // which neighbour (#106)
  advisorOrder.dataset.guild = guild ?? ''; // the craft to learn (#150)
  advisorOrder.dataset.trade = trade ? JSON.stringify(trade) : ''; // what to buy (#45)
  // Which houses to clear for a building with no plot (#41).
  advisorOrder.dataset.clearing = clearing ? JSON.stringify(clearing) : '';
  advisorOrder.dataset.kind = kind ?? '';
  // A road suggestion names the exact run that opens ground (#1).
  advisorOrder.dataset.turn = turn ?? 0;
  if (kind) advisorOrder.textContent = fill('adviceOrder', { order: t(kind), cost: ORDER_COSTS[kind] });
  else if (clearing) advisorOrder.textContent = t('adviceClear');
  else if (route) advisorOrder.textContent = t('adviceRoute');
  else if (trade) advisorOrder.textContent = fill(trade.sell ? 'adviceSell' : 'adviceTrade', { ...trade, good: t(`good_${trade.good}`) });
  else if (guild) advisorOrder.textContent = t('adviceGuildOrder');
}

function checkGoals() {
  checkBadges(); // a goal has the last word
  const reached = advanceGoals(city);
  if (reached.length) {
    showMessage('goalReached', { goal: t(`goal_${reached.at(-1)}`) });
    sound.play('goal');
  }
  const title = advanceTitle(city);
  const next = nextTitleAt(city);
  if (title) endingView.celebrate(title, next && t(`goal_people${next}`), t(`titleTop_${city.scenario}`));
  const mark = title ? null : takeCheer(city); // one card at a time (#72)
  if (mark) endingView.cheer(t(`cheer${mark}`), t(`cheerText${mark}`));
  const facts = takeEnding(city);
  if (!facts) return;
  settings.set({ legacy: 'ready' }); // for the next city (#126)
  checkBadges(); // a challenge is won with its ending, and the player may leave at once
  autosave(); // seen once, even if the page closes now
  endOrder();
  tradeSheet.close();
  endingView.open({ ...facts, start: city.scenario, title: titleOf(city) });
}

// A new title, and the ending (#45).
const endingView = createEndingView({
  card: document.getElementById('title-card'), screen: document.getElementById('ending'), t, fill,
  onOpen: () => showWholeCity(true),
  onClose: () => {
    showWholeCity(false);
    panelToggle.focus();
  },
  onRestart: () => startOver()
});
function showWholeCity(on) {
  app.classList.toggle('ending', on);
  applyLabelVisibility();
  sceneView?.panorama(on);
}

function renderStats() {
  renderGuidance();
  tradeSheet.render();
  cityHallSheet.render();
  cityHallButton.classList.toggle('new', Boolean(city.senate.letter));
  eventCard.render();
  undoView.render();
  recentView.render();
  renderBlueprintBar();
  document.getElementById('order-statue').hidden = !statueWaits(city); // the poet's gift (#56)
  document.getElementById('budget-value').textContent = city.denarii.toLocaleString(activeLocale);
  document.getElementById('population-value').textContent = city.population.toLocaleString(activeLocale);
  document.getElementById('date-value').textContent = formatDate();
  document.getElementById('title-value').textContent = t(`title_${titleOf(city)}`);
  const seasonName = t(currentSeason);
  const festival = document.createElement('span');
  festival.className = 'festival';
  const held = festivalOn(city);
  sound.setMood({ season: currentSeason, festival: Boolean(held) });
  if (held) festival.textContent = ` · ${t(FESTIVAL_NAMES[held.id])}`;
  document.getElementById('season-value').replaceChildren(seasonName, festival);
}

// What to sell to and buy from the merchant ship (#42).
const tradeButton = document.getElementById('trade');
const tradeSheet = createTradeSheet({
  sheet: document.getElementById('trade-sheet'), city, t, fill, onChange: () => autosave(),
  onPave: (id) => {
    if (paveRoute(city, id)) showMessage('routePaved', { town: t(`town_${id}`) });
    renderStats();
    autosave();
  },
  onRoute: (id) => {
    if (openRoute(city, id)) showMessage('routeOpened', { town: t(`town_${id}`) });
    else toggleRoute(city, id);
    renderStats();
    autosave();
  }
});
function openTrade(route = null) {
  clearTheView();
  tradeSheet.open(route);
}
tradeButton.addEventListener('click', () => openTrade());

// The four ratings (#72).
const ratingsButton = document.getElementById('ratings');
const ratingSheet = createRatingSheet({
  sheet: document.getElementById('rating-sheet'), city, t, fill, nameOf: (kind) => t(`label_${kind}`),
  onOpen: () => clearTheView(), onBuild: ({ order: kind, turn }) => startOrder(kind, turn)
});
ratingsButton.addEventListener('click', () => ratingSheet.open());

// The Senate's letters and the three policies (#116).
const cityHallButton = document.getElementById('cityhall');
const cityHallSheet = createCityHallSheet({
  sheet: document.getElementById('cityhall-sheet'), city, t, fill, onOpen: () => clearTheView(),
  onChange: (key, params) => {
    showMessage(key, params);
    if (key === 'senateKept') sound.play('goal');
    renderStats();
    refreshSimulationLabels();
    autosave();
  }
});
cityHallButton.addEventListener('click', () => cityHallSheet.open());
romeBar.addEventListener('click', () => {
  const hunger = foodWarning(city);
  if (!hunger) return cityHallSheet.open();
  if (!hunger.buy) {
    setPanelTab('advisors');
    if (app.classList.contains('panel-collapsed')) panelToggle.click();
    return undefined;
  }
  Object.assign(city.harbour.orders.wheat, { on: true, amount: hunger.buy });
  city.harbour.autoWheat = true; // and from now on by itself (#179)
  openTrade(); // what the ship brings now, and the way to change it
  renderStats();
  autosave();
  return undefined;
});

// "Rome Today" each month and a picture of the city each season (#55).
const newsSheet = createNewsSheet({
  sheet: document.getElementById('news-sheet'), button: document.getElementById('news'),
  city, t, fill, dateText: monthText, wordsFor: (params) => storyParams(params, { t, locale: activeLocale }), onOpen: () => clearTheView(),
  read: () => settings.get('newsRead'), onRead: (newsRead) => settings.set({ newsRead })
});
const albumButton = document.getElementById('album');
const saveStore = createSaveStore({ appVersion: APP_VERSION });
let place = 0; // which of the three cities is open (#69)
const album = createAlbum(saveStore.photos, () => place);
const places = createPlaces({
  store: saveStore, album, restore: restoreCity, appVersion: APP_VERSION,
  // Another page plays on from here: save once more, then stand still.
  onAsked: () => {
    const saving = autosaveOn && !elsewhere ? saveCity('auto') : Promise.resolve();
    standStill();
    return saving;
  },
  onLost: () => standStill()
});
const albumSheet = createAlbumSheet({
  sheet: document.getElementById('album-sheet'), album, t, fill, caption: photoCaption, onOpen: () => clearTheView()
});
albumButton.addEventListener('click', () => {
  albumSheet.open().catch((error) => console.warn('Could not open the album:', error));
});

// How each year went (#129).
const yearText = (year) => fill('yearName', { year: year + (activeLocale === 'zh-TW' ? 0 : 752) });
const yearView = createYearView({
  sheet: document.getElementById('year-sheet'), button: document.getElementById('year-report'), toggle: panelToggle,
  city, t, fill, yearText, onOpen: () => clearTheView()
});

// Taking the last order back (#129).
const undo = createUndo(city);
const recentView = createRecentView({
  row: document.getElementById('recent-orders'), heading: document.getElementById('recent-heading'), t, fill,
  kinds: () => recentRow(settings.get('recent'), currentGoal(city)?.order, ORDER_SPECS, settings.get('pinned')),
  pinned: () => settings.get('pinned'),
  headingKey: () => (recentIsGoal(settings.get('recent'), ORDER_SPECS, settings.get('pinned')) ? 'goalBuilt' : 'recentBuilt'),
  costOf: (kind) => (ORDER_SPECS[kind].tiles ? ORDER_COSTS[kind] : null), onPick: (kind) => (planning ? pickPlanKind(kind) : startOrder(kind)),
  onPin: (kind) => {
    const pinned = togglePin(settings.get('pinned'), kind, ORDER_SPECS);
    settings.set({ pinned });
    showMessage(pinned.includes(kind) ? 'pinnedOrder' : 'unpinnedOrder', { thing: t(`label_${kind}`) });
    recentView.render(true);
  }
});
const undoView = createUndoView({
  button: document.getElementById('undo'), undo, t, fill, nameOf, say: showMessage,
  onUndone: ({ kind, params: { things }, tiles, oldTiles }) => {
    endOrder();
    if (kind === 'order') sceneView.showDemolished(things, { tiles });
    else sceneView.showAgain(things, tiles, oldTiles);
    if (kind === 'order') blueprintWaiting.clear();
    refreshBlueprint();
    sound.play('confirm');
    renderStats();
    autosave();
  }
});

// Buildings, people and badges (#75).
const codexSheet = createCodexSheet({
  sheet: document.getElementById('codex-sheet'), buttons: [document.getElementById('codex'), panelToggle], city, t, fill,
  people: peopleMet, badges: () => settings.get('badges'), isNew: () => settings.get('badgesNew'),
  onSeen: () => settings.set({ badgesNew: false }), onOpen: () => clearTheView(),
  dateText: (at) => new Date(at).toLocaleDateString(activeLocale)
});
document.getElementById('codex').addEventListener('click', () => codexSheet.open());
// What happened to the one the camera follows (#160).
const diarySheet = createDiarySheet({
  sheet: document.getElementById('diary-sheet'), button: document.getElementById('diary-open'), city, t, fill,
  locale: () => activeLocale, dateText: monthText, onOpen: () => clearTheView()
});
function checkBadges() {
  const { fresh, badges } = takeBadges(settings.get('badges'), city);
  if (!fresh.length) return;
  settings.set({ badges, badgesNew: true });
  if (fresh.length === 1) showMessage('badgeWon', { badge: t(`badge_${fresh[0]}`) });
  else showMessage('badgesWon', { count: fresh.length });
  codexSheet.render();
}

// Language, sound, labels, starting over (#68).
const settingsSheet = createSettingsSheet({
  sheet: document.getElementById('settings-sheet'), button: document.getElementById('settings'), t,
  onOpen: () => clearTheView(),
  onReplay: () => {
    endOrder();
    clearTheView();
    setPanelTab('orders');
    tutorial.replay();
  }
});

// The info map and what a tap on a building tells (#128).
const buildingName = (kind) => t(`label_${kind}`) ?? t({ 'wheat-farm': 'label_farm' }[kind] ?? kind);
const infoView = createInfoView({
  button: document.getElementById('info'), bar: document.getElementById('info-bar'), city, t, fill, nameOf: buildingName,
  onOpen: () => clearTheView(), onChange: (map) => sceneView?.showInfo(map),
  onBuild: ({ order: kind, turn }) => startOrder(kind, turn)
});
const detailCard = createDetailCard({
  card: document.getElementById('detail-card'), city, t, fill, nameOf: buildingName, onClose: () => sceneView?.select(null),
  canMove: (thing) => !whyNotMove(city, thing), onMove: (thing) => startMove(thing),
  onBless: ({ god, days, cost }) => {
    showMessage('blessingGiven', { god: t(`god_${god}`), days, cost });
    sound.play('goal');
    renderStats();
    autosave();
  },
  onAct: (act) => {
    if (act.trade) {
      openTrade();
      return;
    }
    const { order: kind, turn, at, tooFar } = wayToMend(city, act);
    if (at) startOrderAt(kind, at);
    else startOrder(kind, turn);
    if (tooFar && order) showMessage('detailTooFar');
  }
});

// Festivals, firewood, fires: one question at a time (#44).
const eventCard = createEventCard({
  card: document.getElementById('event-card'), city, t, fill,
  onLook: (x, y) => sceneView?.lookAt(x, y),
  personOf: (index) => {
    const { look } = citizens()[index];
    return { name: citizenName(index), home: homeText(city, citizenOf(city, index).home, { t, fill }), look, ...frameOf(look) };
  },
  onAnswer: ({ type, id, cost, income, person }) => {
    if (income) showMessage('circusFestival', { cost, income }); // (#174)
    else showMessage(`answered_${type}_${id}`, { cost, name: person === undefined ? '' : citizenName(person) });
    renderStats();
    refreshSimulationLabels(); // twelve people may have moved in (#74)
    autosave();
  }
});

function setPanelTab(tab) {
  const showingOrders = tab === 'orders';
  ordersSection.hidden = !showingOrders;
  advisorsSection.hidden = showingOrders;
  ordersTab.setAttribute('aria-selected', String(showingOrders));
  advisorsTab.setAttribute('aria-selected', String(!showingOrders));
  renderAdvice();
}

function setAppreciationMode(enabled) {
  postcardSheet.close();
  if (enabled) {
    endPlanning();
    endOrder();
    closeSheets();
  }
  app.classList.toggle('appreciation', enabled);
  appreciationExit.classList.toggle('visible', enabled);
  appreciationExit.setAttribute('aria-hidden', String(!enabled));
  applyLabelVisibility();
  if (enabled) appreciationExit.focus();
}

function updateLanguage() {
  updateSeasonState();
  document.documentElement.lang = activeLocale;
  document.title = `Little Rome — ${activeLocale === 'zh-TW' ? '羅馬小城' : activeLocale === 'ja' ? '小さなローマ' : 'Isometric City'}`;
  loading.textContent = t('loading');
  pauseButton.textContent = city.paused ? t('resume') : t('pause');
  speedInput.setAttribute('aria-label', t('gameSpeed'));
  speedLabel.textContent = t('speed');
  pauseButton.title = t('pauseKey');
  speedInput.title = t('speedKeys');
  saveButton.textContent = t('save');
  languageLabel.textContent = t('language');
  languageInput.value = activeLocale;
  languageInput.setAttribute('aria-label', t('language'));
  settingsSheet.render();
  renderSkyButtons();
  renderSeenMode();
  tutorial?.render();
  loadButton.textContent = t('load');
  disarmRestart();
  renderOrderBar();
  decorBar.render();
  recentView.render(true);
  findOrderView.refresh();
  document.getElementById('budget-label').textContent = t('denarii');
  document.getElementById('population-label').textContent = t('population');
  document.getElementById('date-label').textContent = t('date');
  document.getElementById('season-label').textContent = t('season');
  document.getElementById('title-label').textContent = t('title');
  endingView.render();
  document.getElementById('panel-title').textContent = t('panel');
  document.getElementById('orders-tab').textContent = t('orders');
  document.getElementById('advisors-tab').textContent = t('advisors');
  document.getElementById('orders-heading').textContent = t('ordersHeading');
  document.getElementById('advisors-heading').textContent = t('advisorHeading');
  document.getElementById('data-heading').textContent = t('data');
  for (const kind of ORDER_KINDS) {
    document.getElementById(`order-${kind}`).textContent = t(isDistrict(kind) ? kind : `label_${kind}`);
  }
  for (const kind of DISTRICT_KINDS) {
    const more = document.createElement('small');
    more.textContent = districtLine(kind);
    document.getElementById(`order-${kind}`).append(more);
  }
  document.getElementById('order-city-wall').hidden = scenarioOf(city).walls;
  document.getElementById('order-theater').hidden = scenarioOf(city).theater; // it has one already (#107)
  orderGroups.forEach((button) => { button.textContent = t(`group_${button.dataset.group}`); });
  demolishButton.textContent = t('demolish');
  moveButton.textContent = t('move');
  renderBlueprintBar();
  tradeButton.textContent = t('trade');
  tradeSheet.render();
  cityHallButton.textContent = t('cityHall');
  ratingsButton.textContent = t('ratings');
  ratingSheet.render();
  document.getElementById('album-label').textContent = t('album');
  newsSheet.render();
  albumSheet.render();
  updateButton.textContent = t('updateReady');
  installButton.textContent = t('install');
  installSteps.textContent = t('installSteps');
  diarySheet.render();
  yearView.render();
  document.getElementById('codex').textContent = t('codex');
  codexSheet.render();
  infoView.render();
  detailCard.render();
  placesButton.textContent = t('places');
  placesSheet.render();
  startSheet.render();
  titleView?.render();
  storyView?.render();
  renderElsewhere();
  panelToggle.textContent = '☰';
  panelToggle.setAttribute('aria-label', app.classList.contains('panel-collapsed') ? t('expand') : t('collapse'));
  panelClose.setAttribute('aria-label', t('close'));
  appreciationButton.textContent = t('appreciation');
  appreciationExit.textContent = t('restore');
  postcardButton.textContent = t('cardMake');
  volumeView.render();
  renderStats();
  versionLabel.textContent = `v${APP_VERSION}`;
  versionLabel.title = t('versionNote');
  versionLabel.setAttribute('aria-label', `${versionLabel.textContent}. ${t('versionNote')}`);
  landmarkLabels.forEach(({ text, key }) => text.setText(t(key)));
  applyLabelVisibility();
  refreshSimulationLabels();
}

speedInput.addEventListener('change', () => {
  city.speedScale = Number(speedInput.value);
});
pauseButton.addEventListener('click', () => {
  city.paused = !city.paused;
  pauseButton.textContent = city.paused ? t('resume') : t('pause');
});
languageInput.addEventListener('change', () => {
  activeLocale = languageInput.value;
  settings.set({ locale: activeLocale });
  updateLanguage();
});

panelToggle.addEventListener('click', () => {
  const collapsed = app.classList.toggle('panel-collapsed');
  panelToggle.setAttribute('aria-expanded', String(!collapsed));
  panelToggle.setAttribute('aria-label', collapsed ? t('expand') : t('collapse'));
  renderAdvice();
});
panelClose.addEventListener('click', () => panelToggle.click());
ordersTab.addEventListener('click', () => { setPanelTab('orders'); findOrderView.refresh(); });
advisorsTab.addEventListener('click', () => setPanelTab('advisors'));

// Orders (#5): the city suggests a spot, the player accepts it, asks for
// another or walks away. The scene draws the preview and the work.
// The orders in four groups, one shown at a time (#52).
const orderGroups = [...document.querySelectorAll('#order-groups button')];
function showGroup(name) {
  orderGroups.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.group === name)));
  document.querySelectorAll('.order-grid').forEach((grid) => { grid.hidden = grid.dataset.group !== name; });
}
const districtLine = (kind) => (city.built[kind] > 0 ? t('districtOpen')
  : kind === 'city-wall' ? fill('wallOffer', { cost: ORDER_COSTS[kind] })
  : fill('districtOffer', { cost: ORDER_COSTS[kind], count: gainOf(kind) }));
const orderBar = document.getElementById('order-bar');
const orderText = document.getElementById('order-text');
const orderConfirm = document.getElementById('order-confirm');
const orderAnother = document.getElementById('order-another');
const orderCancel = document.getElementById('order-cancel');
const demolishButton = document.getElementById('demolish');
const moveButton = document.getElementById('move');
// What the bar is about: { kind, turn, plan, choices } or, when the player
// pointed at a bad spot, { kind, turn, choices, reason, cost }. Taking
// things down (#41): { demolish: true, things, plan }. Moving (#129): see
// pickForMove in src/move.js.
let order = null;
let tutorial = null; // the first steps (#68), once the city is known
let sceneView = null; // { showPreview, startProject, showDemolished, showAgain, select, restart }, set by create()
let sceneGeneration = 0; // counts scene rebuilds, for the story camera (#198)
// Planning (#156): draw a whole district first, order it when ready.
// The pieces themselves live in city.blueprint, so they save with the city.
let planning = false;
let planKind = 'housing'; // what the next tap on the map draws
let planPick = null; // the drawn piece the player tapped, by its place in the list
let blueprintWaiting = new Set(); // pieces ordered already, waiting for their street (#156)

// Flower beds, benches and the like, one tap each (#111).
const decorBar = createDecorBar({
  bar: document.getElementById('decor-bar'), grid: document.querySelector('.order-grid[data-group="decor"]'), city, t, fill,
  onStart: () => {
    endPlanning();
    endOrder();
    clearTheView();
    sceneView?.select(null);
    showMessage('decorHint');
  },
  onChange: (x, y, back) => {
    sceneView.showDecor([[x, y]]);
    sound.play(back ? 'demolish' : 'confirm');
    renderStats();
    autosave();
  },
  onRefuse: (x, y, reason, values) => {
    sceneView.refuseDecor(x, y);
    if (reason === 'noMoney') playSeen('noMoney');
    showMessage(`decorNo_${reason}`, values);
  }
});

// Planning (#156). The bar above the map says how many pieces are drawn,
// what they cost in all and how many the treasury can pay for now.
const blueprintButton = document.getElementById('blueprint');
const blueprintBar = document.getElementById('blueprint-bar');
const blueprintText = document.getElementById('blueprint-text');
const blueprintButtons = Object.fromEntries(['all', 'back', 'clear', 'one', 'remove', 'done']
  .map((name) => [name, document.getElementById(`blueprint-${name}`)]));
const planName = (kind) => t(`label_${kind}`) ?? t(kind);

function renderBlueprintBar() {
  blueprintButton.textContent = t('blueprint');
  blueprintButton.setAttribute('aria-pressed', String(planning));
  blueprintBar.hidden = !planning;
  if (!planning) return;
  const pieces = city.blueprint ?? [];
  const picked = planPick === null ? null : pieces[planPick];
  if (picked) {
    const { plan } = readBlueprint(city, pieces)[planPick];
    blueprintText.textContent = fill('blueprintPiece', {
      thing: planName(picked.kind), cost: plan?.cost ?? costOf(picked.kind, picked.tiles?.length ?? 1)
    });
  } else {
    const sum = sumUp(city, pieces);
    blueprintText.textContent = fill(sum.blocked ? 'blueprintBarBlocked' : 'blueprintBar', sum);
  }
  blueprintButtons.all.textContent = t('blueprintAll');
  blueprintButtons.back.textContent = t('blueprintBack');
  blueprintButtons.clear.textContent = t('blueprintClear');
  blueprintButtons.one.textContent = t('blueprintOne');
  blueprintButtons.remove.textContent = t('blueprintRemove');
  blueprintButtons.done.textContent = t('blueprintDone');
  for (const name of ['all', 'back', 'clear']) blueprintButtons[name].hidden = Boolean(picked);
  for (const name of ['one', 'remove']) blueprintButtons[name].hidden = !picked;
  blueprintButtons.all.disabled = !pieces.length;
  blueprintButtons.back.disabled = !pieces.length;
  blueprintButtons.clear.disabled = !pieces.length;
}
// The paper on the map and the bar, after anything changed.
function refreshBlueprint() {
  sceneView?.showBlueprint();
  renderBlueprintBar();
}
function startPlanning() {
  endOrder();
  decorBar.stop();
  planning = true;
  planPick = null;
  sceneView?.select(null);
  refreshBlueprint();
  showMessage('blueprintHint');
}
function endPlanning() {
  if (!planning) return;
  planning = false;
  planPick = null;
  sceneView?.showPreview(null);
  refreshBlueprint(); // the blueprint stays on the ground, faint
}
function pickPlanKind(kind) {
  if (!canDraw(kind)) {
    showMessage('spot_notDrawn');
    return;
  }
  planKind = kind;
  planPick = null;
  clearTheView(); // on a phone the panel steps aside for the map
  refreshBlueprint();
  showMessage('blueprintDraw', { thing: planName(kind) });
}
// A tap on the map while planning: a drawn piece is picked, free ground
// gets a new piece. Drawing costs nothing and sends no workers.
function tapBlueprint(x, y) {
  const at = pieceAt(city, city.blueprint, x, y);
  if (at >= 0) {
    planPick = at === planPick ? null : at; // tap it again to go back to the whole plan
    sceneView.showPreview(null);
    refreshBlueprint();
    return;
  }
  const drawn = draw(city, city.blueprint, planKind, x, y);
  if (!drawn.pieces) {
    sceneView.showPreview({ kind: planKind, tiles: drawn.tiles ?? [[x, y]], refused: true }, { pan: false });
    showMessage(`spot_${drawn.reason}`, drawn);
    return;
  }
  city.blueprint = drawn.pieces;
  planPick = null;
  sceneView.showPreview(null);
  sound.play('confirm');
  refreshBlueprint();
  autosave();
}
// Order pieces: all of them, or the one picked. Money runs out, the rest
// stays; what waits for its street stays too, and is ordered when the
// street is finished (orderWaitingBlueprint). What no longer fits is
// dropped and said.
function carryOutBlueprint(only = null) {
  const pieces = only === null ? city.blueprint : [city.blueprint[only]];
  if (!pieces.length || !pieces[0]) {
    showMessage('blueprintNothing');
    return;
  }
  const money = city.denarii;
  const { projects, left, waiting, dropped, stopped } = orderBlueprint(city, pieces);
  waiting.forEach((piece) => blueprintWaiting.add(piece));
  city.blueprint = only === null ? left
    : city.blueprint.filter((piece, index) => index !== only || left.includes(piece));
  planPick = null;
  for (const project of projects) {
    sceneView.startProject(project);
    settings.set({ recent: noteBuilt(settings.get('recent'), project.kind, ORDER_SPECS) });
  }
  undo.noteOrders(projects);
  if (stopped === 'noMoney' && !projects.length) playSeen('noMoney'); else sound.play('confirm');
  renderStats();
  refreshBlueprint();
  autosave();
  if (dropped.length) showMessage('blueprintDropped', { thing: planName(dropped[0].piece.kind) });
  else if (stopped === 'noMoney') showMessage('blueprintNoMoney');
  else if (left.length) showMessage('blueprintWaiting', { count: projects.length, cost: money - city.denarii, left: left.length });
  else showMessage('blueprintOrdered', { count: projects.length, cost: money - city.denarii });
}
// A street just finished: what was ordered and waiting for it can be
// ordered now. Pieces only drawn, never ordered, stay on paper.
function orderWaitingBlueprint() {
  const waiting = (city.blueprint ?? []).filter((piece) => blueprintWaiting.has(piece));
  if (!waiting.length) {
    refreshBlueprint();
    return;
  }
  const money = city.denarii;
  const { projects, left, waiting: stillWaiting, dropped } = orderBlueprint(city, waiting);
  blueprintWaiting = new Set(stillWaiting);
  if (!projects.length && !dropped.length) {
    refreshBlueprint();
    return;
  }
  city.blueprint = city.blueprint.filter((piece) => !waiting.includes(piece) || left.includes(piece));
  planPick = null;
  for (const project of projects) sceneView.startProject(project);
  undo.addOrders(projects);
  renderStats();
  refreshBlueprint();
  autosave();
  if (projects.length) {
    showMessage(left.length ? 'blueprintWaiting' : 'blueprintOrdered',
      { count: projects.length, cost: money - city.denarii, left: left.length });
  } else if (dropped.length) showMessage('blueprintDropped', { thing: planName(dropped[0].piece.kind) });
}
blueprintButton.addEventListener('click', () => (planning ? endPlanning() : startPlanning()));
blueprintButtons.all.addEventListener('click', () => carryOutBlueprint());
blueprintButtons.one.addEventListener('click', () => carryOutBlueprint(planPick));
blueprintButtons.back.addEventListener('click', () => {
  city.blueprint = city.blueprint.slice(0, -1);
  planPick = null;
  refreshBlueprint();
  autosave();
});
blueprintButtons.clear.addEventListener('click', () => {
  city.blueprint = [];
  blueprintWaiting.clear();
  planPick = null;
  refreshBlueprint();
  showMessage('blueprintCleared');
  autosave();
});
blueprintButtons.remove.addEventListener('click', () => {
  city.blueprint = city.blueprint.filter((piece, index) => index !== planPick);
  planPick = null;
  refreshBlueprint();
  autosave();
});
blueprintButtons.done.addEventListener('click', endPlanning);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && planning && !document.querySelector('[aria-modal="true"]:not([hidden])')) endPlanning();
});

function nameOf({ type, item }) {
  if (type === 'road') return t('roadPiece');
  if (type === 'aqueduct') return t('label_aqueduct');
  if (type === 'house') return t('house');
  const kind = type === 'site' ? item.kind : orderOf(item);
  return t(`label_${kind}`) ?? t({ housing: 'house', farm: 'wheat-farm' }[kind] ?? kind);
}

function demolishText({ things, plan }) {
  if (!things.length) return t('demolishPick');
  if (plan.reason) return t(`keep_${plan.reason}`);
  const many = things.every(({ type }) => type === 'house') ? 'demolishHouses' : 'demolishMany';
  const lines = [fill(things.length > 1 ? many : things[0].type === 'site' ? (things[0].item.paid ? 'demolishParts' : 'demolishSite') : 'demolishThing',
    { count: things.length, thing: nameOf(things[0]), refund: plan.refund })];
  for (const [key, value] of [['demolishMarble', plan.marble], ['demolishMoving', plan.moving], ['demolishLeaving', plan.leaving], ['demolishJobs', plan.jobs]]) {
    if (value) lines.push(fill(key, plan));
  }
  return lines.join(' · ');
}

const marbleFor = (kind) => (ORDER_SPECS[kind].marble ? ` · ${fill('costMarble', ORDER_SPECS[kind])}` : '');
function orderLine({ kind, plan, reason, ...lacking }) {
  if (reason) return `${t(kind)} · ${fill(`spot_${reason}`, lacking)}`;
  const length = kind === 'road' || kind === 'aqueduct' ? ` · ${fill('roadLength', { count: plan.tiles.length })}` : '';
  const serves = SERVICE_RANGE[kind] ? ` · ${fill('serves', { count: homesReached(city.residences, kind, plan.tiles).length })}` : '';
  if (isDistrict(kind)) return `${t(kind)} · ${districtLine(kind)}`;
  const price = fill(ORDER_SPECS[kind].stages ? 'costStages' : 'cost', { cost: plan.cost });
  const water = kind === 'fountain' ? ` · ${t(isBesideWater(city, plan.tiles) ? 'waterOn' : 'waterOff')}` : '';
  return `${t(kind)}${length} · ${price}${marbleFor(kind)}${water}${serves}`;
}

function renderOrderBar() {
  orderBar.hidden = !order;
  if (!order) return;
  const refused = Boolean(order.reason ?? order.plan?.reason);
  orderText.textContent = order.move ? moveLine(order, { t, fill, nameOf }) : order.demolish ? demolishText(order) : orderLine(order);
  orderBar.classList.toggle('refused', refused);
  orderConfirm.textContent = order.move ? (order.plan ? fill('moveConfirm', order.plan) : t('move')) : t(order.demolish ? 'demolish' : 'orderConfirm');
  orderConfirm.disabled = refused || !order.plan;
  orderAnother.hidden = Boolean(order.demolish || order.move);
  orderAnother.textContent = t('orderAnother');
  orderAnother.disabled = order.choices < 2;
  orderCancel.textContent = t('orderCancel');
}

function endOrder() {
  order = null;
  decorBar.stop();
  sceneView?.showPreview(null);
  renderOrderBar();
}

function refuseOrder(kind, { reason, things, ...lacking }) {
  if (reason === 'noMoney') playSeen('noMoney');
  endOrder();
  if (isDistrict(kind) && reason !== 'noMoney') {
    // Something stands where the wall or the street has to go (#52).
    if (things?.length) startDemolish(things.map(([x, y]) => thingOn(city, x, y)).filter(Boolean));
    if (reason === 'onlyOne') showMessage('districtOnce');
    else if (reason === 'needsWall') showMessage('districtNeedsWall');
    else if (reason === 'needsNorth') showMessage('districtNeedsNorth');
    else showMessage(things?.length ? `advice_${reason}` : `orderNoSpot_${kind}`, { building: t(`label_${kind}`), count: things?.length });
    return;
  }
  if (reason === 'noField') {
    showMessage('noField');
    return;
  }
  // No plot left: show which houses would have to go (#41).
  const clearing = reason === 'noSpot' && clearingFor(city, kind);
  if (clearing) startDemolish(clearing);
  const houses = clearing && clearing.every(({ type }) => type === 'house');
  if (reason === 'noMoney') showMessage('orderNoMoney', lacking);
  else if (reason === 'noMarble') showMessage('orderNoMarble', lacking);
  else if (['onlyOne', 'oneArena', 'oneTheater', 'oneLighthouse', 'oneCircus', 'needsPeople'].includes(reason)) showMessage(`spot_${reason}`, lacking);
  else if (clearing) showMessage(houses ? 'advice_needClearing' : 'advice_needClearingMixed', { order: t(kind), count: clearing.length });
  else showMessage(`orderNoSpot_${kind}`);
}

function suggestSpot(kind, turn) {
  if (!sceneView) return;
  const suggestion = planOrder(city, kind, turn);
  if (!suggestion.plan) {
    refuseOrder(kind, suggestion);
    return;
  }
  order = { kind, turn, ...suggestion };
  sceneView.showPreview(order.plan);
  renderOrderBar();
  showMessage(order.kind === 'city-wall' ? 'wallHint' : isDistrict(order.kind) ? 'districtHint' : 'spotHint');
}

// On a phone the panel covers the map, so step aside for the preview.
function closeSheets() {
  decorBar.stop();
  tradeSheet.close();
  ratingSheet.close();
  cityHallSheet.close();
  newsSheet.close();
  albumSheet.close();
  codexSheet.close();
  diarySheet.close();
  yearView.close();
  startSheet.close();
  placesSheet.close();
  settingsSheet.close();
}
function clearTheView() {
  closeSheets();
  if ((window.innerWidth <= 700 || window.innerHeight <= 500) && !app.classList.contains('panel-collapsed')) panelToggle.click();
}

function startOrder(kind, turn = 0) {
  endPlanning();
  clearTheView();
  suggestSpot(kind, turn);
}

// An order that begins at a tile the game already knows.
function startOrderAt(kind, [x, y]) {
  endPlanning();
  const { plan } = planAt(city, kind, x, y);
  if (!plan || !sceneView) {
    startOrder(kind);
    return;
  }
  clearTheView();
  order = { kind, turn: 0, choices: orderChoices(city, kind).length, plan };
  sceneView.showPreview(plan);
  renderOrderBar();
  showMessage('spotHint');
}

function startDemolish(things = []) {
  if (!sceneView) return;
  endPlanning();
  clearTheView();
  pickForDemolish(things, true);
}

function pickForDemolish(things, pan = false) {
  order = { demolish: true, things, plan: things.length ? planDemolish(city, things) : null };
  sceneView.showPreview(order.plan && { ...order.plan, demolish: true }, { pan });
  renderOrderBar();
}

// Moving a building (#129). `thing` as thingOn gives it, or the building
// itself; with none, the next tap picks it.
function showMove(next, pan = false) {
  order = next;
  sceneView.showPreview(movePreview(order), { pan });
  renderOrderBar();
}
function startMove(thing = null) {
  if (!sceneView) return;
  endPlanning();
  clearTheView();
  showMove(pickForMove(city, thing), true);
  showMessage('moveHint');
}

// A tap on the map while the bar is open moves the order there, or picks
// what to take down. Returns false when there is nothing going on.
function tapWithOrder({ x, y }, thing) {
  if (!order) return false;
  if (order.move) {
    showMove(tapForMove(city, order, { x, y }, thing));
    return true;
  }
  if (order.demolish) {
    const picked = thing ?? thingOn(city, x, y);
    if (picked) pickForDemolish([picked]);
    else if (decorBar.takeBack(x, y)) return true;
    else { pickForDemolish([]); showMessage('keep_nothing'); }
    return true;
  }
  const { kind, turn, choices } = order;
  const { plan, ...refusal } = planAt(city, kind, x, y);
  order = { kind, turn, choices, plan, ...refusal };
  if (plan) tutorial?.note('spot');
  sceneView.showPreview(plan ?? { kind, tiles: refusal.tiles, refused: true }, { pan: false });
  renderOrderBar();
  return true;
}

orderGroups.forEach((button) => button.addEventListener('click', () => showGroup(button.dataset.group)));
showGroup('homes');
for (const kind of ORDER_KINDS) {
  document.getElementById(`order-${kind}`).addEventListener('click', () => (planning ? pickPlanKind(kind) : startOrder(kind)));
}
// Finding an order by typing (#157): every kind on show, priced as the
// panel prices it; what the city cannot pay for says how short it is.
const findOrderView = createFindOrderView({
  input: document.getElementById('find-order'), results: document.getElementById('find-results'), t, fill,
  kinds: () => ORDER_KINDS.filter((kind) => !document.getElementById(`order-${kind}`).hidden),
  translations,
  lineOf: (kind) => {
    const cost = ORDER_COSTS[kind];
    const short = Math.max(0, cost - city.denarii);
    if (isDistrict(kind)) return { text: districtLine(kind), short: city.built[kind] > 0 ? 0 : short };
    if (kind === 'road' || kind === 'aqueduct') return { text: fill('findPerTile', { cost }), short };
    const text = fill(ORDER_SPECS[kind].stages ? 'costStages' : 'cost', { cost }) + marbleFor(kind);
    return { text, short };
  },
  onPick: (kind) => (planning ? pickPlanKind(kind) : startOrder(kind))
});
document.addEventListener('keydown', (event) => {
  const where = event.target;
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
  if (where instanceof HTMLElement && (where.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(where.tagName))) return;
  event.preventDefault();
  setPanelTab('orders');
  if (app.classList.contains('panel-collapsed')) panelToggle.click();
  findOrderView.focus();
});
demolishButton.addEventListener('click', () => { startDemolish(); showMessage('demolishHint'); });
moveButton.addEventListener('click', () => startMove());
advisorOrder.addEventListener('click', () => {
  const { kind, turn, clearing, trade, route, guild } = advisorOrder.dataset;
  // The player sees the price and presses there.
  if (guild) return cityHallSheet.open();
  if (route) return openTrade(route);
  if (trade) {
    const { good, amount } = JSON.parse(trade);
    Object.assign(city.harbour.orders[good], { on: true, amount });
    openTrade();
    renderStats();
    autosave();
    return undefined;
  }
  if (!clearing) return startOrder(kind, Number(turn ?? 0));
  return startDemolish(JSON.parse(clearing).map(([x, y]) => thingOn(city, x, y)).filter(Boolean));
});
// The goal leads to the order that gets you there, else to the advisor.
goalBar.addEventListener('click', () => {
  const goal = currentGoal(city);
  if (goal?.order) {
    startOrder(goal.order);
    return;
  }
  if (goal?.id === 'marble' || goal?.trade) {
    openTrade();
    return;
  }
  setPanelTab('advisors');
  if (app.classList.contains('panel-collapsed')) panelToggle.click();
});
orderAnother.addEventListener('click', () => {
  if (!order) return;
  suggestSpot(order.kind, order.turn + 1);
  if (order?.plan) tutorial?.note('spot');
});
orderCancel.addEventListener('click', endOrder);

function carryOutDemolish({ things }) {
  const done = undo.demolish(things);
  if (done.reason) {
    pickForDemolish(things);
    return;
  }
  endOrder();
  sceneView.showDemolished(things, done);
  sound.play('demolish');
  renderStats();
  showMessage(things[0].type === 'site' ? (done.marble ? 'siteCancelledMarble' : 'siteCancelled') : 'demolished', done);
  autosave();
}

function carryOutMove({ type, building, plan }) {
  const done = moveBuilding(city, plan);
  if (done.reason) {
    showMove({ move: true, type, building, ...done });
    return;
  }
  undo.noteMove(done);
  endOrder();
  sceneView.showAgain([{ type, item: building }], done.tiles, done.oldTiles);
  sound.play('confirm');
  renderStats();
  showMessage('moved', { thing: nameOf({ type, item: building }), cost: done.cost });
  autosave();
}

orderConfirm.addEventListener('click', () => {
  if (!order?.plan) return;
  if (order.move) {
    carryOutMove(order);
    return;
  }
  if (order.demolish) {
    carryOutDemolish(order);
    return;
  }
  const { kind, plan } = order;
  const placed = placeOrder(city, plan);
  if (!placed.project) {
    refuseOrder(kind, placed);
    return;
  }
  endOrder();
  undo.noteOrder(placed.project);
  settings.set({ recent: noteBuilt(settings.get('recent'), kind, ORDER_SPECS) });
  renderStats();
  sceneView.startProject(placed.project);
  refreshBlueprint();
  sound.play('confirm');
  showMessage('orderPlaced', { cost: placed.project.cost });
  autosave();
});
// A postcard of the city, from the view without panels (#76).
const postcardButton = document.getElementById('postcard');
const postcardSheet = createPostcardSheet({
  sheet: document.getElementById('postcard-sheet'), t, font: LABEL_FONT, ink: PALETTE.K, game: 'Little Rome',
  name: () => city.name, rename: (name) => { city.name = name; },
  facts: () => fill('cardFacts', { year: dateOf(city.gameDay).year, people: city.population.toLocaleString(activeLocale), season: t(currentSeason) }),
  file: () => fileName({ year: dateOf(city.gameDay).year, season: currentSeason }),
  isNight: () => sceneView.isNight(), shoot: (wish) => sceneView.shoot(wish),
  onClose: () => {
    autosave();
    postcardButton.focus();
  }
});
postcardButton.addEventListener('click', () => postcardSheet.open());
appreciationButton.addEventListener('click', () => setAppreciationMode(true));
appreciationExit.addEventListener('click', () => setAppreciationMode(false));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && app.classList.contains('appreciation')) {
    setAppreciationMode(false);
    panelToggle.focus();
  }
});

const volumeView = createVolumeView({ box: document.getElementById('settings-look'), settings, sound, t });
// A browser plays nothing before the first touch, so what was left on last
// time comes back with it (#68).
['pointerup', 'keydown'].forEach((type) => document.addEventListener(type, () => sound.touch(), true));

// Saves (#6): the whole city goes through src/save.js. Slot 0 is the
// player's own save. Slot 1 is kept up to date by the game. The second and
// third city have two each as well (#69, src/places.js), and opening the
// page carries on from the newest save of all.
// Off when an existing save could not be read: never write over a city
// the player might still get back.
let autosaveOn = true;
// No place of its own yet, because the saves could not be read when the page
// opened (#103). The first save finds one.
let unplaced = false;
let elsewhere = false; // another page plays this city: this one stands still
let titleView = null; // the opening screen (#94); nothing happens or is saved under it
let storyView = null; // story mode (#198); the free city's time stands still under it
let playerCity = null; // the player's city put aside while the story is open (#202)
const elsewhereCard = document.getElementById('elsewhere');
const takeHereButton = document.getElementById('take-here');
function renderElsewhere() {
  elsewhereCard.hidden = !elsewhere;
  document.getElementById('elsewhere-text').textContent = t('playedElsewhere');
  takeHereButton.textContent = t('takeHere');
}
function standStill() {
  elsewhere = true;
  city.paused = true;
  endOrder();
  closeSheets();
  updateLanguage();
  takeHereButton.focus();
}
// "Play here instead": the other page saves and stops, and this one goes on
// from what it saved.
takeHereButton.addEventListener('click', async () => {
  takeHereButton.disabled = true;
  try {
    await places.takeOver(place);
    elsewhere = false;
    unplaced = false;
    const record = (await places.list())[place];
    if (record) takeOver(record);
    else Object.assign(city, newCity());
    autosaveOn = true;
    showCity();
    showMessage('resumed');
  } catch (error) {
    console.error('Could not play the city here:', error);
    autosaveOn = false; // never over a save that could not be read
    elsewhere = false;
    updateLanguage();
    showMessage('loadFailed');
  } finally {
    takeHereButton.disabled = false;
  }
});

// `which` is 'manual' or 'auto'. Throws unless the city is safely stored: a
// save that did not happen must never look like one that did (#103).
let untold = true; // the player has not heard yet that nothing is kept
const saveCity = (which) => answered(storeCity(which), 10000);
// A browser that never answers must not keep the player waiting either.
function answered(promise, patience) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Storage did not answer')), patience); })
  ]).finally(() => clearTimeout(timer));
}
async function storeCity(which) {
  // The story town is never saved: while it is open, the player's city
  // put aside at the door is what a save writes (#202), whichever page
  // or button asked for it.
  const { state, summary } = saveSnapshot(city, storyView?.isOpen ? playerCity : null);
  if (unplaced) {
    place = await places.findPlace(place);
    unplaced = false;
    autosaveOn = true;
  }
  const at = place;
  if (!await places.isMine(at)) {
    if (await places.isElsewhere(at) && at === place) standStill();
    throw new Error('This page does not have the city');
  }
  await saveStore.save(slotsOf(at)[which], state, { locale: activeLocale, summary });
  if (saveStore.backend === 'memory') throw new Error('Browser storage is unavailable');
  untold = true;
}

function autosave() {
  if (!autosaveOn || elsewhere || titleView?.isOpen || storyView?.isOpen) return;
  perf.time('save', () => saveCity('auto')).catch((error) => {
    console.warn('Could not autosave:', error);
    if (untold && !elsewhere) showMessage('autosaveFailed');
    untold = false;
  });
}

function takeOver(record) {
  if (record.saveSchemaVersion > SAVE_SCHEMA_VERSION) throw new Error('The save is from a newer version');
  Object.assign(city, restoreCity(record.state));
  if (!city.chronicle) startChronicle(city, Date.now());
  if (!city.yearbook) startYearbook(city);
}

// Redraw everything from the city state.
function showCity() {
  undo.clear();
  planning = false;
  planPick = null;
  blueprintWaiting.clear();
  endOrder();
  renderBlueprintBar();
  endingView.hideCard();
  speedInput.value = String(city.speedScale);
  updateSeasonState();
  sceneView?.restart();
  updateLanguage();
}

saveButton.addEventListener('click', async () => {
  saveButton.disabled = true;
  try {
    await saveCity('manual');
    showMessage('saved');
  } catch (error) {
    console.error('Could not save city:', error);
    if (!elsewhere) showMessage('saveFailed');
  } finally {
    saveButton.disabled = false;
  }
});

loadButton.addEventListener('click', async () => {
  loadButton.disabled = true;
  try {
    const record = await saveStore.load(slotsOf(place).manual) ?? await saveStore.load(slotsOf(place).auto);
    if (!record) {
      showMessage('noSave');
      return;
    }
    if (unplaced && !await places.claim(place)) {
      showMessage('placeTaken');
      return;
    }
    unplaced = false;
    takeOver(record);
    autosaveOn = true;
    showCity();
    showMessage('loaded');
  } catch (error) {
    console.error('Could not load city:', error);
    showMessage('loadFailed');
  } finally {
    loadButton.disabled = false;
  }
});

const restartButton = document.getElementById('restart');
let restartTimer = null;
function disarmRestart() {
  clearTimeout(restartTimer);
  restartTimer = null;
  restartButton.textContent = t('restart');
}
// Without an answer about the old photos the city stays; a broken album
// must not decide. Resolves to whether a new city was begun.
// How a new city can begin (#58): the other starts open for good once an
// arch stands in any of the player's cities.
const startSheet = createStartSheet({ sheet: document.getElementById('start-sheet'), t, fill });
async function askStart() {
  if (!settings.get('starts') || settings.get('legacy') === null) {
    const kept = [city, ...(await places.list().catch(() => [])).map((record) => record?.state)];
    if (kept.some((state) => state?.built?.arch > 0)) settings.set({ starts: true });
    // A city that ended before there were gifts leaves one too (#126).
    if (settings.get('legacy') === null && kept.some((state) => Number.isInteger(state?.endingDay))) settings.set({ legacy: 'ready' });
  }
  return startSheet.ask({ all: settings.get('starts'), gifts: settings.get('legacy') === 'ready' });
}
const giftGiven = (start) => { if (start?.gift) settings.set({ legacy: 'used' }); };
async function startOver() {
  const start = await askStart();
  if (!start) return false;
  const old = await albumSheet.askAboutOld().catch(() => 'keep');
  if (!old) return false;
  if (old === 'discard') await album.clear().catch((error) => console.warn('Could not empty the album:', error));
  Object.assign(city, newCity(start));
  giftGiven(start);
  autosaveOn = true;
  showCity();
  autosave();
  showMessage('restarted');
  return true;
}
restartButton.addEventListener('click', () => {
  if (!restartTimer) {
    restartButton.textContent = t('restartConfirm');
    restartTimer = setTimeout(disarmRestart, 5000);
    return;
  }
  disarmRestart();
  settingsSheet.close();
  startOver();
});

// "My cities" (#69). Leaving a city saves it first; if that fails, the player
// decides. Says whether it worked.
async function leaveCity() {
  const fresh = city.gameDay === 1 && city.projects.length === 0;
  if (elsewhere || (!autosaveOn && (!unplaced || fresh)) || titleView?.isOpen) return true;
  try {
    await sceneView?.takeCover().catch((error) => console.warn('Could not take a picture:', error));
    await saveCity('auto');
    return true;
  } catch (error) {
    console.error('Could not save city:', error);
    showMessage('saveFailed');
    return false;
  }
}
let unsavedTo = null; // the place the player was told about: pressed again, the city is left unsaved
async function goTo(next, record, start) {
  if (!await leaveCity() && unsavedTo !== next) {
    unsavedTo = next;
    placesSheet.say('leaveUnsaved');
    return;
  }
  unsavedTo = null;
  const state = record ? restoreCity(record.state) : newCity(start);
  if (!await places.claim(next)) {
    // Taken a moment ago by another page. Back to where we were.
    elsewhere = !await places.claim(place);
    if (elsewhere) standStill();
    showMessage('placeTaken');
    return;
  }
  place = next;
  unplaced = false;
  elsewhere = false;
  autosaveOn = true;
  Object.assign(city, state);
  giftGiven(start);
  if (!city.chronicle) startChronicle(city, Date.now());
  if (!city.yearbook) startYearbook(city);
  titleView?.close();
  showCity();
  autosave();
  placesSheet.close();
  showMessage(record ? 'resumed' : 'restarted');
}
const placesButton = document.getElementById('places');
const placesSheet = createPlacesSheet({
  sheet: document.getElementById('places-sheet'), places, album, t, fill, playing: () => place, onOpen: () => { unsavedTo = null; clearTheView(); },
  live: () => (elsewhere || titleView?.isOpen ? null : storyView?.isOpen ? playerCity?.state ?? null : serializeCity(city)),
  codes: canShareCode(),
  on: {
    // The whole city as text (#165). Returns the text when it was not copied.
    share: async (which) => {
      const making = (async () => {
        const live = which === place && !elsewhere && (autosaveOn || unplaced) ? city : null;
        return encodeCity(live ?? (await places.list())[which].state);
      })();
      try {
        // Safari copies only straight after the press, so it gets the promise.
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': making.then((code) => new Blob([code], { type: 'text/plain' })) })]);
        placesSheet.say('codeCopied');
        return null;
      } catch (error) {
        const code = await making;
        console.info('Copying was not allowed:', error.message);
        placesSheet.say('codeByHand');
        return code;
      }
    },
    receive: async (which, text) => {
      if (!text.trim()) return placesSheet.say('codeEmpty');
      try {
        await places.addCity(serializeCity(await decodeCity(text)), which);
        placesSheet.say('codeOpened');
        return true;
      } catch (error) {
        console.warn('Could not open the city code:', error);
        const known = ['placeTaken', 'codeNoRoom'];
        placesSheet.say(error.reason === 'newer' ? 'codeNewer' : error.reason ? 'codeBad' : known.includes(error.message) ? error.message : 'saveFailed');
        return false;
      }
    },
    open: async (next) => {
      const record = (await places.list())[next];
      await goTo(next, record).catch((error) => {
        console.error('Could not open the city:', error);
        showMessage('loadFailed');
      });
    },
    begin: async (next) => {
      const start = await askStart();
      if (start) await goTo(next, null, start);
    },
    remove: async (which) => {
      // Another page may have opened it since the list was drawn.
      if (await places.isElsewhere(which)) return showMessage('placeTaken');
      await places.remove(which);
      return showMessage('placeRemoved');
    },
    save: async (which) => {
      // The city on the screen goes to the file as it is, stored or not. Not
      // when its save could not be read: then that save is what matters.
      const live = which === place && !elsewhere && (autosaveOn || unplaced) ? serializeCity(city) : null;
      const { name, text } = await places.exportFile(which, live);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      showMessage('placeExported');
    },
    load: async (which, file) => {
      try {
        if (file.size > MAX_IMPORT) throw new Error('importTooBig');
        if (which !== place && await places.isElsewhere(which)) throw new Error('placeTaken');
        const text = await file.text();
        // Nothing may write the old city over the new one meanwhile.
        const saving = autosaveOn;
        if (which === place) autosaveOn = false;
        let record;
        try {
          record = await places.importFile(text, which);
        } catch (error) {
          autosaveOn = saving;
          throw error;
        }
        if (which === place) {
          takeOver(record);
          autosaveOn = true;
          showCity();
        }
        showMessage('placeImported');
      } catch (error) {
        console.warn('Could not bring in the file:', error);
        const known = ['importTooBig', 'importBad', 'importTooNew', 'importBroken', 'placeTaken'];
        showMessage(known.includes(error.message) ? error.message : 'saveFailed');
      }
    }
  }
});
placesButton.addEventListener('click', async () => {
  await leaveCity();
  await placesSheet.open().catch((error) => {
    console.warn('Could not list the cities:', error);
    showMessage('loadFailed');
  });
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') autosave();
  sound.setHidden(document.visibilityState === 'hidden');
});

// Installing and new versions (#77). The new one comes when the player
// says so, after saving, or the next time the game is opened.
offerInstall({ button: installButton, steps: installSteps, onInstalled: () => showMessage('installed') });
const lookForUpdate = watchForUpdate({ version: APP_VERSION, onNew: () => { updateButton.hidden = false; } });
updateButton.addEventListener('click', async () => {
  updateButton.disabled = true;
  try {
    if (autosaveOn && !elsewhere && !titleView.isOpen) await saveCity('auto');
    location.reload();
  } catch (error) {
    console.error('Could not save before the update:', error);
    showMessage('saveFailed');
    updateButton.disabled = false;
  }
});

// Carry on with the last city. A browser that never answers must not
// keep the game from opening.
async function resumeCity() {
  unplaced = true;
  try {
    const records = await answered(saveStore.list(), 3000);
    const newest = lastPlayed(records);
    if (newest) place = placeOf(newest.slot);
    elsewhere = !await places.claim(place);
    unplaced = false;
    if (elsewhere) city.paused = true;
    if (!newest) return 'initialMessage';
    takeOver(newest);
    if (elsewhere) city.paused = true;
    return 'resumed';
  } catch (error) {
    console.warn('Could not resume the last city:', error);
    autosaveOn = false;
    return 'loadFailed';
  }
}
const openingMessage = await resumeCity();
speedInput.value = String(city.speedScale);

// The first steps (#68): for a first city only, and on from where the
// player left them.
tutorial = createTutorial({
  app, card: document.getElementById('tutorial-card'), frame: document.getElementById('tutorial-frame'), city, t, fill,
  tutorial: openingTutorial({ kept: settings.get('tutorial'), isNew: openingMessage === 'initialMessage' && !elsewhere, city }),
  orderKind: () => (order?.demolish ? 'demolish' : order?.kind ?? null),
  // Night switched off counts as seen: the step must not wait for ever.
  isNight: () => !settings.get('night') || Boolean(sceneView?.isNight()),
  onChange: (kept) => settings.set({ tutorial: kept }),
  onEnd: (key) => showMessage(key)
});

// The opening screen (#94). ?title=0 goes straight in, for tests; so does a
// save that could not be read, which has its own message.
const untouched = () => openingMessage === 'initialMessage' && city.gameDay === 1 && city.projects.length === 0;
const skipTitle = new URLSearchParams(location.search).get('title') === '0' || openingMessage === 'loadFailed';
if (skipTitle) {
  document.getElementById('title-screen').hidden = true;
  app.classList.remove('titled');
}
sound.setTitle(!skipTitle);
// The story stage (#198): the player's city is put aside whole (never
// written to a save place) and the empty story town stands on the real
// map instead; leaving the story puts the player's city back as it was.
const storyHomeAt = ([x, y]) => city.residences.find((home) => home.x === x && home.y === y);
let storyStep = 'black'; // where the story stands, for the scene's sky (#202)
const storyStage = {
  enter(step, choice) {
    storyStep = step;
    if (playerCity) return;
    playerCity = { state: serializeCity(city), population: city.population };
    Object.assign(city, storyTown(newCity(), step, choice));
    showCity();
  },
  // Playing the story again: the empty town stands where the settled
  // one was; the player's city stays put aside (#202).
  again() {
    storyStep = 'black';
    Object.assign(city, storyTown(newCity(), 'black', null));
    showCity();
  },
  exit() {
    if (!playerCity) return;
    const back = playerCity;
    playerCity = null;
    Object.assign(city, back.state);
    city.population = back.population;
    showCity();
  },
  // The roof comes back first; the window lights only when the pair
  // are in through the door (#198 check).
  mend() {
    const home = storyHomeAt(STORY_TOWN.brokenHome);
    if (!home?.fire) return;
    delete home.fire;
    sceneView?.showHome(home);
  },
  arrive() {
    const home = storyHomeAt(STORY_TOWN.brokenHome);
    if (!home || home.residents) return;
    home.residents = 2;
    city.population = populationOf(city);
    sceneView?.showHome(home);
  },
  digWell() {
    if (city.buildings.some((building) => building.kind === 'well')) return;
    const well = { kind: 'well', x: STORY_TOWN.wellPlot[0], y: STORY_TOWN.wellPlot[1] };
    city.buildings.push(well);
    sceneView?.showBuilding(well);
  },
  // The kept family moves in; the mason mends the neighbour roof too.
  settle(choice) {
    const home = storyHomeAt(STORY_TOWN.thirdHome);
    if (home && !home.residents) {
      delete home.fire;
      home.residents = STORY_FAMILY_SIZE[choice];
      sceneView?.showHome(home);
    }
    if (choice === 'mason') {
      const neighbour = storyHomeAt(STORY_TOWN.masonMended);
      if (neighbour?.fire) {
        delete neighbour.fire;
        sceneView?.showHome(neighbour);
      }
    }
    city.population = populationOf(city);
  },
  // Morning or evening, as the step says; the scene holds it there.
  setTime(step) {
    storyStep = step;
    sceneView?.storyStage(storyTimeOfDay(step));
  },
  project: (tile) => sceneView?.screenOf(tile) ?? null,
  homeFrame: (tile) => {
    const home = storyHomeAt(tile);
    return home ? sceneView?.homeFrame(home) ?? null : null;
  },
  look: ([x, y]) => sceneView?.storyLook(x, y),
  generation: () => sceneGeneration
};
storyView = createStoryView({
  app, screen: document.getElementById('story-screen'), t, fill,
  kept: settings.get('story'), stage: storyStage,
  onChange: (story) => settings.set({ story }),
  onTitle: () => titleView?.reopen(),
  onFree: () => { showMessage(untouched() ? openingMessage : 'resumed'); renderGuidance(); },
  onSettings: () => settingsSheet.open()
});
titleView = createTitleView({
  app, screen: document.getElementById('title-screen'), t,
  music: { name: () => t(settings.get('music') ? 'musicOn' : 'musicOff'), toggle: () => volumeView.toggle('music') },
  storyBegun: () => storyBegun(settings.get('story')),
  facts: () => (untouched() ? null : [city.name, fill('placeFacts', { year: dateOf(city.gameDay).year, population: city.population.toLocaleString(activeLocale) })].filter(Boolean).join(' · ')),
  // The first city: the road to Rome, unless the other starts are open.
  onBegin: async () => {
    const start = settings.get('starts') ? await askStart() : {};
    if (start?.scenario) {
      Object.assign(city, newCity(start));
      giftGiven(start);
      showCity();
    }
    return Boolean(start);
  },
  onNew: async () => {
    const free = freePlace(await places.list(), place);
    if (free === null) {
      await placesSheet.open('openFull');
      return false;
    }
    const start = await askStart();
    if (start) await goTo(free, null, start);
    return false; // goTo closes the title once the city is there
  },
  onStory: async () => { storyView.start(); return true; },
  onStoryAgain: async () => { storyView.again(); return true; },
  onPlaces: async () => {
    await placesSheet.open();
    return false;
  },
  onClose: () => {
    if (!messageText.textContent) showMessage(openingMessage);
    renderGuidance();
  }
});

// Snow on the roofs (#70) is only fetched for a winter: at once when the
// city opens in one, else during the autumn before.
const winterKey = (art) => `${art}-winter`;
function loadWinter(scene) {
  for (const art of WINTER_ART) {
    if (!scene.textures.exists(winterKey(art))) scene.load.image(winterKey(art), `assets/winter/${art}-winter.png?v=${APP_VERSION}`);
  }
}

// Cut the atlas (#195) back into one texture per picture, so everything
// that asks for a building, tile, person or effect by name — and reads
// its size or pixels — sees exactly what it saw when each picture was
// loaded on its own. Runs once; a restarted scene finds them ready.
function unpackAtlas(scene) {
  if (!scene.textures.exists('atlas')) return;
  const sheet = scene.textures.get('atlas').getSourceImage();
  const cut = (name) => {
    const frame = scene.textures.getFrame('atlas', name);
    const canvas = document.createElement('canvas');
    canvas.width = frame.cutWidth;
    canvas.height = frame.cutHeight;
    canvas.getContext('2d').drawImage(sheet,
      frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
      0, 0, frame.cutWidth, frame.cutHeight);
    return canvas;
  };
  for (const key of CITY_ART_KEYS) {
    if (!scene.textures.exists(key)) scene.textures.addCanvas(key, cut(`building:${key}`));
  }
  for (const tile of PIXEL_TILES) {
    if (!scene.textures.exists(tile.key)) scene.textures.addCanvas(tile.key, cut(`tile:${tile.key}`));
  }
  for (const look of Object.keys(PEOPLE)) {
    const { width, height } = frameOf(look);
    if (!scene.textures.exists(`people-${look}`)) {
      scene.textures.addSpriteSheet(`people-${look}`, cut(`people:${look}`), { frameWidth: width, frameHeight: height });
    }
  }
  for (const [key, { frame: [frameWidth, frameHeight] }] of Object.entries(EFFECT_ART)) {
    if (!scene.textures.exists(key)) scene.textures.addSpriteSheet(key, cut(`effect:${key}`), { frameWidth, frameHeight });
  }
  scene.textures.remove('atlas');
}

const game = new Phaser.Game({
  // AUTO (WebGL, Canvas fallback): the Canvas renderer stretched one
  // row/column of pixels at the screen centre at 2x, so pixel sizes
  // were uneven at 1280x720 and 1440x900; WebGL is exact (#16).
  type: Phaser.AUTO,
  width: window.innerWidth,
  height: window.innerHeight,
  parent: 'game',
  backgroundColor: PALETTE.G2,
  scale: { mode: Phaser.Scale.RESIZE },
  // Game speed must track real time even at low frame rates: with delta
  // smoothing Phaser caps delta at the target frame time, so on a slow
  // device (or headless CI) 5x still crawled and a month took hours.
  fps: { smoothStep: false },
  // Pixel art (#15): nearest-neighbour only, never smoothed.
  // The game has its own sound (#71); one AudioContext is enough.
  audio: { noAudio: true },
  render: { pixelArt: true, antialias: false, roundPixels: true },
  scene: {
    preload() {
      if (dateOf(city.gameDay).season === 'winter') loadWinter(this);
      if (this.textures.exists(PIXEL_TILES[0].key)) return; // restarted after loading a save
      // Buildings, tiles, people and effects arrive as one atlas (#195):
      // two requests on a first visit instead of 272. unpackAtlas cuts
      // them back into the textures the rest of the game asks for.
      this.load.atlas('atlas', `assets/atlas/atlas.png?v=${APP_VERSION}`, `assets/atlas/atlas.json?v=${APP_VERSION}`);
      loadSky(this.load);
      loadDecor(this.load);
      if (!calm) loadCritters(this.load);
      loadFestive(this.load, calm);
      if (!calm) loadRiverLife(this.load);
      loadLighthouse(this.load);
    },
    create() {
      sceneGeneration += 1;
      unpackAtlas(this);
      const loaded = perf.begin('load');
      loading.remove();
      const tw = TILE_W;
      const th = TILE_H;
      const viewportWidth = this.scale.width;
      const viewportHeight = this.scale.height;
      const worldWidth = Math.max(1920, viewportWidth * 2);
      const worldHeight = Math.max(1200, viewportHeight * 2);
      const ox = worldWidth / 2;
      const oy = worldHeight / 2 - 218;
      const iso = (x, y) => ({
        x: ox + (x - y) * tw / 2,
        y: oy + (x + y) * th / 2
      });
      const cityIso = (x, y) => iso(x + 4, y);
      const terrainNoise = (x, y, salt = 0) => {
        let hash = Math.imul(x + salt * 31, 0x45d9f3b) ^ Math.imul(y - salt * 17, 0x119de1f3);
        hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
        return (hash ^ (hash >>> 16)) >>> 0;
      };
      const diamond = (x, y) => [
        { x, y },
        { x: x + tw / 2, y: y + th / 2 },
        { x, y: y + th },
        { x: x - tw / 2, y: y + th / 2 }
      ];
      const polygon = (graphics, points, color, alpha = 1, lineColor, lineAlpha = 1) => {
        graphics.fillStyle(color, alpha).fillPoints(points, true);
        if (lineColor !== undefined) graphics.lineStyle(1, lineColor, lineAlpha).strokePoints(points, true);
      };
      const camera = this.cameras.main;
      camera.setBounds(0, 0, worldWidth, worldHeight);
      // Zoom rests on integer levels only (#15): 1x on phones, 2x on
      // desktop; pinch/wheel snap to the nearest level on release.
      camera.setZoom(viewportWidth < 760 || viewportHeight < 560 ? 1 : 2);
      const cityCenter = cityIso(7, 4); // middle of the walls
      // Centre the town in the part of the screen the bars leave free, a
      // little high so the temple roof shows.
      const barsBottom = document.getElementById('topbar').getBoundingClientRect().bottom;
      const messageTop = messageBar.getBoundingClientRect().top;
      const freeMiddle = (barsBottom + messageTop) / 2;
      camera.centerOn(cityCenter.x, cityCenter.y - 14 + (viewportHeight / 2 - freeMiddle) / camera.zoom);
      // Turning the phone keeps the same spot in the middle (#7).
      const onResize = (size, base, display, previousWidth, previousHeight) => {
        if (wholeCity) {
          frameCity();
          return;
        }
        if (siteView) {
          frameSite();
          return;
        }
        camera.scrollX += (previousWidth - size.width) / 2;
        camera.scrollY += (previousHeight - size.height) / 2;
        camera.setBounds(0, 0, worldWidth, worldHeight);
      };
      this.scale.on('resize', onResize);
      // When a phone turns, Phaser 3.90 redraws at the old size and then
      // takes the new one as already handled, so the canvas stays one turn
      // behind and looks stretched. Watch the container ourselves.
      const frame = document.getElementById('game');
      const frameWatcher = new ResizeObserver(() => {
        const { width, height } = frame.getBoundingClientRect();
        if (width > 0 && height > 0 && (width !== this.scale.width || height !== this.scale.height)) {
          this.scale.setParentSize(width, height);
        }
      });
      frameWatcher.observe(frame);
      let panTarget = null; // where an order preview wants the camera
      // The ending shows the whole city from wall to wall (#45): on whole
      // pixels where the screen is big enough, else smaller and smoothed.
      let wholeCity = null; // the camera to go back to
      let farGrass = null; // the meadow past the edge of the map (#85)
      const smooth = (on) => Object.values(this.textures.list).forEach((texture) =>
        texture.setFilter(on ? Phaser.Textures.FilterMode.LINEAR : Phaser.Textures.FilterMode.NEAREST));
      // Fit boxes of tiles into the part of the screen between two heights.
      const frameAreas = (areas, { above = 0, below = camera.height } = {}) => {
        const corners = areas.flatMap(({ west: w, east: e, north: n, south: s }) => [cityIso(w, s), cityIso(e, n), cityIso(w, n), cityIso(e, s)]);
        const [xs, ys] = [corners.map(({ x }) => x), corners.map(({ y }) => y)];
        const [west, east, north, south] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
        const free = below - above;
        const fit = Math.min(camera.width / (east - west + tw * 2), free / (south - north + th * 5));
        const zoom = fit >= 1 ? Math.min(3, Math.floor(fit)) : fit;
        smooth(zoom < 1);
        camera.setZoom(zoom);
        camera.centerOn((west + east) / 2, (north + south) / 2 - th + (camera.height - above - below) / 2 / zoom);
        spreadGrass();
      };
      const frameCity = () => {
        const box = document.querySelector('.ending-box').getBoundingClientRect();
        // On a phone the box takes the whole width at the bottom.
        frameAreas(areasOf(city), { below: box.width > camera.width * 0.7 ? box.top : camera.height });
      };
      const rememberView = () => ({ zoom: camera.zoom, x: camera.scrollX, y: camera.scrollY });
      const returnTo = ({ zoom, x, y }) => {
        smooth(false);
        mapLabels.forEach((label) => label.setAlpha(1));
        farGrass?.images.forEach((image) => image.setVisible(false));
        camera.setBounds(0, 0, worldWidth, worldHeight);
        camera.setZoom(zoom);
        camera.setScroll(x, y);
        targetZoom = snapZoom(zoom);
      };
      // A new district is chosen from afar too (#85), then the camera goes
      // back to where it was.
      let siteView = null;
      const frameSite = () => frameAreas([siteView.box], {
        above: document.getElementById('topbar').getBoundingClientRect().bottom + 44,
        // The bar with the buttons comes a moment later; keep its place free.
        below: messageBar.getBoundingClientRect().top - (camera.width < 760 ? 92 : 68)
      });
      const showSite = (box) => {
        siteView ??= rememberView();
        siteView.box = box;
        panTarget = null;
        camera.removeBounds();
        mapLabels.forEach((label) => label.setAlpha(0));
        frameSite();
      };
      const leaveSite = () => {
        if (!siteView) return;
        const back = siteView;
        siteView = null;
        returnTo(back);
      };
      const showAll = () => {
        leaveSite();
        wholeCity ??= rememberView();
        panTarget = null;
        camera.removeBounds();
        mapLabels.forEach((label) => label.setAlpha(0));
        frameCity();
      };
      const showAsBefore = () => {
        if (!wholeCity) return;
        const back = wholeCity;
        wholeCity = null;
        returnTo(back);
      };

      let targetZoom = camera.zoom;
      const snapTargetZoom = () => { targetZoom = snapZoom(targetZoom); };
      // Wheel steps one level per notch (#16). Trackpads send many
      // small deltas, so accumulate until they add up to a notch.
      let wheelAccum = 0;
      let lastPointer = { x: 0, y: 0 };
      let zoomAnchor = { x: 0, y: 0 };
      let dragState = null;
      let pinchActive = false;
      let pinchLastDistance = 0;
      const activePointers = new Set();
      const pointerPositions = new Map();
      const stopDragging = (pointer) => {
        if (!dragState || pointer.id !== dragState.pointerId) return;
        dragState = null;
        this.game.canvas.parentElement.classList.remove('is-dragging');
      };
      const endPinch = () => {
        snapTargetZoom();
        pinchActive = false;
        pinchLastDistance = 0;
        if (activePointers.size === 1) {
          const id = [...activePointers][0];
          const pos = pointerPositions.get(id);
          if (pos) {
            dragState = {
              pointerId: id,
              x: pos.x,
              y: pos.y,
              scrollX: camera.scrollX,
              scrollY: camera.scrollY
            };
            this.game.canvas.parentElement.classList.add('is-dragging');
          }
        }
      };
      let touched = () => null; // who is under the finger, once there are people (#54)
      this.input.on('pointerdown', (pointer) => {
        if (pointer.pointerType === 'mouse' && pointer.button !== 0) return;
        activePointers.add(pointer.id);
        pointerPositions.set(pointer.id, { x: pointer.x, y: pointer.y });
        lastPointer = { x: pointer.x, y: pointer.y };
        if (activePointers.size === 2) {
          pinchActive = true;
          dragState = null;
          pinchLastDistance = 0;
          this.game.canvas.parentElement.classList.remove('is-dragging');
          return;
        }
        panTarget = null;
        dragState = {
          pointerId: pointer.id,
          person: touched(pointer.x, pointer.y),
          x: pointer.x,
          y: pointer.y,
          scrollX: camera.scrollX,
          scrollY: camera.scrollY
        };
        this.game.canvas.parentElement.classList.add('is-dragging');
      });
      this.input.on('pointermove', (pointer) => {
        pointerPositions.set(pointer.id, { x: pointer.x, y: pointer.y });
        lastPointer = { x: pointer.x, y: pointer.y };
        if (pinchActive && activePointers.size === 2) {
          const [idA, idB] = [...activePointers];
          const a = pointerPositions.get(idA);
          const b = pointerPositions.get(idB);
          if (!a || !b) return;
          const midX = (a.x + b.x) / 2;
          const midY = (a.y + b.y) / 2;
          const distance = Math.hypot(b.x - a.x, b.y - a.y);
          zoomAnchor = { x: midX, y: midY };
          if (pinchLastDistance) {
            targetZoom = clampZoom(targetZoom * (distance / pinchLastDistance));
          }
          pinchLastDistance = distance;
          return;
        }
        if (!dragState || pointer.id !== dragState.pointerId || !pointer.isDown) return;
        // Dragging the map lets go of the person it follows (#54).
        if (followed && Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY) >= 8) select(null);
        camera.scrollX = dragState.scrollX - (pointer.x - dragState.x) / camera.zoom;
        camera.scrollY = dragState.scrollY - (pointer.y - dragState.y) / camera.zoom;
      });
      this.input.on('pointerup', (pointer) => {
        activePointers.delete(pointer.id);
        pointerPositions.delete(pointer.id);
        if (pinchActive) {
          endPinch();
          return;
        }
        // A press that hardly moved is a tap: tell about what is there.
        if (dragState && Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY) < 8) {
          tapAt(pointer.x, pointer.y, dragState.person);
        }
        stopDragging(pointer);
      });
      this.input.on('pointerupoutside', (pointer) => {
        activePointers.delete(pointer.id);
        pointerPositions.delete(pointer.id);
        if (pinchActive) {
          endPinch();
          return;
        }
        stopDragging(pointer);
      });
      this.input.on('wheel', (pointer, _, deltaX, deltaY) => {
        lastPointer = { x: pointer.x, y: pointer.y };
        zoomAnchor = { x: pointer.x, y: pointer.y };
        wheelAccum += deltaY;
        if (Math.abs(wheelAccum) >= 40) {
          targetZoom = stepZoom(targetZoom, wheelAccum < 0 ? 1 : -1);
          wheelAccum = 0;
        }
      });

      // Roads come from the city state (#4); the ground pass below
      // needs them to pick road and bridge tiles. City coordinates;
      // iso x = city x + 4.
      let roadKeys = roadKeysOf(city);

      // Pixel ground (#16): grass, banks, river, roads and the
      // bridge deck are 48x24 palette tiles stamped onto a single
      // texture (src/ground-paint.js). Diamonds tessellate edge to edge, so
      // banks and road/bridge joints have no gaps. Light from the
      // left, shadows to the right, per #15.
      const g = this.add.graphics();
      const bridgeCells = city.roads.filter(({ x, y }) => riverKind(x + 4, y) !== 'grass')
        .map(({ x, y }) => [x, y]);
      const roadTile = (x, y, has) => `road-${(has(x + 1, y) ? ROAD_EAST : 0) | (has(x - 1, y) ? ROAD_WEST : 0)
        | (has(x, y + 1) ? ROAD_SOUTH : 0) | (has(x, y - 1) ? ROAD_NORTH : 0)}`;
      if (this.textures.exists('pixel-ground')) this.textures.remove('pixel-ground');
      const groundTexture = this.textures.createCanvas('pixel-ground', worldWidth, worldHeight);
      const { width: groundWidth, height: groundHeight } = groundTexture.canvas;
      const ground = createGround({
        width: groundWidth, height: groundHeight, screen: groundScreen(groundTexture, this.renderer)
      });
      ground.setSeason(SEASON_GROUND[currentSeason]);
      const tilePixels = (key) => {
        if (!groundTiles.has(key) && this.textures.exists(key)) {
          groundTiles.set(key, paletteNumbers(readPixels(this.textures.get(key).getSourceImage())));
        }
        return groundTiles.get(key);
      };
      // Stamp the tiles that touch one rectangle of the map: all of it at
      // the start, a small patch when something gets built.
      const stampGround = (area) => {
        const { left, top, right, bottom } = area;
        ground.fill(area, 'G2');
        const minSum = Math.floor((top - oy) * 2 / th) - 2;
        const maxSum = Math.ceil((bottom - oy) * 2 / th) + 2;
        const minDiff = Math.floor((left - ox) * 2 / tw) - 2;
        const maxDiff = Math.ceil((right - ox) * 2 / tw) + 2;
        for (let sum = minSum; sum <= maxSum; sum += 1) {
          for (let diff = minDiff; diff <= maxDiff; diff += 1) {
            if ((sum + diff) % 2 !== 0) continue;
            const x = (sum + diff) / 2;
            const y = (sum - diff) / 2;
            const p = iso(x, y);
            const cityX = x - 4;
            const kind = riverKind(x, y);
            let key;
            if (roadKeys.has(`${cityX},${y}`)) {
              key = kind === 'grass' ? roadTile(cityX, y, (a, b) => roadKeys.has(`${a},${b}`)) : 'bridge';
            } else if (decorView.isPaved(cityX, y)) {
              key = PAVING; // (#111)
            } else {
              const shape = groundTile(x, y);
              const variants = kind === 'grass' ? 8 : kind === 'water' ? 3 : 2;
              key = shape.includes('corner') ? shape
                : `${shape}-${terrainNoise(x, y, 7) % variants}`;
            }
            const tile = tilePixels(key);
            if (tile) {
              ground.stamp(area, tile, Math.round(p.x - tw / 2), Math.round(p.y - th / 2));
            } else {
              // Tile failed to load: flat palette diamond keeps the
              // map readable instead of leaving a hole.
              const fallback = kind.startsWith('water') ? 'W1'
                : kind.startsWith('bank') ? 'E3'
                  : key.startsWith('road') || key === 'bridge' ? 'S2' : 'G2';
              polygon(g, diamond(p.x, p.y - th / 2), paletteColor(fallback));
            }
          }
        }
      };

      // From afar a phone sees past the edge of the map. One patch of meadow,
      // made so that its sides meet, repeats there; it is painted the first
      // time someone looks (#85). It lies on the same grid as the map.
      const meadow = () => {
        const [across, down] = [20, 20]; // tiles
        const [width, height] = [across * tw, down * th];
        const whole = { left: 0, top: 0, right: width, bottom: height };
        if (!farGrass) {
          const texture = this.textures.exists('far-grass') ? this.textures.get('far-grass') : this.textures.createCanvas('far-grass', width, height);
          farGrass = { images: [], season: null, texture, ground: createGround({ width, height, screen: groundScreen(texture, this.renderer) }) };
          farGrass.ground.fill(whole, 'G2');
          for (let row = 0; row <= down * 2; row += 1) {
            for (let column = row % 2; column <= across * 2; column += 2) {
              const tile = tilePixels(`grass-${terrainNoise(column % (across * 2), row % (down * 2), 7) % 8}`);
              if (tile) farGrass.ground.stamp(whole, tile, (column - 1) * tw / 2, (row - 1) * th / 2);
            }
          }
        }
        if (farGrass.season !== currentSeason) {
          farGrass.season = currentSeason;
          farGrass.ground.setSeason(SEASON_GROUND[currentSeason]);
          farGrass.ground.show(whole);
        }
        return { image: farGrass.texture.canvas, x: ox, y: oy };
      };
      const spreadGrass = () => {
        const { width, height } = meadow().image;
        farGrass.images.forEach((image) => image.destroy());
        farGrass.images = [];
        // What the camera sees, and as much again for a drag.
        const [seenX, seenY] = [camera.width / camera.zoom, camera.height / camera.zoom];
        const [middleX, middleY] = [camera.scrollX + camera.width / 2, camera.scrollY + camera.height / 2];
        const start = (at, origin, size) => origin + Math.floor((at - origin) / size) * size;
        for (let y = start(middleY - seenY, oy, height); y < middleY + seenY; y += height) {
          for (let x = start(middleX - seenX, ox, width); x < middleX + seenX; x += width) {
            if (x >= 0 && y >= 0 && x + width <= worldWidth && y + height <= worldHeight) continue;
            farGrass.images.push(this.add.image(x, y, 'far-grass').setOrigin(0, 0).setDepth(-2));
          }
        }
      };

      // Everything standing on the map uses one placement rule (#15):
      // the sprite's anchor pixel lands on the bottom corner of its
      // front tile, at native size, sorted by the middle of its
      // footprint. If an image fails to load, a flat palette tile
      // marks the spot instead of leaving a hole.
      // The same size and anchor, with snow on the roof.
      const seasonArt = (art) => (currentSeason === 'winter' && WINTER_ART.has(art) && this.textures.exists(winterKey(art)) ? winterKey(art) : art);
      const showSnow = () => {
        for (const child of this.children.list) {
          const art = child.type === 'Image' && child.texture.key.replace(/-winter$/, '');
          if (art && WINTER_ART.has(art) && child.texture.key !== seasonArt(art)) child.setTexture(seasonArt(art));
        }
      };
      const fetchWinter = () => {
        if (currentSeason !== 'autumn') return;
        loadWinter(this);
        this.load.once('complete', showSnow);
        this.load.start();
      };
      updateSeasonState();
      fetchWinter();
      const placeArt = (art, x, y) => {
        const front = cityIso(x, y);
        const centre = footprintCentre(art, x, y);
        // Someone inside a gateway is hidden by it, so gates sort a little
        // further forward, at their outer face.
        const depth = cityIso(centre.x, centre.y).y + (art.startsWith('wall-gate') || art.startsWith('aqueduct-') ? 9 : 0);
        if (!this.textures.exists(art)) {
          const patch = this.add.graphics().setDepth(depth);
          for (const [tileX, tileY] of footprint(art, x, y)) {
            const p = cityIso(tileX, tileY);
            polygon(patch, diamond(p.x, p.y - th / 2), paletteColor('P2'), 1, paletteColor('P0'));
          }
          return patch;
        }
        const [anchorX, anchorY] = CITY_ART[art].anchor;
        return this.add.image(front.x - anchorX, front.y + th / 2 - anchorY, seasonArt(art))
          .setOrigin(0, 0).setDepth(depth);
      };
      // Where a label sits: just above the picture.
      const labelPoint = (art, x, y) => {
        const front = cityIso(x, y);
        // A pending picture has no anchor yet; estimate its height
        // from the footprint so the label still sits above the patch.
        const [w, d] = artTiles(art);
        const anchorY = CITY_ART[art]?.anchor[1] ?? (w + d) * 12 + 17;
        return { x: front.x, y: front.y + th / 2 - anchorY - 8 };
      };
      const standing = () => [
        ...city.residences.map((home) => housePlace(home)),
        ...city.buildings.map((building) => ({ art: artFor(building), x: building.x, y: building.y })),
        ...city.walls.map(({ kind, x, y }) => ({ art: kind, x, y })),
        { art: 'aqueduct-source', x: city.spring[0], y: city.spring[1] }
      ];
      // Trees give way to whatever gets built on their tile.
      const standingTrees = () => {
        const cleared = new Set([
          ...[...city.roads, ...city.aqueducts].map(({ x, y }) => `${x},${y}`),
          ...city.projects.flatMap(({ tiles }) => tiles.map(([x, y]) => `${x},${y}`)),
          ...standing().flatMap(({ art, x, y }) => footprint(art, x, y).map(([a, b]) => `${a},${b}`))
        ]);
        return TREES.filter(({ x, y }) => !cleared.has(`${x},${y}`));
      };

      // Continuous city grid position of a ground pixel; tile (x, y)
      // covers x..x+1, y..y+1.
      const gridAt = (px, py) => {
        const across = (px - ox) / (tw / 2);
        const down = (py - oy) / (th / 2);
        return { x: (down + across) / 2 + 0.5 - 4, y: (down - across) / 2 + 0.5 };
      };
      const onLand = (grid) => !riverKind(Math.floor(grid.x) + 4, Math.floor(grid.y)).startsWith('water');

      // Shadows are part of the ground, not of the sprites: darken the
      // tiles by one palette step so every pixel stays in the 32
      // colours. Water is left alone.
      const paintGround = (area) => {
        const left = Math.max(0, Math.floor(area.left));
        const top = Math.max(0, Math.floor(area.top));
        const right = Math.min(groundWidth, Math.ceil(area.right));
        const bottom = Math.min(groundHeight, Math.ceil(area.bottom));
        const width = right - left;
        const height = bottom - top;
        if (width <= 0 || height <= 0) return;
        const patch = { left, top, right, bottom };
        stampGround(patch);
        const shaded = new Uint8Array(width * height);
        const shade = (x0, y0, w, h, test) => {
          const x1 = Math.min(right, Math.ceil(x0 + w));
          const y1 = Math.min(bottom, Math.ceil(y0 + h));
          for (let py = Math.max(top, Math.floor(y0)); py < y1; py += 1) {
            for (let px = Math.max(left, Math.floor(x0)); px < x1; px += 1) {
              if (test(px + 0.5, py + 0.5)) shaded[(py - top) * width + px - left] = 1;
            }
          }
        };
        for (const { art, x, y } of standing()) {
          if (artHeight(art) <= 0) continue;
          const [w, d] = artTiles(art);
          const caster = { x: x - w + 1, y: y - d + 1, w, d, height: artHeight(art) };
          // Footprint on screen, plus how far the shadow slides.
          const front = cityIso(x, y);
          const slide = caster.height * 0.028;
          const y0 = front.y + th / 2 - (w + d) * th / 2;
          shade(front.x - w * tw / 2, y0, (w + d + slide * 1.3) * tw / 2, (w + d + slide) * th / 2, (px, py) => {
            const grid = gridAt(px, py);
            return inBoxShadow(grid.x, grid.y, caster) && onLand(grid);
          });
        }
        for (const { art, x, y } of [...standingTrees(), ...decorView.cypresses()]) {
          const p = cityIso(x, y);
          const round = { cx: p.x, cy: p.y, r: art === 'tree' ? 11 : 6 };
          shade(p.x - tw, p.y - th, tw * 2, th * 2, (px, py) => inRoundShadow(px, py, round));
        }
        ground.shade(patch, shaded);
        ground.show(patch);
      };
      const decorView = createDecorView({ scene: this, city, cityIso, placeArt, season: () => currentSeason, markDepth: LABEL_DEPTH - 1 });
      decorView.update();
      paintGround({ left: 0, top: 0, right: worldWidth, bottom: worldHeight });
      this.add.image(0, 0, 'pixel-ground').setOrigin(0, 0).setDepth(-1);
      // Repaint around some tiles, with room for the longest shadow.
      const repaintAround = (tiles) => {
        const spots = tiles.map(([x, y]) => cityIso(x, y));
        perf.time('repaint', () => paintGround({
          left: Math.min(...spots.map(({ x }) => x)) - tw * 2,
          right: Math.max(...spots.map(({ x }) => x)) + tw * 3,
          top: Math.min(...spots.map(({ y }) => y)) - th * 2,
          bottom: Math.max(...spots.map(({ y }) => y)) + th * 3
        }));
      };

      // Leaves turn with the season; cypresses stay green all year.
      const treeArt = (art) => {
        const key = `${art}-${currentSeason}`;
        const swaps = SEASON_LEAVES[currentSeason];
        if (art !== 'tree' || !Object.keys(swaps).length || !this.textures.exists(art)) return art;
        if (!this.textures.exists(key)) {
          const source = this.textures.get(art).getSourceImage();
          const texture = this.textures.createCanvas(key, source.width, source.height);
          const context = texture.getContext();
          context.drawImage(source, 0, 0);
          const pixels = context.getImageData(0, 0, source.width, source.height);
          recolourPixels(pixels, swaps);
          context.putImageData(pixels, 0, 0);
          texture.refresh();
        }
        return key;
      };
      let paintedSeason = currentSeason;
      const showSeason = () => {
        paintedSeason = currentSeason;
        ground.setSeason(SEASON_GROUND[currentSeason], { spread: true });
        if (siteView) spreadGrass();
        treeSprites.forEach((sprite, { art }) => sprite.setTexture(treeArt(art)));
        decorView.update();
        showSnow();
        fetchWinter();
        grassShadow();
        showMessage('seasonStarts', { season: t(currentSeason) });
      };
      const treeSprites = new Map();
      // Trees go when something is built on them and grow back when it goes.
      const syncTrees = () => {
        const left = new Set(standingTrees());
        treeSprites.forEach((sprite, tree) => {
          if (left.has(tree)) return;
          sprite.destroy();
          treeSprites.delete(tree);
        });
        for (const tree of left) {
          const { art, x, y } = tree;
          if (treeSprites.has(tree) || !this.textures.exists(art)) continue;
          const p = cityIso(x, y);
          const source = this.textures.get(art).getSourceImage();
          treeSprites.set(tree, this.add.image(Math.round(p.x - source.width / 2), p.y - source.height + 2, treeArt(art))
            .setOrigin(0, 0).setDepth(p.y));
        }
      };
      syncTrees();

      // Bridge rails and piers over the pixel deck tiles stamped
      // into the ground. Deck cells are the road column where it
      // crosses bank and water, so the road joins the bridge with
      // no gap at either end. Palette colours, light from the left.
      bridgeCells.sort((a, b) => a[1] - b[1]);
      for (const [cellX, cellY] of bridgeCells) {
        const p = cityIso(cellX, cellY);
        if (riverKind(cellX + 4, cellY).startsWith('water')) {
          // Pier: stepped stone courses, lit left face, shaded right,
          // shadow on the water to the right. Rectangles only, so it
          // reads as the same pixel art as the deck (#16).
          g.fillStyle(paletteColor('W0')).fillRect(p.x + 4, p.y + 32, 18, 3);
          g.fillStyle(paletteColor('S2')).fillRect(p.x - 5, p.y + 8, 5, 24);
          g.fillStyle(paletteColor('S1')).fillRect(p.x, p.y + 8, 4, 24);
          g.fillStyle(paletteColor('S0')).fillRect(p.x + 4, p.y + 8, 2, 24);
          for (let course = 0; course < 4; course += 1) {
            g.fillStyle(paletteColor('S0'))
              .fillRect(p.x - 5, p.y + 13 + course * 6, 11, 1);
          }
          g.fillStyle(paletteColor('S3')).fillRect(p.x - 7, p.y + 5, 15, 3);
          g.fillStyle(paletteColor('S1')).fillRect(p.x - 7, p.y + 30, 13, 3);
        }
        for (const side of [-1, 1]) {
          const postX = p.x + side * 12;
          const postY = p.y + side * 6;
          g.fillStyle(paletteColor(side < 0 ? 'E1' : 'E0'))
            .fillRect(postX - 1, postY - 9, 3, 9);
          g.fillStyle(paletteColor('E2')).fillRect(postX - 2, postY - 11, 5, 2);
        }
      }
      if (bridgeCells.length > 1) {
        // Rails as stair-stepped pixel segments along the deck edge
        // (+y direction: screen -24,+12 per cell), not smooth lines.
        for (const side of [-1, 1]) {
          const first = cityIso(bridgeCells[0][0], bridgeCells[0][1]);
          const last = cityIso(
            bridgeCells[bridgeCells.length - 1][0],
            bridgeCells[bridgeCells.length - 1][1]);
          const fromX = first.x + side * 12;
          const fromY = first.y + side * 6 - 11;
          const steps = Math.max(1, Math.round(Math.abs(last.x - first.x) / 4));
          for (let step = 0; step <= steps; step += 1) {
            const rx = Math.round(fromX + (last.x - first.x) * step / steps);
            const ry = Math.round(fromY + (last.y - first.y) * step / steps);
            g.fillStyle(paletteColor(side < 0 ? 'E1' : 'E0'))
              .fillRect(rx - 2, ry, 5, 3);
            g.fillStyle(paletteColor('E2')).fillRect(rx - 2, ry, 5, 1);
          }
        }
      }

      // Buildings, houses and walls come from the city state; the views
      // map keeps their sprites off the state objects.
      const houseSprites = new Map();
      const showHouse = (home) => {
        houseSprites.get(home)?.destroy();
        const { art, x, y } = housePlace(home);
        houseSprites.set(home, placeArt(art, x, y));
      };
      // A little arrow over a house that just got better or worse.
      const markChange = (home, change) => {
        const place = housePlace(home);
        const { x, y } = labelPoint(place.art, place.x, place.y);
        const mark = this.add.graphics().setDepth(LABEL_DEPTH - 1).setPosition(Math.round(x), Math.round(y));
        mark.fillStyle(paletteColor(change > 0 ? 'Y1' : 'R'));
        for (let row = 0; row < 5; row += 1) {
          mark.fillRect(-row - 1, change > 0 ? row - 9 : -row, row * 2 + 3, 1);
        }
        mark.fillRect(-1, change > 0 ? -4 : -9, 3, 5);
        this.time.delayedCall(2500, () => mark.destroy());
      };
      city.residences.forEach(showHouse);
      const wallSprites = new Map();
      // Where the aqueduct goes through, its picture has the wall in it (#73).
      const crossed = ({ x, y }) => city.aqueducts.some((piece) => piece.x === x && piece.y === y
        && aqueductArt(city, piece).includes('-wall'));
      const showWalls = () => {
        wallSprites.forEach((sprite, wall) => {
          if (city.walls.includes(wall) && !crossed(wall)) return;
          sprite.destroy();
          wallSprites.delete(wall);
        });
        for (const wall of city.walls) if (!wallSprites.has(wall) && !crossed(wall)) wallSprites.set(wall, placeArt(wall.kind, wall.x, wall.y));
        const sign = landmarkLabels.find(({ key }) => key === 'walls');
        const top = cityIso(7, areasOf(city)[0].north);
        sign?.text.setPosition(top.x, top.y - 46);
      };
      showWalls();
      let warehouseLevel = warehouseFillLevel(totalStock(city.stock), shelfRoom());
      const artOf = (building) => artFor(building, { warehouseLevel, crowded: festivalOn(city)?.size === 'big', festival: Boolean(festivalOn(city)) });
      const buildingSprites = new Map();
      // Swap in the picture that matches the building's state now, e.g.
      // the warehouse filling up or the market being finished. The
      // pictures of one building differ in height, so place it again.
      const showBuilding = (building) => {
        const art = artOf(building);
        const shown = buildingSprites.get(building);
        if (shown?.art === art) return;
        shown?.sprites.forEach((sprite) => sprite.destroy());
        // The circus (#174) is drawn as two halves, each sorted by its
        // own middle; everything else is the one picture.
        const sprites = halvesOf(art, building.x, building.y)
          .map(({ art: half, x, y }) => placeArt(half, x, y));
        buildingSprites.set(building, { art, sprite: sprites[0], sprites });
      };
      city.buildings.forEach(showBuilding);
      // The aqueduct (#73). Water moves in a fountain that has any.
      placeArt('aqueduct-source', ...city.spring);
      const waterSprites = new Map(); // piece -> { art, sprite }
      const running = new Map(); // fountain -> the moving picture over it
      const showWater = () => {
        waterSprites.forEach(({ sprite }, piece) => {
          if (city.aqueducts.includes(piece)) return;
          sprite.destroy();
          waterSprites.delete(piece);
        });
        for (const piece of city.aqueducts) {
          const art = aqueductArt(city, piece);
          const shown = waterSprites.get(piece);
          if (shown?.art === art) continue;
          shown?.sprite.destroy();
          waterSprites.set(piece, { art, sprite: placeArt(art, piece.x, piece.y) });
        }
        running.forEach((sprite, fountain) => {
          if (city.buildings.includes(fountain) && fountain.wet) return;
          sprite.destroy();
          running.delete(fountain);
        });
        for (const fountain of city.buildings) {
          if (fountain.kind !== 'fountain' || !fountain.wet || running.has(fountain) || !this.textures.exists('fountain')) continue;
          const { x, y } = cityIso(fountain.x, fountain.y);
          running.set(fountain, this.add.sprite(x - 20, y + th / 2 - 52, 'fountain', 0).setOrigin(0, 0).setDepth(y + 0.5));
        }
        showWalls();
      };
      showWater();

      // The workshops and their carts (#53) fill the warehouse, the houses
      // and the ship (#42) empty it. The picture follows fill thirds.
      const advanceWarehouse = (gameDeltaSeconds) => {
        advanceWorkshops(city, gameDeltaSeconds / SECONDS_PER_DAY);
        workshopView.update();
        warehouseLevel = warehouseFillLevel(totalStock(city.stock), shelfRoom());
        showBuilding(buildingOf(city, 'warehouse'));
      };

      // A walker's true position is fractional; the sprite is drawn on
      // whole map pixels so it shares the ground's pixel grid. Shadows
      // are one palette step darker than the paving or grass below.
      const shadowTexture = (key, colour, rx, ry) => {
        const texture = this.textures.exists(key) ? this.textures.get(key) : this.textures.createCanvas(key, rx * 2, ry * 2);
        const context = texture.getContext();
        context.fillStyle = PALETTE[colour];
        for (let py = 0; py < ry * 2; py += 1) {
          for (let px = 0; px < rx * 2; px += 1) {
            if (((px + 0.5 - rx) / rx) ** 2 + ((py + 0.5 - ry) / ry) ** 2 < 1) context.fillRect(px, py, 1, 1);
          }
        }
        texture.refresh();
      };
      shadowTexture('shadow-road', 'S1', 5, 2);
      const grassShadow = () => shadowTexture('shadow-grass', SEASON_GROUND[currentSeason].G1 ?? 'G1', 5, 2);
      grassShadow();
      shadowTexture('shadow-cart', 'S1', 13, 6);
      const showPerson = (person) => {
        const { width, anchorX, anchorY } = frameOf(person.look);
        const { row, flip } = person.facing;
        const x = Math.round(person.x);
        const y = Math.round(person.y);
        person.sprite
          .setTexture(`people-${person.look}`, row * WALK_FRAMES + (person.standing ? 1 : walkFrame(person.distance)))
          .setFlipX(flip)
          .setPosition(x - (flip ? width - anchorX : anchorX), y - anchorY)
          .setDepth(person.y + 3);
        person.shadow.setPosition(x + 2 - person.shadow.width / 2, y - person.shadow.height / 2)
          .setDepth(person.y + 2.9);
      };
      const makePerson = (gridX, gridY, look, { ground = 'road', standing = false, heading = [0, 1] } = {}) => {
        const { x, y } = cityIso(gridX, gridY);
        const person = {
          look, x, y, standing, facing: facingFor(...heading), distance: 0, route: [], index: 1,
          shadow: this.add.image(0, 0, look.startsWith('cart') ? 'shadow-cart' : `shadow-${ground}`).setOrigin(0, 0),
          sprite: this.add.sprite(0, 0, `people-${look}`).setOrigin(0, 0)
        };
        showPerson(person);
        return person;
      };
      const removePerson = (person) => {
        person.sprite.destroy();
        person.shadow.destroy();
      };

      const workshopView = createWorkshopView({ city, cityIso, makePerson, removePerson, showPerson, facingFor });

      // The legion guards the gate on the road to Rome.
      const guards = [];
      const postGuards = () => {
        if (!hasWall(city) || guards.some(({ who }) => who.is === 'soldier')) return;
        for (const [x, y] of GUARDS) {
          guards.push(Object.assign(makePerson(x, y, 'soldier', { ground: 'grass', standing: true }), { who: { is: 'soldier', at: [x, y] } }));
        }
      };
      postGuards();

      landmarkLabels = [
        { key: 'walls', text: this.add.text(cityIso(7, areasOf(city)[0].north).x, cityIso(7, areasOf(city)[0].north).y - 46, t('walls'), { fontFamily: LABEL_FONT, fontSize: labelSize(), color: PALETTE.K, backgroundColor: PALETTE.P3, padding: { x: 4, y: 2 } }).setOrigin(0.5) },
        { key: 'legion', text: this.add.text(cityIso(16, 4).x, cityIso(16, 4).y - 24, t('legion'), { fontFamily: LABEL_FONT, fontSize: labelSize(), color: PALETTE.K, backgroundColor: PALETTE.P3, padding: { x: 4, y: 2 } }).setOrigin(0.5) }
      ];

      // Houses and facilities are the state objects themselves, so
      // residents/workers the simulation updates are the city's own
      // numbers. Render attachments (labels, artwork, routes) live in
      // these Maps, never on the state objects: the state stays plain
      // data so saving it (#6) cannot drag Phaser objects along.
      const houses = city.residences;
      // A little sign over a building that is short of staff (#7): the
      // picture itself stays solid.
      if (!this.textures.exists('needs-staff')) {
        const rows = ['.KKKKKKKKK.', 'KPPPPPPPPPK', 'KPPPPRPPPPK', 'KPPPRRRPPPK', 'KPPPRRRPPPK', 'KPPPPRPPPPK',
          'KPPPPRPPPPK', 'KPPPPPPPPPK', 'KPPPPRPPPPK', 'KPPPPPPPPPK', '.KKKPPPKKK.', '....KPK....', '.....K.....'];
        const texture = this.textures.createCanvas('needs-staff', 11, 13);
        const context = texture.getContext();
        rows.forEach((row, y) => [...row].forEach((cell, x) => {
          if (cell === '.') return;
          context.fillStyle = PALETTE[cell === 'P' ? 'P3' : cell];
          context.fillRect(x, y, 1, 1);
        }));
        texture.refresh();
      }
      const tilesInUse = () => new Set([
        ...standing().filter(({ art }) => !art.startsWith('wall-gate'))
          .flatMap(({ art, x, y }) => footprint(art, x, y).map(([a, b]) => `${a},${b}`))
      ]);
      let buildingTiles = tilesInUse();
      const harbour = createHarbourView({
        city, placeArt, cityIso, isFree: (x, y) => !roadKeys.has(`${x},${y}`) && !buildingTiles.has(`${x},${y}`)
      });
      let shipPhases = harbour.update();
      const isWalkableRoad = ([x, y]) =>
        roadKeys.has(`${x},${y}`) && !buildingTiles.has(`${x},${y}`);
      const validateRoadRoute = (route) => {
        if (route.some((tile) => !isWalkableRoad(tile))) {
          throw new Error('A citizen route crosses a building footprint or leaves the road');
        }
        return route;
      };
      const roadNeighbors = ([x, y]) => [[x + 1,y],[x - 1,y],[x,y + 1],[x,y - 1]]
        .filter(isWalkableRoad);
      const findRoadPath = (start, end) => {
        const queue = [[start]];
        const visited = new Set([`${start[0]},${start[1]}`]);
        while (queue.length) {
          const path = queue.shift();
          const current = path[path.length - 1];
          if (current[0] === end[0] && current[1] === end[1]) return path;
          roadNeighbors(current).forEach((next) => {
            const key = `${next[0]},${next[1]}`;
            if (!visited.has(key)) {
              visited.add(key);
              queue.push([...path, next]);
            }
          });
        }
        return [];
      };
      // Public buildings the player orders (#1) join the starting
      // temple and theater here when they are finished, recruiter and
      // all, so staffing, labels and immigration see them at once.
      const facilities = [];
      const facilityViews = new Map();
      const recruiters = [];
      let mapLabels = null;
      // A recruiter for a building with no fixed route walks the roads
      // past the most lived-in homes within a short loop and back.
      const recruiterRoute = (facility) => {
        if (!facility.access && RECRUITER_ROUTES[facility.kind]) return RECRUITER_ROUTES[facility.kind];
        const beside = footprint(artOf(facility), facility.x, facility.y)
          .flatMap(([x, y]) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]])
          .filter(isWalkableRoad);
        const start = (facility.access && isWalkableRoad(facility.access))
          ? facility.access : beside[0];
        if (!start) return [[facility.x, facility.y]];
        const homesBeside = ([x, y]) => houses.filter((house) => house.residents > 0
          && Math.abs(house.x - x) + Math.abs(house.y - y) === 1).length;
        const parent = new Map([[`${start[0]},${start[1]}`, null]]);
        const score = new Map([[`${start[0]},${start[1]}`, { homes: homesBeside(start), depth: 0 }]]);
        const queue = [start];
        let best = start;
        while (queue.length) {
          const current = queue.shift();
          const key = `${current[0]},${current[1]}`;
          const depth = score.get(key).depth ?? 0;
          if (score.get(key).homes > score.get(`${best[0]},${best[1]}`).homes
            || (score.get(key).homes === score.get(`${best[0]},${best[1]}`).homes && depth > (score.get(`${best[0]},${best[1]}`).depth ?? 0))) {
            best = current;
          }
          if (depth >= 16) continue;
          for (const next of roadNeighbors(current)) {
            const nextKey = `${next[0]},${next[1]}`;
            if (parent.has(nextKey)) continue;
            parent.set(nextKey, current);
            score.set(nextKey, { homes: score.get(key).homes + homesBeside(next), depth: depth + 1 });
            queue.push(next);
          }
        }
        const path = [];
        for (let at = best; at; at = parent.get(`${at[0]},${at[1]}`)) path.unshift(at);
        return [...path, ...path.slice(0, -1).reverse()];
      };
      const addFacility = (facility) => {
        if (facilityViews.has(facility)) return;
        facilities.push(facility);
        const at = labelPoint(artOf(facility), facility.x, facility.y);
        const view = {
          route: recruiterRoute(facility),
          needsStaff: this.add.image(Math.round(at.x) - 5, Math.round(at.y) - 8, 'needs-staff')
            .setOrigin(0, 0).setDepth(LABEL_DEPTH - 3),
          label: this.add.text(at.x, at.y, '', {
            fontFamily: LABEL_FONT, fontSize: labelSize(),
            color: PALETTE.K,
            backgroundColor: PALETTE.P3,
            padding: { x: 4, y: 2 }
          }).setOrigin(0.5).setDepth(LABEL_DEPTH)
        };
        facilityViews.set(facility, view);
        const sprite = makePerson(view.route[0][0], view.route[0][1], 'recruiter');
        sprite.route = validateRoadRoute(view.route);
        sprite.index = 1;
        sprite.facility = facility;
        sprite.marker = this.add.text(sprite.x, sprite.y - 24, t('recruiter'), {
          fontFamily: LABEL_FONT, fontSize: labelSize(),
          color: PALETTE.K,
          backgroundColor: PALETTE.P3,
          padding: { x: 2, y: 1 }
        }).setOrigin(0.5).setDepth(LABEL_DEPTH);
        recruiters.push(sprite);
        if (mapLabels) {
          detailLabels.push(view.label, sprite.marker);
          mapLabels.push(view.label, sprite.marker);
          view.label.setVisible(detailLabelsVisible);
          sprite.marker.setVisible(detailLabelsVisible);
        }
      };
      city.buildings.filter((building) => building.public).forEach(addFacility);

      const site = buildingOf(city, 'market');
      const sitePosition = labelPoint('market', site.x, site.y);
      const siteLabel = this.add.text(sitePosition.x, sitePosition.y, '', {
        fontFamily: LABEL_FONT, fontSize: labelSize(),
        color: PALETTE.K,
        backgroundColor: PALETTE.P3,
        padding: { x: 4, y: 2 }
      }).setOrigin(0.5);
      const updateSiteLabel = () => {
        const stage = site.progress < 30 ? t('foundation')
          : site.progress < 68 ? t('wallsStage') : t('roofStage');
        siteLabel.setText(`${t('construction')} · ${t('market')} · ${stage} ${Math.floor(site.progress)}%`);
        refreshSelection();
      };
      const roadLabelPosition = cityIso(19, 17);
      const roadLabel = this.add.text(roadLabelPosition.x + 48, roadLabelPosition.y - 18, t('roadToRome'), {
        fontFamily: LABEL_FONT, fontSize: labelSize(),
        color: PALETTE.K,
        backgroundColor: PALETTE.P3,
        padding: { x: 4, y: 2 }
      }).setOrigin(0.5);
      roadSign = roadLabel;

      // Newcomers walk in from the road to Rome, through the east gate.
      let reachableRoadKeys = reachableRoads(city);
      const accessRoadFor = (plot) => roadNeighbors([plot.x, plot.y])
        .find(([x, y]) => reachableRoadKeys.has(`${x},${y}`));
      const immigrants = [];
      const pendingFor = (house) => immigrants.filter((immigrant) => immigrant.home === house).length;
      // Builders at each site: the market and whatever the player ordered.
      const crews = new Map();
      const HOUSEHOLD = 4; // people who arrive together
      let immigrationTimer = 4;
      const refreshSimulation = () => {
        facilities.forEach((facility) => {
          const view = facilityViews.get(facility);
          view.needsStaff.setVisible(!storyView?.isOpen && facility.workersAssigned < facility.workersRequired); // no free-city marks in the story (#202)
          view.label.setText(describe(facility));
        });
        recruiters.forEach((recruiter) => recruiter.marker.setText(t('recruiter')));
        roadLabel.setText(t('roadToRome'));
        if (site.complete) siteLabel.setText(t('market'));
        else updateSiteLabel();
        refreshSelection();
      };
      // Tap a building to read about it: one label at a time, on top (#7).
      const repairText = ({ fire }) => fill('repairing', { days: Math.max(1, fire.until - city.events.day) });
      // "Clay 3 · pottery 1, next batch in 6 days", or why it stands still.
      function worksText(works) {
        const { good, raw } = chainOf(works.kind);
        const hands = handsIn(city).get(works);
        const state = worksState(city, works, hands);
        if (isSite(works.kind)) {
          return `${t(`good_${raw}`)} ${Math.floor(works.store)}/${PILE}\n${t(`site_${state}`)}`;
        }
        return `${t(`good_${raw}`)} ${works.raw} · ${t(`good_${good}`)} ${works.made}\n${state === 'working'
          ? fill('works_working', { days: works.batch === null ? 6 : daysLeft(works, hands) }) : t(`works_${state}`)}`;
      }
      function describe(thing) {
        if (thing.residents !== undefined) {
          const survey = surveyHomes(city);
          const needs = homeNeeds(city, thing, survey) ?? 'ready';
          if (thing.fire) return `${t('house')} · ${t('level')} ${thing.level + 1}\n${repairText(thing)}`;
          const wish = needs === 'road' ? t('needsRoad') : t(`home_${needs}`)
            ?? fill('home_lacks', { list: missingServices(thing, survey).map((kind) => t(`label_${kind}`) ?? t(kind)).join(t('listComma')) });
          const title = thing.villa ? t(thing.villa.until !== undefined ? 'villaBuildingTitle' : 'villa') : `${t('house')} · ${t('level')} ${thing.level + 1}`;
          return `${title}\n${t('residents')} ${thing.residents}/${thing.capacity} · ${wish}`;
        }
        const name = t(`label_${thing.kind}`) ?? t(thing.kind);
        const water = thing.kind === 'fountain' || (thing.kind === 'bathhouse' && thing.wet) ? `${t(thing.wet ? 'waterOn' : 'waterOff')}` : '';
        const serves = SERVICE_RANGE[thing.kind] ? `\n${[water, isServing(thing)
          ? fill('serves', { count: homesReached(city.residences, thing.kind, tilesOfBuilding(thing), rangeOf(thing)).length })
          : thing.kind === 'fountain' && !thing.wet ? '' : t('closed')].filter(Boolean).join(' · ')}` : '';
        if (thing.fire) return `${name}\n${repairText(thing)}`;
        if (thing.public) {
          const short = thing.workersAssigned < thing.workersRequired ? ` · ${t('idle')}` : '';
          return `${name} · ${t('staffing')} ${thing.workersAssigned}/${thing.workersRequired}${short}${serves}`;
        }
        if (thing === site && !site.complete) return `${t('construction')} · ${t('market')} · ${Math.floor(site.progress)}%`;
        const detail = {
          granary: () => `${t('food')} ${Math.round(city.foodStock)}`,
          warehouse: () => `${t('goods')} ${Math.floor(totalStock(city.stock))}/${shelfRoom()}\n${
            Object.entries(city.stock).map(([good, amount]) => `${t(`good_${good}`)} ${Math.floor(amount)}`).join(' · ')}`,
          'wheat-farm': () => `${t('monthlyFood')} ${MONTHLY_FOOD_PER_FARM * harvestOf(city)}`,
          'vegetable-farm': () => `${t('monthlyFood')} ${MONTHLY_FOOD_PER_VEGETABLE_FARM * harvestOf(city)}`
        }[thing.kind] ?? (chainOf(thing.kind) && (() => worksText(thing)));
        return detail ? `${name} · ${detail()}` : `${name}${serves}`;
      }
      let selected = null;
      let followed = null; // the person the card is about (#54)
      let followedSaid = 0;
      const selectionLabel = this.add.text(0, 0, '', {
        fontFamily: LABEL_FONT, fontSize: labelSize(), color: PALETTE.K, backgroundColor: PALETTE.P3, padding: { x: 6, y: 4 }, align: 'center'
      }).setOrigin(0.5, 1).setDepth(LABEL_DEPTH + 1).setVisible(false);
      function refreshSelection() {
        if (!selected) return;
        selectionLabel.setText(describe(selected).split('\n')[0]); // the card has the rest (#128)
        detailCard.render();
      }
      // The ground a building looks after (#43), marked under everything.
      let rangeMarks = [];
      const showRange = (kind, tiles, range = SERVICE_RANGE[kind]) => {
        rangeMarks.forEach((mark) => mark.destroy());
        rangeMarks = !SERVICE_RANGE[kind] ? [] : tilesReached(kind, tiles, range)
          .filter(([x, y]) => isInsideWalls(city, x, y))
          .map(([x, y]) => placeArt('mark-range', x, y).setDepth(-0.35));
      };
      function select(thing) {
        if (thing?.residents !== undefined) tutorial.note('look');
        selected = thing;
        followed = null;
        diarySheet.offer(null);
        showRange(thing?.kind, thing && SERVICE_RANGE[thing.kind] ? tilesOfBuilding(thing) : [], thing ? rangeOf(thing) : undefined);
        selectionLabel.setVisible(Boolean(thing));
        if (!thing) {
          detailCard.close();
          return;
        }
        detailCard.show(thing);
        const place = thing.residents !== undefined ? housePlace(thing) : { art: artOf(thing), x: thing.x, y: thing.y };
        const at = labelPoint(place.art, place.x, place.y);
        refreshSelection();
        // Keep the whole label on screen when the building is at the edge.
        selectionLabel.setScale(1 / camera.zoom);
        const half = selectionLabel.displayWidth / 2 + 4;
        const middle = camera.scrollX + camera.width / 2;
        const reach = Math.max(0, camera.width / camera.zoom / 2 - half);
        selectionLabel.setPosition(
          Math.round(Phaser.Math.Clamp(at.x, middle - reach, middle + reach)), Math.round(at.y) + 6);
        // Bring it out from under the card (#128).
        const card = document.getElementById('detail-card').getBoundingClientRect();
        const foot = cityIso(thing.x, thing.y);
        const [footX, footY] = [(foot.x - camera.worldView.x) * camera.zoom, (foot.y + th / 2 - camera.worldView.y) * camera.zoom];
        if (card.top > camera.height / 3 && footX > card.left && footY > card.top) {
          panTarget = { x: card.width < camera.width * 0.7 ? camera.midPoint.x + (footX - card.left + 40) / camera.zoom : camera.midPoint.x, y: card.width < camera.width * 0.7 ? camera.midPoint.y : foot.y + (camera.height - card.top) / 2 / camera.zoom - 20 };
        }
      }
      // The info map (#128): houses take the colour of their answer and a sign
      // that says it without colour; what the question is not about goes grey.
      const INFO_COLOURS = { good: 0x9be06a, fair: 0xffd84a, poor: 0xff6a6a };
      let infoSigns = [];
      const infoSign = (level) => {
        const key = `info-${level}`;
        if (this.textures.exists(key)) return key;
        const texture = this.textures.createCanvas(key, 13, 13);
        const context = texture.getContext();
        context.fillStyle = PALETTE.K;
        context.fillRect(0, 0, 13, 13);
        context.fillStyle = PALETTE[{ good: 'G3', fair: 'Y1', poor: 'R' }[level]] ?? PALETTE.P3;
        context.fillRect(1, 1, 11, 11);
        context.fillStyle = level === 'poor' ? PALETTE.P3 : PALETTE.K;
        const dots = { good: [[3, 6], [4, 7], [5, 8], [6, 7], [7, 6], [8, 5], [9, 4]], fair: [3, 4, 5, 6, 7, 8, 9].map((x) => [x, 6]),
          poor: [3, 4, 5, 6, 7, 8, 9].flatMap((at) => [[at, at], [at, 12 - at]]) }[level];
        dots.forEach(([x, y]) => context.fillRect(x, y, level === 'poor' ? 1 : 1, level === 'poor' ? 1 : 2));
        texture.refresh();
        return key;
      };
      const showInfo = (map) => {
        infoSigns.forEach((sign) => sign.destroy());
        infoSigns = [];
        const paint = (sprite, colour) => {
          if (!sprite?.setTint) return;
          if (colour === null) sprite.clearTint();
          else sprite.setTint(colour);
        };
        const pictures = [...houseSprites, ...[...buildingSprites].flatMap(([building, { sprites }]) => sprites.map((sprite) => [building, sprite]))];
        const helpers = new Set(map?.helpers);
        for (const [thing, sprite] of pictures) {
          const level = map?.levels.get(thing);
          paint(sprite, !map ? null : level ? INFO_COLOURS[level] : helpers.has(thing) ? null : 0x8a8a8a);
          if (!level) continue;
          const place = thing.residents !== undefined ? housePlace(thing) : { art: artOf(thing), x: thing.x, y: thing.y };
          const at = labelPoint(place.art, place.x, place.y);
          infoSigns.push(this.add.image(Math.round(at.x) - 6, Math.round(at.y) - 2, infoSign(level)).setOrigin(0, 0).setDepth(LABEL_DEPTH - 4));
        }
      };
      const { textures } = this;
      // The front-most picture with a solid pixel under the finger.
      function thingAt(screenX, screenY) {
        const { x, y } = camera.getWorldPoint(screenX, screenY);
        return frontMost(x, y);
      }
      function frontMost(x, y) {
        const pictures = [
          ...houseSprites,
          ...[...buildingSprites].flatMap(([building, { sprites }]) => sprites.map((sprite) => [building, sprite]))
        ].filter(([, sprite]) => sprite.texture && textures.getPixelAlpha(
          Math.floor(x - sprite.x), Math.floor(y - sprite.y), sprite.texture.key) > 0);
        pictures.sort((a, b) => b[1].depth - a[1].depth);
        return pictures[0]?.[0] ?? null;
      }
      const onShip = (x, y) => harbour.shipSprites().some((sprite) => sprite.texture && textures.getPixelAlpha(
        Math.floor(x - sprite.x), Math.floor(y - sprite.y), sprite.texture.key) > 0);
      // A tap: move the order or pick what to take down when the bar is
      // open (#41), else tell about what is there.
      // Someone in the street (#54). Nobody stands still for a finger: it
      // counts within 20 screen pixels of the body or of the last few steps,
      // and at the moment it touches, not when it lifts.
      let trailAt = 0;
      const peopleOut = () => [
        ...guards, ...workshopView.people(), ...walkers, ...recruiters, ...immigrants.map(({ sprite }) => sprite), ...[...crews.values()].flat()
      ];
      const personAt = (screenX, screenY) => {
        const at = camera.getWorldPoint(screenX, screenY);
        const far = (person) => {
          const { x, y } = person;
          const [backX, backY] = [(person.wasX ?? x) - x, (person.wasY ?? y) - y];
          const along = Phaser.Math.Clamp(
            ((at.x - x) * backX + (at.y - y + 9) * backY) / (backX ** 2 + backY ** 2 || 1), 0, 1);
          return Math.hypot(x + backX * along - at.x, y + backY * along - 9 - at.y) * camera.zoom;
        };
        // A guest among others on the same spot comes first: they are seldom here (#114).
        const rank = (person) => far(person) - (EVERYONE.includes(person.who?.is) ? 6 : 0);
        return peopleOut().filter((person) => !sky.isAway(person) && far(person) <= 20).sort((a, b) => rank(a) - rank(b))[0] ?? null;
      };
      const rememberSteps = () => {
        if (this.time.now - trailAt < 200) return;
        trailAt = this.time.now;
        peopleOut().forEach((person) => {
          [person.wasX, person.wasY] = [person.atX ?? person.x, person.atY ?? person.y];
          [person.atX, person.atY] = [person.x, person.y];
        });
      };
      const whoIs = (person) => {
        if (person.facility) return { is: 'recruiter', facility: person.facility };
        const { who } = person;
        if (who.is === 'citizen') return { ...who, to: person.route[person.index] ?? person.route[0] };
        if (who.is === 'cart') return { ...who, loaded: who.loaded ?? person.look !== 'cart-empty' };
        if (who.is === 'builder') return { ...who, arrived: person.arrived };
        return who;
      };
      const sayWho = () => {
        followedSaid = this.time.now;
        const words = personText(city, whoIs(followed), { t, fill, locale: activeLocale });
        if (selectionLabel.text !== words) selectionLabel.setText(words);
      };
      const showFollowed = () => {
        if (!followed) return;
        if (!followed.sprite.active) { // went in, or the work is done
          select(null);
          return;
        }
        if (this.time.now - followedSaid > 400) sayWho();
        selectionLabel.setScale(1 / camera.zoom)
          .setPosition(Math.round(followed.x), Math.round(followed.y) - 26);
        diarySheet.place((followed.x - camera.worldView.x) * camera.zoom, (followed.y - camera.worldView.y + 14) * camera.zoom);
        if (!dragState && !pinchActive) panTarget = { x: followed.x, y: followed.y - 24 };
      };
      // The first time someone special is noticed they give their gift (#56).
      const greet = (id) => {
        if (!meetVisitor(city, id)) return;
        showMessage(`met_${id}`);
        renderStats();
        checkBadges();
        codexSheet.render();
        autosave();
      };
      const follow = (person) => {
        select(null);
        greet(person.who?.is);
        followed = person;
        sayWho();
        diarySheet.offer(person.who?.is === 'citizen' ? person.who.index : null);
        selectionLabel.setVisible(true);
        showFollowed();
        // Their home lights up for a moment.
        const { who } = person;
        const home = who?.is === 'citizen' ? citizenOf(city, who.index)?.home : who?.home;
        if (!home) return;
        const light = placeArt('mark-ok', home.x, home.y).setDepth(LABEL_DEPTH - 1);
        this.tweens.add({ targets: light, alpha: 0.2, duration: 350, yoyo: true, repeat: 3, onComplete: () => light.destroy() });
      };
      touched = (screenX, screenY) => (order || planning || decorBar.isOpen ? null : personAt(screenX, screenY));
      const tapAt = (screenX, screenY, person) => {
        if (person && !order && !planning && person.sprite.active) {
          follow(person);
          return;
        }
        const thing = thingAt(screenX, screenY);
        const { x, y } = camera.getWorldPoint(screenX, screenY);
        const grid = gridAt(x, y);
        const front = houseSprites.get(thing) ?? buildingSprites.get(thing)?.sprite;
        if (planning) {
          tapBlueprint(Math.floor(grid.x), Math.floor(grid.y));
          return;
        }
        if (decorBar.tap({ x: Math.floor(grid.x), y: Math.floor(grid.y) }, { item: decorView.pick(x, y, front?.depth), covered: Boolean(thing) })) return;
        const type = thing && (thing.residents !== undefined ? 'house' : 'building');
        if (!tapWithOrder({ x: Math.floor(grid.x), y: Math.floor(grid.y) }, thing && { type, item: thing })) {
          if (thing) sound.tap(thing);
          // The ship and the dock open the trade sheet (#42).
          if (thing?.kind === 'dock' || onShip(x, y)) {
            select(null);
            openTrade();
          } else select(thing);
        }
      };
      const recruitAtRoad = (recruiter, gridX, gridY) => {
        const facility = recruiter.facility;
        if (facility.workersAssigned >= facility.workersRequired) return;
        houses.forEach((house) => {
          if (facility.workersAssigned >= facility.workersRequired) return;
          const adjacent = Math.abs(house.x - gridX) + Math.abs(house.y - gridY) === 1;
          if (adjacent && house.workersRecruited + house.buildersAssigned < house.residents) {
            house.workersRecruited += 1;
            facility.workersAssigned += 1;
            refreshSimulation();
          }
        });
      };
      // Walk toward the next corner; true once the route is finished.
      const movePerson = (person, step) => {
        const targetGrid = person.route[person.index];
        if (!targetGrid) return true;
        const target = cityIso(targetGrid[0], targetGrid[1]);
        const dx = target.x - person.x;
        const dy = target.y - person.y;
        const remaining = Math.hypot(dx, dy);
        if (remaining > 0) {
          const alongX = dy / th + dx / tw;
          const alongY = dy / th - dx / tw;
          person.facing = Math.abs(alongX) > Math.abs(alongY)
            ? facingFor(alongX, 0) : facingFor(0, alongY);
        }
        const moved = Math.min(step, remaining);
        person.distance += moved;
        if (remaining <= step) {
          person.x = target.x;
          person.y = target.y;
          person.index += 1;
        } else {
          person.x += dx / remaining * moved;
          person.y += dy / remaining * moved;
        }
        showPerson(person);
        return person.index >= person.route.length;
      };
      // Up to three builders leave the nearest lived-in homes for the road
      // beside the site, and line up along that road.
      const sendCrew = (job, front) => {
        const paths = houses.filter((house) => house.residents > 0)
          .map((house) => accessRoadFor(house))
          .map((home) => (home ? findRoadPath(home, job.access) : []))
          .filter((path) => path.length > 0)
          .sort((a, b) => a.length - b.length)
          .slice(0, 3);
        if (!paths.length) paths.push([job.access]);
        const [roadX, roadY] = job.access;
        const alongX = roadKeys.has(`${roadX + 1},${roadY}`) || roadKeys.has(`${roadX - 1},${roadY}`);
        crews.set(job, paths.map((path, index) => Object.assign(
          makePerson(path[0][0], path[0][1], 'builder'),
          {
            route: path, index: 1, arrived: false, who: { is: 'builder', kind: job.kind },
            place: [(index - 1) * (alongX ? 14 : -14), (index - 1) * 7],
            heading: [front[0] - roadX, front[1] - roadY]
          }
        )));
      };
      const dismissCrew = (job) => {
        crews.get(job)?.forEach(removePerson);
        crews.delete(job);
      };
      const sendMarketCrew = () => {
        if (city.immigrantsArrived >= 3 && !site.complete && !crews.has(site)) sendCrew(site, [site.x, site.y]);
      };
      const launchImmigrant = () => {
        if (immigrants.length >= 2) return;
        // Food and jobs count too (#3 follow-up): when the outlook turns
        // negative, nobody new moves in even if houses stand empty.
        const vacantHousing = houses
          .filter((house) => !house.fire && accessRoadFor(house))
          .reduce((sum, house) => sum + Math.max(0, house.capacity - house.residents - pendingFor(house)), 0);
        const facilityJobs = facilities.reduce((sum, facility) => sum + facility.workersRequired, 0);
        if (immigrationOutlook(city, { vacantHousing, facilityJobs }).migration <= 0) return;
        // Among equally empty homes the newest goes first, so a house the
        // player just ordered soon has someone living in it.
        const home = chooseImmigrantHome([...houses].reverse(), pendingFor, (house) => !house.fire && !!accessRoadFor(house));
        const access = home && accessRoadFor(home);
        const path = access && findRoadPath(CITY_ENTRY, access);
        if (!home || !path || path.length === 0) return;
        const immigrant = makePerson(CITY_ENTRY[0], CITY_ENTRY[1], 'immigrant');
        immigrant.route = path;
        immigrant.index = 1;
        immigrant.who = { is: 'immigrant', home };
        immigrants.push({ sprite: immigrant, home });
      };
      const finishMarket = () => {
        site.complete = true;
        playSeen('built', [site.x, site.y]);
        showBuilding(site);
        siteLabel.setText(t('market'));
        dismissCrew(site);
      };

      // Building sites the player ordered: bare earth with stakes, and
      // the picture rising out of it row by row as the work goes on.
      const projectViews = new Map();
      const earthPatch = (tiles) => {
        const patch = this.add.graphics().setDepth(-0.5);
        for (const [x, y] of tiles) {
          const p = cityIso(x, y);
          polygon(patch, diamond(p.x, p.y - th / 2), paletteColor('E2'));
          patch.fillStyle(paletteColor('E1')).fillRect(p.x - 9, p.y - 1, 4, 1).fillRect(p.x + 3, p.y + 3, 5, 1)
            .fillRect(p.x + 1, p.y - 5, 3, 1);
        }
        return patch;
      };
      const projectArt = ({ kind }) => (kind === 'housing' ? houseArt({ level: 0 })
        : artFor({ kind: kind === 'farm' ? FARM_KIND : kind }));
      const projectImages = (plan) => {
        if (isDistrict(plan.kind)) return newWalls(plan.kind, city).map(({ kind, x, y }) => placeArt(kind, x, y));
        if (plan.kind === 'aqueduct') {
          const after = { ...city, aqueducts: [...city.aqueducts, ...plan.tiles.map(([x, y]) => ({ x, y }))] };
          return plan.tiles.map(([x, y]) => placeArt(aqueductArt(after, { x, y, wet: true }), x, y));
        }
        if (plan.kind !== 'road') {
          return halvesOf(projectArt(plan), plan.x, plan.y)
            .map(({ art, x, y }) => placeArt(art, x, y));
        }
        const own = new Set([...plan.tiles, plan.access].map(([x, y]) => `${x},${y}`));
        return plan.tiles.map(([x, y]) => {
          const p = cityIso(x, y);
          return this.add.image(p.x - tw / 2, p.y - th / 2, roadTile(x, y, (a, b) => own.has(`${a},${b}`)))
            .setOrigin(0, 0).setDepth(-0.4);
        });
      };
      // The blueprint on the ground (#156), faint when not planning.
      const blueprintView = createBlueprintView({ city, projectImages, placeArt, markDepth: LABEL_DEPTH - 1 });
      blueprintView.update(planning, planPick ?? -1);
      const showProgress = (project) => {
        const view = projectViews.get(project);
        if (project.kind === 'road') {
          view.images.forEach((image, index) => image.setVisible(project.progress / 100 * view.images.length >= index + 1));
          return;
        }
        if (isDistrict(project.kind)) {
          // Foundations first, then the wall goes up in two steps.
          const stage = Math.min(2, Math.floor(project.progress / 30));
          if (view.art === stage) return;
          view.images.forEach((image) => image.destroy());
          Object.assign(view, { art: stage, images: stage === 0 ? [] : newWalls(project.kind, city).map(({ kind, x, y }) => placeArt(
            kind === 'wall-tower' ? 'wall-new-tower-site' : kind === 'wall-gate-y' ? 'wall-new-gate-site-y'
              : `wall-new-site-${kind.at(-1)}-${stage}`, x, y)) });
          return;
        }
        if (project.kind === 'aqueduct') {
          const stage = project.progress < 34 ? 1 : project.progress < 67 ? 2 : 3;
          if (view.art === stage) return;
          view.images.forEach((image) => image.destroy());
          Object.assign(view, { art: stage, images: project.tiles.map((tile) => placeArt(aqueductSite(city, project.tiles, tile, project.progress), ...tile)) });
          return;
        }
        const art = siteArt(artTiles(projectArt(project)), project.progress, project.kind);
        if (view.art === art) return;
        view.images.forEach((image) => image.destroy());
        Object.assign(view, {
          art,
          images: halvesOf(art, project.x, project.y).map(({ art: half, x, y }) => placeArt(half, x, y))
        });
      };
      const bareGround = ([x, y]) => !roadKeys.has(`${x},${y}`) && !city.walls.some((wall) => wall.x === x && wall.y === y);
      const showProject = (project) => {
        projectViews.set(project, { patch: earthPatch(project.kind === 'aqueduct' ? project.tiles.filter(bareGround) : isDistrict(project.kind) ? [...newWalls(project.kind, city).map(({ x, y }) => [x, y]), ...project.streets] : project.tiles), images: project.kind === 'road' ? projectImages(project) : [] });
        showProgress(project);
        sendCrew(project, project.tiles[0]);
      };
      const hideProject = (project) => {
        const { patch, images } = projectViews.get(project);
        [patch, ...images].forEach((item) => item.destroy());
        projectViews.delete(project);
        dismissCrew(project);
      };
      const finishProject = (project) => {
        const added = completeProject(city, project);
        hideProject(project);
        if (isDistrict(project.kind)) {
          roadKeys = roadKeysOf(city);
          showWalls();
          postGuards();
          syncTrees();
          updateLanguage();
        } else if (project.kind === 'aqueduct') {
          syncTrees();
        } else if (project.kind === 'road') {
          roadKeys = roadKeysOf(city);
        } else if (project.kind === 'housing') {
          showHouse(added);
        } else {
          showBuilding(added);
          if (added.public) addFacility(added);
        }
        if (project.kind === 'aqueduct' || DRINKS.includes(project.kind) || isDistrict(project.kind)) showWater();
        decorView.update();
        buildingTiles = tilesInUse();
        reachableRoadKeys = reachableRoads(city);
        repaintAround([...project.tiles, ...(project.streets ?? [])]);
        refreshSimulation();
        showMessage(`built_${project.kind}`);
        playSeen('built', project.tiles?.[0] ?? [project.x, project.y]);
        if (project.kind === 'arch') sound.event('arch'); // (#162)
        if (project.kind === 'circus') showVisitors(); // race-day guests (#174)
        autosave();
        // What was drawn waiting for this street is ordered now (#156).
        if (project.kind === 'road') orderWaitingBlueprint();
        else refreshBlueprint();
      };

      // Rubble lies about for a few days where something stood (#41).
      const RUBBLE_DAYS = 8;
      let rubble = []; // { tiles, sprite, until }
      const clearRubble = (tiles = []) => {
        const covered = new Set(tiles.map(String));
        rubble = rubble.filter(({ tiles: own, sprite, until }) => {
          if (city.gameDay < until && !own.some((tile) => covered.has(String(tile)))) return true;
          sprite.destroy();
          return false;
        });
      };
      const leaveRubble = (x, y, [w, d]) => {
        const size = w > 1 ? 2 : 1;
        for (let i = 0; i < w; i += size) {
          for (let j = 0; j < d; j += size) {
            const art = size === 2 ? 'rubble-2x2' : `rubble-${terrainNoise(x - i, y - j) % 2 + 1}`;
            rubble.push({
              tiles: footprint(art, x - i, y - j), until: city.gameDay + RUBBLE_DAYS,
              sprite: placeArt(art, x - i, y - j).setDepth(-0.3)
            });
          }
        }
      };
      const removeFacility = (facility) => {
        const view = facilityViews.get(facility);
        const recruiter = recruiters.find((person) => person.facility === facility);
        const gone = [view.label, recruiter.marker];
        [view.needsStaff, ...gone].forEach((item) => item.destroy());
        removePerson(recruiter);
        recruiters.splice(recruiters.indexOf(recruiter), 1);
        facilities.splice(facilities.indexOf(facility), 1);
        facilityViews.delete(facility);
        detailLabels = detailLabels.filter((label) => !gone.includes(label));
        mapLabels = mapLabels.filter((label) => !gone.includes(label));
      };
      // After things went, came back or moved: what is in use, who walks
      // where, the trees and the ground.
      const showGround = (...grounds) => {
        showWater();
        roadKeys = roadKeysOf(city);
        buildingTiles = tilesInUse();
        reachableRoadKeys = reachableRoads(city);
        // Recruiters whose way is gone set out again on a new one.
        for (const recruiter of recruiters) {
          if (recruiter.route.every(isWalkableRoad)) continue;
          recruiter.route = validateRoadRoute(recruiterRoute(recruiter.facility));
          recruiter.index = 1;
          Object.assign(recruiter, cityIso(...recruiter.route[0]));
        }
        syncTrees();
        grounds.forEach(repaintAround);
        refreshSimulation();
      };
      const showDemolished = (things, { tiles }) => {
        select(null);
        for (const { type, item } of things) {
          if (type === 'site') hideProject(item);
          if (type === 'house') {
            houseSprites.get(item).destroy();
            houseSprites.delete(item);
            leaveRubble(item.villa?.x ?? item.x, item.villa?.y ?? item.y, item.villa ? [2, 2] : [1, 1]);
          }
          if (type === 'building') {
            const { art, sprites } = buildingSprites.get(item);
            sprites.forEach((sprite) => sprite.destroy());
            buildingSprites.delete(item);
            if (item.kind === 'circus') showVisitors(); // (#174)
            if (facilityViews.has(item)) removeFacility(item);
            leaveRubble(item.x, item.y, artTiles(art));
          }
        }
        showGround(tiles);
        refreshBlueprint();
      };
      // What came back or moved (#129), drawn where it stands now. `oldTiles`
      // is where it stood before, if anywhere.
      const showAgain = (things, tiles, oldTiles) => {
        select(null);
        decorView.update();
        clearRubble(tiles);
        for (const { type, item } of things) {
          if (type === 'house') showHouse(item);
          if (type !== 'building') continue;
          buildingSprites.get(item)?.sprites.forEach((sprite) => sprite.destroy());
          buildingSprites.delete(item);
          running.get(item)?.destroy(); // the water in a fountain
          running.delete(item);
          if (facilityViews.has(item)) removeFacility(item);
          showBuilding(item);
        }
        showGround(tiles, ...(oldTiles ? [oldTiles] : []));
        for (const { type, item } of things) {
          if (type === 'site') showProject(item);
          if (type === 'building' && item.public) addFacility(item);
        }
        refreshSimulation();
        refreshBlueprint();
      };

      // A district (#85): its outline, the new wall and streets, and the old
      // wall it takes down fading. The ground inside stays clear.
      const showDistrict = (plan) => {
        const { box } = DISTRICTS[plan.kind];
        showSite(box);
        const [w, e, n, s] = [box.west, box.east + 1, box.north, box.south + 1];
        const outline = [[w, n], [e, n], [e, s], [w, s]].map(([x, y]) => {
          const p = cityIso(x, y);
          return { x: p.x, y: p.y - th / 2 };
        });
        const frame = this.add.graphics().setDepth(-0.3); // on the ground, behind the roofs
        for (const [thick, colour] of [[5, 'K'], [2, plan.refused ? 'R' : 'T3']]) {
          frame.lineStyle(thick / camera.zoom, paletteColor(colour), 1).strokePoints(outline, true, true);
        }
        preview = [frame];
        if (plan.refused) return;
        if (plan.kind === 'district-north') {
          wallSprites.forEach((sprite, wall) => sprite.setAlpha(isOldWall(wall) ? 0.35 : 1));
        }
        const own = new Set([...plan.streets, plan.access].filter(Boolean).map(([x, y]) => `${x},${y}`));
        const has = (a, b) => own.has(`${a},${b}`) || roadKeys.has(`${a},${b}`);
        const streets = plan.streets.map(([x, y]) => {
          const p = cityIso(x, y);
          return this.add.image(p.x - tw / 2, p.y - th / 2, roadTile(x, y, has)).setOrigin(0, 0).setDepth(-0.4);
        });
        // Over the city, the ones in front last.
        const walls = projectImages(plan).map((image) => image.setDepth(SKY_DEPTH + 2 + image.depth / 100));
        preview.push(...[...streets, ...walls].map((image) => image.setAlpha(0.75)));
      };

      // Order preview: a see-through picture on marked tiles, over
      // everything else so it cannot hide behind a roof.
      let preview = [];
      const showPreview = (plan, { pan = true } = {}) => {
        preview.forEach((item) => item.destroy());
        preview = [];
        panTarget = null;
        showRange(null);
        wallSprites.forEach((sprite) => sprite.setAlpha(1));
        if (plan && isDistrict(plan.kind) && !plan.demolish) {
          select(null);
          showDistrict(plan);
          return;
        }
        leaveSite();
        if (!plan) return;
        select(null);
        const bad = plan.refused || plan.demolish;
        if (!bad) showRange(plan.kind, plan.tiles);
        // The marks lie over the picture, or it would hide the green.
        const marks = plan.tiles.map(([x, y]) => placeArt(bad ? 'mark-no' : 'mark-ok', x, y).setDepth(LABEL_DEPTH - 1));
        const pictures = bad ? [] : projectImages(plan)
          .map((image) => image.setAlpha(0.75).setDepth(LABEL_DEPTH - 2));
        preview = [...marks, ...pictures];
        const spots = plan.tiles.map(([x, y]) => cityIso(x, y));
        // A bobbing arrow, so the spot is easy to find among the roofs.
        const highest = Math.max(0, ...pictures.map((image) => spots[0].y - image.y));
        const arrow = this.add.graphics().setDepth(LABEL_DEPTH - 1);
        for (let row = 0; row < 7; row += 1) {
          arrow.fillStyle(paletteColor(row === 0 ? 'T3' : 'R')).fillRect(row - 7, row, 15 - row * 2, 1);
        }
        arrow.fillStyle(paletteColor('R')).fillRect(-2, -7, 5, 7);
        const middle = Math.round(spots.reduce((sum, { x }) => sum + x, 0) / spots.length);
        arrow.setPosition(middle, 0).setData('top', Math.round(spots[0].y - highest - 16));
        preview.push(arrow);
        if (!pan) return;
        panTarget = {
          x: spots.reduce((sum, { x }) => sum + x, 0) / spots.length,
          y: spots.reduce((sum, { y }) => sum + y, 0) / spots.length
        };
      };
      detailLabels = [
        ...facilities.map((facility) => facilityViews.get(facility).label),
        siteLabel,
        ...recruiters.map((recruiter) => recruiter.marker)
      ];
      // Labels read on top of every sprite.
      mapLabels = [...detailLabels, ...landmarkLabels.map(({ text }) => text), roadLabel];
      mapLabels.forEach((label) => label.setDepth(LABEL_DEPTH));
      mapLabels.push(selectionLabel);
      applyLabelVisibility();
      refreshSimulationLabels = refreshSimulation;
      refreshSimulation();

      // Townspeople and carts circle their routes for ever.
      const walkers = [
        ...STROLLERS.map(({ look }, index) => ({ look, route: wayOf(city, index), from: startOf(city, index), who: { is: 'citizen', index } })),
        ...CARTS.map((cart, index) => ({ look: cart.look, route: cartRoute(cart), cart, who: { is: 'cart', index } }))
      ].map(({ look, route, cart, who, from = route[0] }) => {
        routeTiles(route).forEach((tile) => validateRoadRoute([tile]));
        return Object.assign(makePerson(...from, look), { route, cart, who });
      });

      // More people in the streets for a big festival, and a prefect with a
      // bucket for each fire station (#44).
      const visitors = { reveller: [], prefect: [], circusGuest: [] };
      const keepWalking = (group, looks, routeOf = null) => {
        while (visitors[group].length > looks.length) {
          const walker = visitors[group].pop();
          walkers.splice(walkers.indexOf(walker), 1);
          removePerson(walker);
        }
        while (visitors[group].length < looks.length) {
          const index = visitors[group].length;
          const route = routeOf ? routeOf(index) : [...STROLLERS[index].route].reverse();
          const walker = Object.assign(makePerson(route[0][0], route[0][1], looks[index]), {
            route, who: { is: group, index, look: looks[index], festival: festivalOn(city)?.id }
          });
          visitors[group].push(walker);
          walkers.push(walker);
        }
      };
      // Race days (#174): guests come up the road to the circus and
      // stroll the street beside it while the festival lasts.
      const circusGuestRoute = (index) => {
        const circus = city.buildings.find(({ kind }) => kind === 'circus');
        const way = circus ? findRoadPath(circus.access, CITY_ENTRY).slice(0, 7) : [];
        const route = way.length > 1 ? [...way, ...way.slice(1, -1).reverse()] : [CITY_ENTRY, CITY_ENTRY];
        const at = (index * 2) % route.length;
        return [...route.slice(at), ...route.slice(0, at)];
      };
      const showVisitors = () => {
        keepWalking('reveller', festivalOn(city)?.size === 'big' ? STROLLERS.map(({ look }) => look) : []);
        keepWalking('prefect', city.buildings.filter((building) => building.kind === 'prefecture' && isServing(building))
          .slice(0, 3).map(() => 'prefect'));
        keepWalking('circusGuest',
          festivalOn(city) && hasCircus(city) ? STROLLERS.slice(0, CIRCUS.guests).map(({ look }) => look) : [],
          circusGuestRoute);
      };
      showVisitors();
      // The poet about the library, the merchant by the dock, the veteran
      // in by the east gate (#56). No label and no news of it.
      const beforeLibrary = () => {
        const roads = reachableRoads(city);
        const library = city.buildings.find(({ kind }) => kind === 'library');
        const beside = (x, y) => [[x, y + 1], [x + 1, y], [x - 1, y], [x, y - 1]].filter((tile) => roads.has(String(tile)));
        const start = library && tilesOfBuilding(library).flatMap(([x, y]) => beside(x, y))[0];
        if (!start) return null;
        const way = [start];
        while (way.length < 6) {
          const next = beside(...way.at(-1)).find((tile) => !way.some((other) => String(other) === String(tile)));
          if (!next) break;
          way.push(next);
        }
        return [...way, ...way.slice(1, -1).reverse()];
      };
      const special = new Map();
      let veteran = null;
      const showSpecial = () => {
        const here = visitorsHere(city);
        for (const [id, person] of special) {
          if (here.includes(id) || person === followed) continue;
          special.delete(id);
          walkers.splice(walkers.indexOf(person), 1);
          removePerson(person);
        }
        for (const id of here) {
          const route = !special.has(id) && (id === 'poet' ? beforeLibrary() : [...VISITOR_ROUTES[id], ...VISITOR_ROUTES[id].slice(1, -1).reverse()]);
          if (!route) continue;
          const person = Object.assign(makePerson(...route[0], id, { ground: id === 'trader' ? 'grass' : 'road' }), { route, who: { is: id } });
          special.set(id, person);
          walkers.push(person);
        }
        // Once his story is told he takes his post beside the guards.
        const post = veteranPost(city);
        if (post && !veteran && !special.has('veteran')) {
          veteran = Object.assign(makePerson(...post, 'veteran', { ground: 'grass', standing: true }), { who: { is: 'veteran', guards: true } });
          guards.push(veteran);
        }
      };
      advanceVisitors(city);
      showSpecial();
      const eventsView = createEventsView({ scene: this, city, placeArt, cityIso, isFree: (x, y) => !thingOn(city, x, y) });
      eventsView.update(0);
      // Animals and hearth smoke (#95), unless the player asked for calm.
      const critters = calm ? null : createCrittersView({ scene: this, city, cityIso, trees: () => [...standingTrees(), ...city.decor], people: () => walkers });
      const festive = createFestiveView({ scene: this, city, cityIso, trees: () => [...standingTrees(), ...city.decor], calm, glow: SKY_DEPTH + 1 }); // (#102)
      const riverLife = calm ? null : createRiverLifeView({ scene: this, city, cityIso, harbour, makePerson, movePerson, removePerson });
      const lighthouse = createLighthouseView({ scene: this, city, cityIso, depth: SKY_DEPTH + 1, calm }); // (#173)
      const storiesView = createStoriesView({ scene: this, city, cityIso, placeArt, walkers: () => walkers, calm, top: LABEL_DEPTH - 1 });
      storiesView.update();
      if (settings.get('saver')) critters?.show(false);
      const dockTile = () => { const dock = city.buildings.find(({ kind }) => kind === 'dock'); return dock ? [dock.x, dock.y] : null; };
      const tellEvents = (news) => {
        for (const { type, item, person, count, ...rest } of news) {
          const tune = tuneFor({ type, item, ...rest }, city.events.card); // (#162)
          if (tune) sound.event(tune);
          if (tune === 'raid' && shouldShowSeen(settings.get('seenSounds'), settings.get('effects'))) seenSounds.show('raid', city.events.card ? [city.events.card.x, city.events.card.y] : dockTile());
          if (type === 'story') {
            // What the city has to get ready for must not be missed (#115).
            (person === undefined ? showMessage : showNews)(rest.what, { ...rest, ...storyParams({ person, ...rest }, { t, locale: activeLocale }) });
            storiesView.show({ person, ...rest });
            renderStats();
          }
          if (type === 'card') eventCard.render();
          if (type.startsWith('petition')) {
            showMessage(type, { name: citizenName(person), count });
            if (type !== 'petitionLate') sound.play('goal');
            renderStats();
          }
          if (type.startsWith('senate')) {
            showMessage(type, { count });
            if (type === 'senateKept') sound.play('goal');
            renderStats();
          }
          if (!item) continue;
          if (city.residences.includes(item)) showHouse(item);
          else if (city.buildings.includes(item)) showBuilding(item);
          else continue;
          repaintAround(item.residents !== undefined ? [[item.x, item.y]] : tilesOfBuilding(item));
          showMessage(type === 'fire' ? 'fireStarted' : 'fireRepaired');
          if (type === 'fire') playSeen('fire', [item.x, item.y]); else sound.play('repaired');
        }
        if (news.length) autosave();
      };

      // The whole city as it stands, wherever the player is looking (#55).
      const wholeArea = () => photoArea([...city.walls, ...city.residences, ...city.buildings]
        .map(({ x, y }) => cityIso(x, y)), { width: groundWidth, height: groundHeight });
      // Not what the player is only trying out (#108): marks, a preview, and
      // the old wall see-through because a new district would replace it.
      const standingSprites = (lit = new Map(), walls = new Set(wallSprites.values())) => this.children.list
        .filter(({ type, visible, depth, texture }) => (type === 'Image' || type === 'Sprite') && visible
          && depth > -1 && depth < SKY_DEPTH && texture.key !== 'needs-staff' && !texture.key.startsWith('mark-'))
        .filter((sprite) => !preview.includes(sprite))
        .map((sprite) => {
          const { x, y, originX, originY, displayWidth, displayHeight, alpha, flipX, depth, frame } = sprite;
          return { x: x - originX * displayWidth, y: y - originY * displayHeight, alpha: walls.has(sprite) ? 1 : alpha, flipX, depth, frame, light: lit.get(sprite) };
        });
      const picture = (width) => takePhoto({
        area: wholeArea(), width, ground: groundTexture.canvas, sprites: standingSprites(), canvas: document.createElement('canvas')
      });
      // For a postcard (#76): the whole city or what is on screen.
      const shoot = ({ shape, whole, night }) => {
        const { x, y, width, height } = camera.worldView;
        const area = cardArea({ shape, whole, box: wholeArea(), view: { left: x, top: y, width, height } });
        const lit = new Map(night ? litHomes(city.residences, 1).map((home) => [houseSprites.get(home), { image: sky.lightOf(home) }]) : []);
        const canvas = document.createElement('canvas');
        perf.time('postcard', () => sky.byDay(() => drawPhoto({
          area, width: cardFrame(shape).window[2], ground: groundTexture.canvas, meadow: meadow(), canvas,
          sprites: standingSprites(lit), night: night && { ...CARD_NIGHT, torches: sky.torchesFor() }
        })));
        return canvas;
      };
      const photograph = () => {
        const facts = { city: city.chronicle.city, day: city.gameDay, population: city.population, place };
        sky.byDay(() => picture()).then((image) => album.add({ ...facts, image }))
          .then(() => albumSheet.refresh())
          .catch((error) => console.warn('Could not take a picture:', error));
      };

      const sky = createSkyView({
        scene: this, city, cityIso, world: { width: worldWidth, height: worldHeight }, depth: SKY_DEPTH,
        hiders: () => [
          ...houseSprites.values(), ...[...buildingSprites.values()].flatMap(({ sprites }) => sprites), ...wallSprites.values(), ...treeSprites.values(), ...decorView.sprites(),
          ...[...waterSprites.values()].map(({ sprite }) => sprite)
        ].filter(({ type, scene }) => type === 'Image' && scene),
        // Whoever has work to do or a feast to go to stays.
        people: () => walkers.filter(({ who }) => who.is !== 'reveller' && who.is !== 'prefect')
      });
      // ?sky=184 opens the page that many seconds into the round, to look at a
      // night without waiting for it.
      const opening = Number(new URLSearchParams(location.search).get('sky'));
      if (opening > 0) sky.skipTo(opening);
      city.projects.forEach(showProject);
      sendMarketCrew();
      sceneView = {
        shoot,
        isNight: () => sky.darkness > 0.5,
        takeCover: () => sky.byDay(() => picture(COVER_WIDTH)).then((image) => album.setCover(place, image)),
        showPreview,
        showBlueprint: () => blueprintView.update(planning, planPick ?? -1, true),
        showInfo,
        select,
        showDemolished,
        showAgain,
        showDecor: (tiles) => {
          decorView.update();
          clearRubble(tiles);
          repaintAround(tiles);
        },
        refuseDecor: decorView.refuse,
        startProject: (project) => {
          syncTrees();
          decorView.update();
          clearRubble(project.tiles);
          repaintAround(project.tiles);
          showProject(project);
        },
        lookAt: (x, y) => { panTarget = cityIso(x, y); },
        // The story camera (#198): closer than the free city, on the scene.
        storyLook: (x, y) => {
          panTarget = cityIso(x, y);
          targetZoom = camera.width < 760 ? 2 : 3;
        },
        showHome: (home) => { showHouse(home); repaintAround([[home.x, home.y]]); },
        showBuilding: (building) => { showBuilding(building); repaintAround([[building.x, building.y]]); },
        // The story town: nobody in the streets but the actors, no
        // labels, and the sky held where the step says — dusk for the
        // lamps, morning for the third act (#202). The street torches
        // stay out: one lamp means one lamp.
        storyStage: (time = storyTimeOfDay(storyStep)) => {
          peopleOut().forEach((person) => {
            (person.sprite ?? person).setVisible(false);
            person.shadow?.setVisible(false);
          });
          critters?.show(false);
          sky.setTorches(false);
          sky.skipTo(time === 'morning' ? 30 : SKY.day + SKY.dusk + 2);
          if (time !== 'morning') sky.refreshLights(performance.now());
          applyLabelVisibility();
        },
        screenOf: ([x, y]) => { const p = cityIso(x, y); const view = camera.worldView; return { x: (p.x - view.x) * camera.zoom, y: (p.y - view.y) * camera.zoom, zoom: camera.zoom }; },
        // For the tutorial (#68): a lived-in house nothing stands in front of, brought
        // to the middle of the screen, and where it is now.
        findHome: () => {
          const { centerX, centerY } = camera.worldView;
          const away = ([, { x, y }]) => Math.hypot(x - centerX, y - centerY);
          const found = [...houseSprites].filter(([home, sprite]) => sprite.texture && home.residents > 0).sort((a, b) => away(a) - away(b))
            .find(([home, { x, y, width, height }]) => frontMost(x + width / 2, y + height * 0.6) === home)?.[0];
          if (found) panTarget = cityIso(found.x, found.y);
          return found;
        },
        homeFrame: (home) => {
          const sprite = houseSprites.get(home);
          if (!sprite?.texture) return null;
          const { x, y } = camera.worldView;
          return {
            left: (sprite.x - x) * camera.zoom, top: (sprite.y - y) * camera.zoom,
            width: sprite.width * camera.zoom, height: sprite.height * camera.zoom
          };
        },
        resizeLabels: () => mapLabels.forEach((label) => label.setFontSize(labelSize())),
        savePower: () => critters?.show(!settings.get('saver')),
        restart: () => this.scene.restart(),
        panorama: (on) => (on ? showAll() : showAsBefore())
      };
      if (storyView?.isOpen) sceneView.storyStage();

      const onUpdate = (_, rawDelta) => {
        // Cap one frame's step so returning from a hidden tab does not
        // jump the city forward by the whole time away.
        const delta = Math.min(rawDelta, 1000);
        const zoomLerp = 1 - Math.exp(-delta * 0.012);
        let nextZoom = wholeCity || siteView ? camera.zoom : clampZoom(Phaser.Math.Linear(camera.zoom, targetZoom, zoomLerp));
        // Settle exactly on the level instead of creeping toward it.
        if (!wholeCity && !siteView && Math.abs(nextZoom - targetZoom) < 0.01) nextZoom = targetZoom;
        if (nextZoom !== camera.zoom) {
          // Keep the world point under the cursor fixed with explicit
          // camera math; getWorldPoint here reads last frame's matrix
          // and let the city run away from the cursor (#16).
          const anchored = anchoredScroll({
            scrollX: camera.scrollX, scrollY: camera.scrollY,
            anchorX: zoomAnchor.x, anchorY: zoomAnchor.y,
            centerX: camera.width / 2, centerY: camera.height / 2,
            fromZoom: camera.zoom, toZoom: nextZoom
          });
          camera.zoom = nextZoom;
          camera.scrollX = anchored.scrollX;
          camera.scrollY = anchored.scrollY;
        }
        rememberSteps();
        seenSounds.refresh();
        showFollowed();
        if (panTarget) {
          const aim = camera.getScroll(panTarget.x, panTarget.y);
          const far = Math.hypot(aim.x - camera.scrollX, aim.y - camera.scrollY);
          // At least two pixels a frame: the camera rounds to whole pixels
          // and smaller steps never arrived, so it kept pulling (#41).
          const ease = far < 2 ? 1 : Math.max(2 / far, 1 - Math.exp(-delta * 0.006));
          camera.scrollX += (aim.x - camera.scrollX) * ease;
          camera.scrollY += (aim.y - camera.scrollY) * ease;
          if (ease === 1) panTarget = null;
        }
        if (!wholeCity && !siteView && camera.zoom === targetZoom && Number.isInteger(camera.zoom) && !panTarget) {
          // Resting on an integer level: put scroll on the 1/zoom grid
          // so every pixel is the same size on screen (#16). Dragging
          // then pans in exact screen-pixel steps.
          camera.scrollX = snapScroll(camera.scrollX, camera.zoom);
          camera.scrollY = snapScroll(camera.scrollY, camera.zoom);
        }
        // Same size on screen at every zoom, so the words stay sharp.
        mapLabels.forEach((label) => label.setScale(1 / camera.zoom));
        // Also while paused: a season half spread still finishes.
        if (ground.spreading) perf.time('season', () => ground.step());
        perf.time('sky', () => sky.update(Math.min(delta, 250) / 1000, this.time.now, {
          paused: city.paused || titleView.isOpen || storyView.isOpen, hold: ground.spreading || paintedSeason !== currentSeason, bright: Boolean(wholeCity) || infoView.isOpen,
          night: settings.get('night') || storyView.isOpen, weather: settings.get('weather') && !isDry(city) && !settings.get('saver') && !storyView.isOpen
        }));
        setPace(this.game.loop, paceFor({ saver: settings.get('saver'), covered: titleView.isOpen || storyView.isOpen }));
        sound.setNight(sky.darkness > 0.5);
        sound.setTitle(titleView.isOpen || storyView.isOpen);
        sound.setWeather(sky.weather);
        running.forEach((sprite) => sprite.setFrame(Math.floor(this.time.now / 150) % 4));
        lighthouse.update(this.time.now, sky.darkness);
        const arrow = preview.at(-1);
        if (arrow?.getData('top')) arrow.y = arrow.getData('top') + (Math.floor(this.time.now / 250) % 2) * 3;
        if (city.paused || wholeCity || titleView.isOpen || storyView.isOpen) return;
        const previousDay = city.gameDay;
        // Slower for a while when a card needs reading (#44).
        const speed = clockSpeed(city);
        const gameDelta = delta * speed / 1000;
        // Before the day moves, or a festival starting today is never
        // seen to start: its picture and its guests would not appear.
        const hadFestival = Boolean(festivalOn(city));
        city.elapsedGameSeconds += gameDelta;
        city.gameDay = Math.floor(city.elapsedGameSeconds / SECONDS_PER_DAY) + 1;
        const news = advanceEvents(city);
        writeDiary(city, news);
        tellEvents(news);
        updateSeasonState();
        if (paintedSeason !== currentSeason) perf.time('season', showSeason);
        const passed = (days) => Math.floor((city.gameDay - 1) / days) !== Math.floor((previousDay - 1) / days);
        if (passed(30)) {
          settleCityMonth(city);
          writeIssue(city);
          newsSheet.render();
        }
        // The last day of a season (#55).
        if (Math.floor(city.gameDay / 90) !== Math.floor(previousDay / 90)) perf.time('photo', photograph);
        const traded = settleShip(city);
        if (traded) {
          showNews('shipTraded', { net: traded.net > 0 ? `+${traded.net}` : traded.net });
          renderStats();
          autosave();
        }
        const carts = settleRoutes(city);
        if (carts) {
          showNews('routesTraded', { net: carts.net > 0 ? `+${carts.net}` : carts.net });
          renderStats();
          autosave();
        }
        // A festival lets a second house grow at each step (#44).
        for (const grown of passed(GROW_DAYS) ? growthStep(city, growSteps(city)) : []) {
          showHouse(grown.home);
          repaintAround([[grown.home.x, grown.home.y]]);
          markChange(grown.home, grown.change);
          showNews(grown.change > 0 ? 'houseGrew' : 'houseFell');
          if (grown.change > 0) playSeen('houseUp', [grown.home.x, grown.home.y]);
        }
        const held = festivalOn(city);
        if (held && !hadFestival) {
          showNews(FESTIVAL_NAMES[held.id]);
          sound.play('festival');
        }
        if (Boolean(held) !== hadFestival) {
          showVisitors();
          city.buildings.filter(({ kind }) => kind === 'arena' || kind === 'circus').forEach(showBuilding);
        }
        const phases = harbour.update();
        if (phases.some((phase, index) => phase === 'docked' && shipPhases[index] !== phase)) {
          showNews('shipArrived');
          playSeen('shipIn', dockTile());
        }
        if (phases.some((phase, index) => phase === 'out' && shipPhases[index] === 'docked')) playSeen('shipOut', dockTile());
        shipPhases = phases;
        if (passed(1)) {
          // A day of teaching at the academy for every day that went by (#150).
          for (let day = previousDay; day < city.gameDay; day += 1) {
            // Villas grow and fade by the day (#175).
            for (const news of advanceVillas(city)) {
              showHouse(news.home);
              repaintAround([[news.home.x, news.home.y], ...(news.tiles ?? gardenTiles(news.home))]);
              syncTrees();
              markChange(news.home, news.type === 'villa-gone' ? -1 : 1);
              showNews(news.type === 'villa-started' ? 'villaStarted' : news.type === 'villa-done' ? 'villaDone' : 'villaGone');
              if (news.type === 'villa-done') { playSeen('houseUp', [news.home.x, news.home.y]); checkBadges(); }
              autosave();
            }
            const learnt = guildDay(city);
            if (learnt) {
              showMessage('guildLearnt', { craft: t(`craft_${learnt}`) });
              sound.play('goal');
              autosave();
            }
          }
          advanceVisitors(city);
          advanceRecord(city);
          critters?.settle();
          festive.settle();
          riverLife?.settle();
          if (settings.get('saver')) critters?.show(false); // new ones too
          showSpecial();
          clearRubble();
          checkGoals();
          if (passed(30)) {
            const year = recordMonth(city); // after the title and the smaller news of the day (#129)
            if (year) showMessage('yearClosed', { year: yearText(year.year) });
            yearView.render();
          }
          ratingSheet.render();
          infoView.render();
          showVisitors();
          renderStats();
          refreshSelection();
        }
        // Not only when the page closes: a write started then may not finish.
        if (passed(10)) autosave();
        advanceWarehouse(gameDelta);
        eventsView.update(this.time.now);
        storiesView.update();
        // In real time, like the sky: nobody runs because the days go faster.
        const seconds = Math.min(delta, 250) / 1000;
        const outside = { night: sky.darkness > 0.6, wet: settings.get('weather') && !isDry(city) && weatherOn(city.gameDay) !== 'clear' };
        if (critters && !settings.get('saver')) {
          perf.time('critters', () => {
            critters.update(seconds, outside);
            riverLife.update(seconds, outside);
          });
        }
        perf.time('festive', () => festive.update(seconds, outside));
        const step = 38 * speed * delta / 1000;
        immigrationTimer -= gameDelta;
        if (immigrationTimer <= 0) {
          launchImmigrant();
          immigrationTimer = 8 / arrivalRate(city);
        }
        immigrants.forEach((immigrant, index) => {
          if (!movePerson(immigrant.sprite, step)) return;
          // Their house was taken down on the way (#41): try another.
          const home = houses.includes(immigrant.home) ? immigrant.home
            : chooseImmigrantHome(houses, () => 0, (house) => !house.fire && !!accessRoadFor(house));
          if (!home) {
            removePerson(immigrant.sprite);
            immigrants.splice(index, 1);
            return;
          }
          home.residents = Math.min(home.capacity, home.residents + HOUSEHOLD);
          city.population = populationOf(city);
          city.immigrantsArrived += 1;
          if (city.immigrantsArrived <= 3) home.buildersAssigned += 1;
          removePerson(immigrant.sprite);
          immigrants.splice(index, 1);
          renderStats();
          refreshSimulation();
          sendMarketCrew();
        });
        recruiters.forEach((recruiter) => {
          const previousIndex = recruiter.index;
          const finishedRoute = movePerson(recruiter, step);
          if (recruiter.index !== previousIndex) {
            const reached = recruiter.route[previousIndex];
            if (reached) recruitAtRoad(recruiter, reached[0], reached[1]);
          }
          if (finishedRoute) recruiter.index = 1;
          recruiter.marker.setPosition(Math.round(recruiter.x), Math.round(recruiter.y) - 24);
        });
        for (const [job, builders] of [...crews]) {
          builders.forEach((builder) => {
            if (builder.arrived || !movePerson(builder, step)) return;
            // Line up along the road instead of standing in one spot.
            builder.arrived = true;
            builder.standing = true;
            builder.facing = facingFor(...builder.heading);
            builder.x += builder.place[0];
            builder.y += builder.place[1];
            showPerson(builder);
            if (builders.every(({ arrived }) => arrived)) sound.play('work');
          });
          if (!builders.every((builder) => builder.arrived)) continue;
          if (job === site) {
            site.progress = Math.min(100, site.progress + gameDelta * builders.length * BUILDER_RATE);
            showBuilding(site);
            updateSiteLabel();
            if (site.progress >= 100) finishMarket();
          } else {
            const { paid } = job;
            const done = advanceProject(job, builders.length, gameDelta, city);
            // The arena is paid stage by stage (#73).
            const view = projectViews.get(job);
            const waits = waitsForMoney(city, job);
            if (waits && !view.waits) {
              showMessage(`${job.kind}Waits`, { cost: ORDER_COSTS[job.kind], marble: ORDER_SPECS[job.kind].marble });
            }
            view.waits = waits;
            if (job.paid !== paid) {
              showMessage(`${job.kind}Stage`, { cost: ORDER_COSTS[job.kind], marble: ORDER_SPECS[job.kind].marble });
              renderStats();
              autosave();
            }
            showProgress(job);
            if (done) finishProject(job);
          }
        }
        walkers.forEach((walker) => {
          if (walker.cart) {
            // Loaded or not is settled where the trip starts (#42).
            if (walker.index === 0 || walker.hasLoad === undefined) walker.hasLoad = cartHasLoad(city, walker.cart);
            walker.look = cartLook(walker.cart, walker.index, walker.hasLoad);
          }
          if (movePerson(walker, step)) walker.index = 0;
        });
      };
      this.events.on('update', onUpdate);
      loaded();
      titleView.ready();
      // Only once the game runs: the first visit loads as fast as before.
      setTimeout(() => { keepForOffline({ version: APP_VERSION }); lookForUpdate(); }, 3000);
      // Loading a save restarts the scene; Phaser keeps these otherwise.
      this.events.once('shutdown', () => {
        sceneView = null;
        this.events.off('update', onUpdate);
        this.scale.off('resize', onResize);
        frameWatcher.disconnect();
      });
    }
  }
});
if (!titleView.isOpen) showMessage(openingMessage);
updateLanguage();
// Focus, Escape and the keys for the clock, for every sheet at once (#109).
// A new sheet needs a line here.
watchSheets({
  app, map: document.getElementById('game'), homes: '.title-go, #panel-toggle, #appreciation-exit',
  drawer: { element: document.getElementById('side-panel'), toggle: panelToggle, isShut: () => app.classList.contains('panel-collapsed') },
  surfaces: [
    ['order-bar', endOrder, { soft: true }], ['decor-bar', decorBar.stop, { soft: true }],
    ['info-bar', infoView.close, { soft: true }], ['detail-card', () => sceneView?.select(null), { soft: true }],
    ['year-sheet', yearView.close], ['cityhall-sheet', cityHallSheet.close],
    ['settings-sheet', settingsSheet.close], ['trade-sheet', tradeSheet.close], ['rating-sheet', ratingSheet.close],
    ['news-sheet', newsSheet.close], ['album-sheet', albumSheet.close], ['codex-sheet', codexSheet.close], ['diary-sheet', diarySheet.close],
    ['places-sheet', placesSheet.close], ['start-sheet', startSheet.close, { modal: true }],
    ['postcard-sheet', postcardSheet.close], ['ending', endingView.close, { modal: true }], ['elsewhere', null, { modal: true }]
  ].map(([id, close, kind]) => ({ element: document.getElementById(id), close, ...kind })),
  isBusy: () => titleView.isOpen || storyView.isOpen || app.classList.contains('appreciation'),
  onKey: ({ pause, speed }) => {
    if (pause) pauseButton.click();
    else {
      speedInput.selectedIndex = speed;
      speedInput.dispatchEvent(new Event('change'));
    }
  }
});
titleView.start();
tutorial.start();
