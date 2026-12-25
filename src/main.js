import { createGameState, settleCityMonth, immigrationOutlook } from './game-state.js';
import { advanceWarehouseStock, warehouseFillLevel } from './warehouse-stock.js';
import { chooseImmigrantHome } from './migration.js';

const APP_VERSION = '0.2.47';
const SAVE_SCHEMA_VERSION = 2;
const translations = {
  'zh-TW': {
    loading: '載入中…', pause: '暫停', resume: '繼續', speed: '速度',
    save: '儲存', language: '語言', gameSpeed: '遊戲速度',
    denarii: '第納里', population: '人口', temple: '神殿',
    theater: '劇場', walls: '城牆', legion: '軍團',
    date: '日期', panel: '城市管理', orders: '下令', advisors: '顧問',
    versionNote: '含 v0.2.7 存檔遷移', migrated: '已遷移 v0.2.7 存檔。',
    ordersHeading: '城市建設', data: '存檔與語言', advisorHeading: '顧問報告',
    advisorMessage: '城市安居樂業。請留意預算與人口，並下達新的建設命令。',
    load: '讀取', appreciation: '欣賞城市', restore: '返回管理',
    collapse: '收合面板', expand: '展開面板', close: '關閉面板',
    road: '鋪設道路', housing: '建造住宅', farm: '建造農場',
    orderRoadMessage: '已記錄鋪設道路的命令。', orderHousingMessage: '已記錄建造住宅的命令。',
    orderFarmMessage: '已記錄建造農場的命令。',
    saved: '城市已儲存。', saveFailed: '儲存失敗，請檢查瀏覽器儲存空間。',
    loaded: '城市已載入。', loadFailed: '找不到存檔或讀取失敗。',
    noSave: '目前沒有可載入的存檔。', initialMessage: '羅馬小城欣欣向榮。',
    roadToRome: '通往羅馬', residents: '居民', needsRoad: '需要道路', construction: '施工',
    foundation: '地基', wallsStage: '牆體', roofStage: '屋頂', market: '市場',
    staffing: '人力', idle: '閒置', efficiency: '效率', recruiter: '招募員',
    ambientOn: '環境音開', ambientOff: '環境音關', labelsOn: '標籤開', labelsOff: '標籤關',
    spring: '春季', summer: '夏季', autumn: '秋季', winter: '冬季',
    season: '季節',
    festivalLudiRomani: '羅馬競技大典', festivalLudiRomaniDeco: '競技場旗幟與觀賽人潮',
    festivalSaturnalia: '薩圖爾納利亞', festivalSaturnaliaDeco: '蠟燭與常綠裝飾、角色互換',
    festivalFloralia: '弗洛拉花祭', festivalFloraliaDeco: '花環與花瓣飄落',
    festivalVestalia: '維斯塔節', festivalVestaliaDeco: '聖火與麵包供品',
    festivalCeres: '刻瑞斯節', festivalCeresDeco: '穀穗飾帶與豐收祭壇'
  },
  en: {
    loading: 'Loading…', pause: 'Pause', resume: 'Resume', speed: 'Speed',
    save: 'Save', language: 'Language', gameSpeed: 'Game speed',
    denarii: 'DENARII', population: 'POPULATION', temple: 'Temple',
    theater: 'Theater', walls: 'City walls', legion: 'Legion',
    date: 'DATE', panel: 'City management', orders: 'Orders', advisors: 'Advisors',
    versionNote: 'Includes v0.2.7 save migration', migrated: 'Migrated the v0.2.7 save.',
    ordersHeading: 'Build the city', data: 'Save & language', advisorHeading: 'Advisor report',
    advisorMessage: 'The city is thriving. Watch the budget and population, then issue new orders.',
    load: 'Load', appreciation: 'Appreciate city', restore: 'Return to management',
    collapse: 'Collapse panel', expand: 'Expand panel', close: 'Close panel',
    road: 'Build road', housing: 'Build housing', farm: 'Build farm',
    orderRoadMessage: 'Road construction order recorded.', orderHousingMessage: 'Housing construction order recorded.',
    orderFarmMessage: 'Farm construction order recorded.',
    saved: 'City saved.', saveFailed: 'Save failed. Check browser storage availability.',
    loaded: 'City loaded.', loadFailed: 'Could not find or load the save.',
    noSave: 'There is no saved city to load.', initialMessage: 'Little Rome is flourishing.',
    roadToRome: 'Road to Rome', residents: 'Residents', needsRoad: 'Needs road', construction: 'Building',
    foundation: 'Foundation', wallsStage: 'Walls', roofStage: 'Roof', market: 'Market',
    staffing: 'Staff', idle: 'Idle', efficiency: 'Efficiency', recruiter: 'Recruiter',
    ambientOn: 'Ambient on', ambientOff: 'Ambient off', labelsOn: 'Labels on', labelsOff: 'Labels off',
    spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter',
    season: 'Season',
    festivalLudiRomani: 'Ludi Romani', festivalLudiRomaniDeco: 'Arena banners & cheering crowds',
    festivalSaturnalia: 'Saturnalia', festivalSaturnaliaDeco: 'Candles, evergreens & role reversal',
    festivalFloralia: 'Floralia', festivalFloraliaDeco: 'Garlands & falling petals',
    festivalVestalia: 'Vestalia', festivalVestaliaDeco: 'Sacred fire & bread offerings',
    festivalCeres: 'Cerealia', festivalCeresDeco: 'Wheat garlands & harvest altar'
  },
  ja: {
    loading: '読み込み中…', pause: '一時停止', resume: '再開', speed: '速度',
    save: 'セーブ', language: '言語', gameSpeed: 'ゲーム速度',
    denarii: 'デナリウス', population: '人口', temple: '神殿',
    theater: '劇場', walls: '城壁', legion: '軍団',
    date: '日付', panel: '都市管理', orders: '命令', advisors: '顧問',
    versionNote: 'v0.2.7 セーブデータの移行を含む', migrated: 'v0.2.7 のセーブデータを移行しました。',
    ordersHeading: '都市の建設', data: 'セーブと言語', advisorHeading: '顧問の報告',
    advisorMessage: '都市は繁栄しています。予算と人口に注意し、新しい建設命令を出しましょう。',
    load: 'ロード', appreciation: '都市を鑑賞', restore: '管理に戻る',
    collapse: 'パネルを閉じる', expand: 'パネルを開く', close: 'パネルを閉じる',
    road: '道路を建設', housing: '住宅を建設', farm: '農場を建設',
    orderRoadMessage: '道路建設の命令を記録しました。', orderHousingMessage: '住宅建設の命令を記録しました。',
    orderFarmMessage: '農場建設の命令を記録しました。',
    saved: '都市を保存しました。', saveFailed: '保存に失敗しました。ブラウザーの保存領域を確認してください。',
    loaded: '都市を読み込みました。', loadFailed: 'セーブデータが見つからないか、読み込めませんでした。',
    noSave: '読み込めるセーブデータがありません。', initialMessage: '小さなローマは繁栄しています。',
    roadToRome: 'ローマへの道', residents: '住民', needsRoad: '道路が必要', construction: '建設中',
    foundation: '基礎', wallsStage: '壁', roofStage: '屋根', market: '市場',
    staffing: '人員', idle: '休止', efficiency: '効率', recruiter: '採用係',
    ambientOn: '環境音オン', ambientOff: '環境音オフ', labelsOn: 'ラベル表示', labelsOff: 'ラベル非表示',
    spring: '春', summer: '夏', autumn: '秋', winter: '冬',
    season: '季節',
    festivalLudiRomani: 'ローマ大競技祭', festivalLudiRomaniDeco: '闘技場の旗と観衆',
    festivalSaturnalia: 'サトゥルナリア', festivalSaturnaliaDeco: 'ろうそくと常緑樹、役割逆転',
    festivalFloralia: 'フロラリス祭', festivalFloraliaDeco: '花輪と舞う花びら',
    festivalVestalia: 'ウェスタリア祭', festivalVestaliaDeco: '聖火とパンの供物',
    festivalCeres: 'ケレス祭', festivalCeresDeco: '穀穗の飾りと収穫の祭壇'
  }
};
let activeLocale = 'zh-TW';
const loading = document.getElementById('loading');
const city = createGameState();
window.__littleRome = city;

const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const SEASON_LENGTH = 90;
let currentSeason = 'spring';
let seasonProgress = 0;
let targetSeason = 'spring';
let seasonTransition = 0;
let seasonTransitioning = false;
let festivalActive = null;
let festivalProgress = 0;

const FESTIVALS = [
  { id: 'ludi_romani', season: 'autumn', day: 45, duration: 12, nameKey: 'festivalLudiRomani', decoKey: 'festivalLudiRomaniDeco' },
  { id: 'saturnalia', season: 'winter', day: 15, duration: 7, nameKey: 'festivalSaturnalia', decoKey: 'festivalSaturnaliaDeco' },
  { id: 'floralia', season: 'spring', day: 30, duration: 6, nameKey: 'festivalFloralia', decoKey: 'festivalFloraliaDeco' },
  { id: 'vestalia', season: 'summer', day: 10, duration: 8, nameKey: 'festivalVestalia', decoKey: 'festivalVestaliaDeco' },
  { id: 'ceres', season: 'spring', day: 60, duration: 5, nameKey: 'festivalCeres', decoKey: 'festivalCeresDeco' }
];

const seasonPalettes = {
  spring: {
    ground: [0x7aa85b, 0x82a660, 0x88a863, 0x7d9f5c, 0x8da665],
    groundDark: [0x657d49, 0x6b854e, 0x718a52, 0x68824b, 0x748d55],
    treeTrunk: 0x654b32,
    treeCanopy: [0x78a94e, 0x98c568, 0xb4d57c],
    treeCanopyDark: [0x527b3c, 0x709a4c, 0x8aac5b],
    riverWater: 0x5c929c,
    riverBank: [0x9ba574, 0xc4b27c, 0xb29b67],
    buildingLight: 0xe2d2ad,
    buildingDark: 0xc2b38f,
    roofColor: 0xb66b43,
    wallColor: 0x8e8067,
    ambientTint: 0xdff0c5
  },
  summer: {
    ground: [0x8aa85b, 0x92a660, 0x98a863, 0x8d9f5c, 0x9da665],
    groundDark: [0x758d49, 0x7b954e, 0x819a52, 0x78924b, 0x849d55],
    treeTrunk: 0x5d4530,
    treeCanopy: [0x315c2d, 0x477938, 0x639442],
    treeCanopyDark: [0x244724, 0x355d2d, 0x4b7736],
    riverWater: 0x4aa8b2,
    riverBank: [0x8d9a68, 0xb8a56f, 0xa58e5c],
    buildingLight: 0xf0e2b8,
    buildingDark: 0xcec098,
    roofColor: 0xa85b35,
    wallColor: 0x958565,
    ambientTint: 0xb9da91
  },
  autumn: {
    ground: [0x987a4b, 0x9f7f50, 0xa58453, 0x96784c, 0xa28155],
    groundDark: [0x7a5c3a, 0x81623f, 0x876742, 0x785d3b, 0x846544],
    treeTrunk: 0x5a3d2b,
    treeCanopy: [0xc87a3a, 0xd49a4a, 0xe0b85a, 0xb86a30, 0xa85a28],
    treeCanopyDark: [0x9a5a2a, 0xa57a38, 0xb08a44, 0x8a4a22, 0x7a3a1e],
    riverWater: 0x6a8a92,
    riverBank: [0x8d7a58, 0xa89870, 0x988460],
    buildingLight: 0xe8d8b0,
    buildingDark: 0xc8b890,
    roofColor: 0x9a5b30,
    wallColor: 0x887657,
    ambientTint: 0xf0bc72
  },
  winter: {
    ground: [0x8a9a8a, 0x92a292, 0x9aa89a, 0x889888, 0x95a595],
    groundDark: [0x6a7a6a, 0x728272, 0x7a8a7a, 0x687868, 0x758575],
    treeTrunk: 0x4a3d35,
    treeCanopy: [0xc5d2d7, 0xdce5e8, 0xf0f3f4],
    treeCanopyDark: [0x83969e, 0xa6b8bf, 0xcbd6da],
    riverWater: 0x4a6a7a,
    riverBank: [0x7a8a7a, 0x8a9a8a, 0x7a8878],
    buildingLight: 0xe0e0e0,
    buildingDark: 0xc0c0c0,
    roofColor: 0x7a7a7a,
    wallColor: 0x7a6a5a,
    ambientTint: 0xc8dced
  }
};

const festivalDecorations = {
  ludi_romani: { color: 0xc84a3a, bannerColor: 0xffd84a, particleColor: 0xff6a3a },
  saturnalia: { color: 0x8a4a8a, bannerColor: 0xffd84a, particleColor: 0xaa6a8a },
  floralia: { color: 0xc86a8a, bannerColor: 0xffd8a8, particleColor: 0xe88aa8 },
  vestalia: { color: 0xf8d84a, bannerColor: 0xfff8a8, particleColor: 0xf8c84a },
  ceres: { color: 0x8ab85a, bannerColor: 0xd8f88a, particleColor: 0x8ac85a }
};

let seasonTransitionFrom = 'spring';
let refreshSeasonalVisuals = () => {};
let refreshFestivalVisuals = () => {};
function updateSeasonState(delta = 0) {
  const seasonIndex = Math.floor((city.gameDay - 1) / SEASON_LENGTH) % SEASONS.length;
  const nextSeason = SEASONS[seasonIndex];
  if (nextSeason !== currentSeason) {
    seasonTransitionFrom = currentSeason;
    targetSeason = nextSeason;
    currentSeason = nextSeason;
    seasonTransition = 0;
    seasonTransitioning = true;
  }
  if (seasonTransitioning) {
    seasonTransition = Math.min(1, seasonTransition + delta / 6000);
    if (seasonTransition >= 1) seasonTransitioning = false;
  }
  seasonProgress = ((city.gameDay - 1) % SEASON_LENGTH) / SEASON_LENGTH;
  const seasonDay = ((city.gameDay - 1) % SEASON_LENGTH) + 1;
  festivalActive = FESTIVALS.find((festival) =>
    festival.season === currentSeason
    && seasonDay >= festival.day
    && seasonDay < festival.day + festival.duration) || null;
  festivalProgress = festivalActive
    ? (seasonDay - festivalActive.day) / festivalActive.duration
    : 0;
}

function mixColor(from, to, amount) {
  const channel = (shift) => {
    const start = (from >> shift) & 0xff;
    const end = (to >> shift) & 0xff;
    return Math.round(start + (end - start) * amount);
  };
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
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
const ambientSoundButton = document.getElementById('ambient-sound');
const messageBar = document.getElementById('message-bar');
const ordersTab = document.getElementById('orders-tab');
const advisorsTab = document.getElementById('advisors-tab');
const ordersSection = document.getElementById('orders-section');
const advisorsSection = document.getElementById('advisors-section');
const t = (key) => translations[activeLocale][key];
let landmarkLabels = [];
let detailLabels = [];
let detailLabelsVisible = false;
const detailLabelsButton = document.getElementById('detail-labels');
function applyLabelVisibility() {
  const appreciating = app.classList.contains('appreciation');
  detailLabels.forEach((label) => label.setVisible(detailLabelsVisible && !appreciating));
  landmarkLabels.forEach(({ text }) => text.setVisible(detailLabelsVisible && !appreciating));
  detailLabelsButton.textContent = t(detailLabelsVisible ? 'labelsOn' : 'labelsOff');
  detailLabelsButton.setAttribute('aria-pressed', String(detailLabelsVisible));
}
detailLabelsButton.addEventListener('click', () => {
  detailLabelsVisible = !detailLabelsVisible;
  applyLabelVisibility();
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

function showMessage(key) {
  messageBar.textContent = t(key);
}

function renderStats() {
  document.getElementById('budget-value').textContent = city.denarii.toLocaleString(activeLocale);
  document.getElementById('population-value').textContent = city.population.toLocaleString(activeLocale);
  document.getElementById('date-value').textContent = formatDate();
  const seasonName = t(currentSeason);
  const festivalName = festivalActive ? ` · ${t(festivalActive.nameKey)}` : '';
  document.getElementById('season-value').textContent = `${seasonName}${festivalName}`;
}

function setPanelTab(tab) {
  const showingOrders = tab === 'orders';
  ordersSection.hidden = !showingOrders;
  advisorsSection.hidden = showingOrders;
  ordersTab.setAttribute('aria-selected', String(showingOrders));
  advisorsTab.setAttribute('aria-selected', String(!showingOrders));
}

function setAppreciationMode(enabled) {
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
  saveButton.textContent = t('save');
  languageLabel.textContent = t('language');
  languageInput.setAttribute('aria-label', t('language'));
  loadButton.textContent = t('load');
  document.getElementById('budget-label').textContent = t('denarii');
  document.getElementById('population-label').textContent = t('population');
  document.getElementById('date-label').textContent = t('date');
  document.getElementById('season-label').textContent = t('season');
  document.getElementById('panel-title').textContent = t('panel');
  document.getElementById('orders-tab').textContent = t('orders');
  document.getElementById('advisors-tab').textContent = t('advisors');
  document.getElementById('orders-heading').textContent = t('ordersHeading');
  document.getElementById('advisors-heading').textContent = t('advisorHeading');
  document.getElementById('advisor-message').textContent = t('advisorMessage');
  document.getElementById('data-heading').textContent = t('data');
  document.getElementById('order-road').textContent = t('road');
  document.getElementById('order-housing').textContent = t('housing');
  document.getElementById('order-farm').textContent = t('farm');
  panelToggle.textContent = '☰';
  panelToggle.setAttribute('aria-label', app.classList.contains('panel-collapsed') ? t('expand') : t('collapse'));
  panelClose.setAttribute('aria-label', t('close'));
  appreciationButton.textContent = t('appreciation');
  appreciationExit.textContent = t('restore');
  updateAmbientSoundButton();
  renderStats();
  refreshSeasonalVisuals();
  refreshFestivalVisuals();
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
  updateLanguage();
});

panelToggle.addEventListener('click', () => {
  const collapsed = app.classList.toggle('panel-collapsed');
  panelToggle.setAttribute('aria-expanded', String(!collapsed));
  panelToggle.setAttribute('aria-label', collapsed ? t('expand') : t('collapse'));
});
panelClose.addEventListener('click', () => panelToggle.click());
ordersTab.addEventListener('click', () => setPanelTab('orders'));
advisorsTab.addEventListener('click', () => setPanelTab('advisors'));
document.querySelectorAll('[data-message-key]').forEach((button) => {
  button.addEventListener('click', () => showMessage(button.dataset.messageKey));
});
appreciationButton.addEventListener('click', () => setAppreciationMode(true));
appreciationExit.addEventListener('click', () => setAppreciationMode(false));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && app.classList.contains('appreciation')) {
    setAppreciationMode(false);
    appreciationButton.focus();
  }
});

let ambientContext = null;
let ambientMaster = null;
let ambientEnabled = false;
let ambientStarting = false;
let ambientTimers = new Set();
let ambientSources = new Set();

function updateAmbientSoundButton() {
  const label = ambientEnabled ? t('ambientOn') : t('ambientOff');
  ambientSoundButton.textContent = label;
  ambientSoundButton.setAttribute('aria-label', label);
  ambientSoundButton.setAttribute('aria-pressed', String(ambientEnabled));
}

function scheduleAmbient(callback, delay) {
  const timer = setTimeout(() => {
    ambientTimers.delete(timer);
    if (ambientEnabled) callback();
  }, delay);
  ambientTimers.add(timer);
}

function trackAmbientSource(source) {
  ambientSources.add(source);
  source.addEventListener('ended', () => ambientSources.delete(source), { once: true });
  return source;
}

function stopAmbientSources() {
  ambientSources.forEach((source) => {
    try { source.stop(); } catch (error) { /* already stopped */ }
    try { source.disconnect(); } catch (error) { /* already disconnected */ }
  });
  ambientSources.clear();
}

function stopAmbientSound() {
  ambientEnabled = false;
  ambientTimers.forEach((timer) => clearTimeout(timer));
  ambientTimers.clear();
  stopAmbientSources();
  if (ambientMaster && ambientContext) {
    try {
      ambientMaster.gain.cancelScheduledValues(ambientContext.currentTime);
      ambientMaster.gain.setTargetAtTime(0, ambientContext.currentTime, 0.08);
    } catch (error) { /* context may already be closed */ }
  }
  if (ambientContext) {
    const context = ambientContext;
    ambientContext = null;
    ambientMaster = null;
    setTimeout(() => {
      if (context.state !== 'closed') context.close().catch(() => {});
    }, 250);
  }
  updateAmbientSoundButton();
}

function createAmbientNoiseBuffer(context) {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
  return buffer;
}

function playBirdChirp() {
  if (!ambientEnabled || !ambientContext || !ambientMaster) return;
  const context = ambientContext;
  const now = context.currentTime;
  const oscillator = trackAmbientSource(context.createOscillator());
  const gain = context.createGain();
  const base = 1900 + Math.random() * 1100;
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(base, now);
  oscillator.frequency.exponentialRampToValueAtTime(base * 1.35, now + 0.09);
  oscillator.frequency.exponentialRampToValueAtTime(base * 0.9, now + 0.2);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.035, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
  oscillator.connect(gain).connect(ambientMaster);
  oscillator.start(now);
  oscillator.stop(now + 0.26);
}

function playMarketCall() {
  if (!ambientEnabled || !ambientContext || !ambientMaster) return;
  const context = ambientContext;
  const now = context.currentTime;
  const notes = [520, 660, 780];
  notes.forEach((frequency, index) => {
    const oscillator = trackAmbientSource(context.createOscillator());
    const gain = context.createGain();
    const start = now + index * 0.13;
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.linearRampToValueAtTime(frequency * 1.08, start + 0.1);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.018, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
    oscillator.connect(gain).connect(ambientMaster);
    oscillator.start(start);
    oscillator.stop(start + 0.18);
  });
}

function playChildrenChatter() {
  if (!ambientEnabled || !ambientContext || !ambientMaster) return;
  const context = ambientContext;
  const now = context.currentTime;
  const toneCount = 2 + Math.floor(Math.random() * 2);
  for (let tone = 0; tone < toneCount; tone += 1) {
    const oscillator = trackAmbientSource(context.createOscillator());
    const gain = context.createGain();
    const start = now + tone * (0.11 + Math.random() * 0.06);
    const duration = 0.09 + Math.random() * 0.05;
    const frequency = 700 + Math.random() * 450;
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.linearRampToValueAtTime(
      Math.min(1150, frequency + 60 + Math.random() * 120), start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.011, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain).connect(ambientMaster);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }
}

function startAmbientSound() {
  if (ambientEnabled || ambientStarting) return;
  ambientStarting = true;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    ambientStarting = false;
    updateAmbientSoundButton();
    return;
  }
  try {
    const context = new AudioContextClass();
    if (context.state === 'suspended') context.resume().catch(() => {});
    const master = context.createGain();
    master.gain.setValueAtTime(0, context.currentTime);
    master.gain.setTargetAtTime(0.12, context.currentTime, 0.35);
    master.connect(context.destination);
    ambientContext = context;
    ambientMaster = master;
    ambientEnabled = true;
    updateAmbientSoundButton();

    const insectOscillator = trackAmbientSource(context.createOscillator());
    const insectGain = context.createGain();
    const insectFilter = context.createBiquadFilter();
    insectOscillator.type = 'sine';
    insectOscillator.frequency.value = 4200 + Math.random() * 500;
    insectFilter.type = 'lowpass';
    insectFilter.frequency.value = 5200;
    insectGain.gain.value = 0.006;
    insectOscillator.connect(insectFilter).connect(insectGain).connect(master);
    insectOscillator.start();

    const murmurSource = trackAmbientSource(context.createBufferSource());
    const murmurFilter = context.createBiquadFilter();
    const murmurGain = context.createGain();
    murmurSource.buffer = createAmbientNoiseBuffer(context);
    murmurSource.loop = true;
    murmurFilter.type = 'bandpass';
    murmurFilter.frequency.value = 650;
    murmurFilter.Q.value = 0.7;
    murmurGain.gain.value = 0.018;
    murmurSource.connect(murmurFilter).connect(murmurGain).connect(master);
    murmurSource.start();

    const scheduleBirds = () => {
      if (!ambientEnabled) return;
      playBirdChirp();
      scheduleAmbient(scheduleBirds, 1800 + Math.random() * 4200);
    };
    const scheduleCalls = () => {
      if (!ambientEnabled) return;
      playMarketCall();
      scheduleAmbient(scheduleCalls, 6500 + Math.random() * 9000);
    };
    const scheduleChatter = () => {
      if (!ambientEnabled) return;
      playChildrenChatter();
      scheduleAmbient(scheduleChatter, 9000 + Math.random() * 9000);
    };
    scheduleAmbient(scheduleBirds, 900 + Math.random() * 1800);
    scheduleAmbient(scheduleCalls, 3000 + Math.random() * 5000);
    scheduleAmbient(scheduleChatter, 9000 + Math.random() * 9000);
  } catch (error) {
    console.warn('Ambient sound is unavailable:', error);
    stopAmbientSound();
  } finally {
    ambientStarting = false;
  }
}

ambientSoundButton.addEventListener('click', () => {
  if (ambientEnabled) stopAmbientSound();
  else startAmbientSound();
});

function openSaveDatabase() {
  if (!window.indexedDB) return Promise.reject(new Error('IndexedDB is unavailable'));
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open('little-rome');
    request.onupgradeneeded = () => {
      const db = request.result;
      const store = db.objectStoreNames.contains('saves')
        ? request.transaction.objectStore('saves')
        : db.createObjectStore('saves', { keyPath: 'id' });
      if (!store.indexNames.contains('slot')) store.createIndex('slot', 'slot', { unique: true });
      if (!store.indexNames.contains('updatedAt')) store.createIndex('updatedAt', 'updatedAt');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open save database'));
    request.onblocked = () => reject(new Error('Opening the save database was blocked'));
  });
}

saveButton.addEventListener('click', async () => {
  saveButton.disabled = true;
  let database;
  try {
    database = await openSaveDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction('saves', 'readwrite');
      const store = transaction.objectStore('saves');
      const lookup = store.get('slot-0');
      lookup.onsuccess = () => {
        const now = Date.now();
        const existing = lookup.result;
        store.put({
          id: 'slot-0',
          slot: 0,
          appVersion: APP_VERSION,
          saveSchemaVersion: SAVE_SCHEMA_VERSION,
          locale: activeLocale,
          createdAt: existing ? existing.createdAt : now,
          updatedAt: Math.max(now, existing ? existing.updatedAt + 1 : now),
          playTimeSeconds: 0,
          state: { funds: city.denarii, population: city.population, speed: city.speedScale, paused: city.paused, gameDay: city.gameDay, warehouseStock: city.warehouseStock, foodStock: city.foodStock }
        });
      };
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error || new Error('Save transaction was aborted'));
      transaction.onerror = () => reject(transaction.error || new Error('Save transaction failed'));
    });
    showMessage('saved');
  } catch (error) {
    console.error('Could not save city:', error);
    showMessage('saveFailed');
  } finally {
    if (database) database.close();
    saveButton.disabled = false;
  }
});

loadButton.addEventListener('click', async () => {
  loadButton.disabled = true;
  let database;
  try {
    database = await openSaveDatabase();
    const record = await new Promise((resolve, reject) => {
      const transaction = database.transaction('saves', 'readwrite');
      const store = transaction.objectStore('saves');
      const request = store.get('slot-0');
      let result;
      request.onsuccess = () => {
        result = request.result;
        if (result && result.saveSchemaVersion === 1) {
          result = {
            ...result,
            appVersion: APP_VERSION,
            saveSchemaVersion: SAVE_SCHEMA_VERSION,
            migratedFrom: 1
          };
          store.put(result);
        }
      };
      request.onerror = () => reject(request.error || new Error('Could not read save'));
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(transaction.error || new Error('Load transaction was aborted'));
      transaction.onerror = () => reject(transaction.error || new Error('Load transaction failed'));
    });
    if (!record) {
      showMessage('noSave');
      return;
    }
    const state = record.state;
    const speeds = [0.25, 0.5, 1, 2, 3, 5];
    if (!state || !Number.isFinite(state.funds) || !Number.isFinite(state.population)
      || !speeds.includes(state.speed) || typeof state.paused !== 'boolean'
      || (state.gameDay !== undefined && (!Number.isInteger(state.gameDay) || state.gameDay < 1))) {
      throw new Error('Save data is invalid');
    }
    city.denarii = state.funds;
    city.population = state.population;
    city.speedScale = state.speed;
    city.paused = state.paused;
    city.gameDay = state.gameDay || 1;
    city.elapsedGameSeconds = (city.gameDay - 1) * 60;
    if (Number.isFinite(state.warehouseStock)) city.warehouseStock = state.warehouseStock;
    if (Number.isFinite(state.foodStock)) city.foodStock = state.foodStock;
    speedInput.value = String(city.speedScale);
    updateLanguage();
    showMessage(record.migratedFrom === 1 ? 'migrated' : 'loaded');
  } catch (error) {
    console.error('Could not load city:', error);
    showMessage('loadFailed');
  } finally {
    if (database) database.close();
    loadButton.disabled = false;
  }
});

const game = new Phaser.Game({
  type: Phaser.CANVAS,
  width: window.innerWidth,
  height: window.innerHeight,
  parent: 'game',
  backgroundColor: '#93aa6d',
  scale: { mode: Phaser.Scale.RESIZE },
  // Game speed must track real time even at low frame rates: with delta
  // smoothing Phaser caps delta at the target frame time, so on a slow
  // device (or headless CI) 5x still crawled and a month took hours.
  fps: { smoothStep: false },
  scene: {
    preload() {
      for (let level = 0; level < 8; level += 1) {
        this.load.image(`house-${level}`, `assets/housing/house-${level}.webp`);
      }
      this.load.image('public-temple', 'assets/public/temple.webp');
      this.load.image('public-theater', 'assets/public/theater.webp');
      this.load.image('supply-granary', 'assets/supply/granary.webp');
      for (let fill = 1; fill <= 3; fill += 1) {
        this.load.image(`supply-warehouse-${fill}`, `assets/supply/warehouse-${fill}.webp`);
      }
      this.load.image('supply-market', 'assets/supply/market.webp');
      this.load.image('supply-dock', 'assets/supply/dock.webp');
      this.load.image('farm-wheat', 'assets/farm/wheat.webp');
      this.load.image('farm-vineyard', 'assets/farm/vineyard.webp');
      this.load.image('workshop-pottery', 'assets/workshop/pottery.webp');
    },
    create() {
      loading.remove();
      const tw = 56;
      const th = 28;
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
      const personScale = 0.47;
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
      const groundShadow = (graphics, x, y, width, depth, alpha = 0.28) => {
        polygon(graphics, [
          { x: x - width * 0.38, y }, { x, y: y - depth * 0.48 },
          { x: x + width * 0.5, y: y - depth * 0.12 },
          { x: x + width * 0.36, y: y + depth * 0.34 },
          { x: x - width * 0.46, y: y + depth * 0.3 }
        ], 0x403b2d, alpha);
        polygon(graphics, [
          { x: x - width * 0.28, y: y - 1 }, { x: x + width * 0.28, y: y - depth * 0.06 },
          { x: x + width * 0.22, y: y + depth * 0.18 },
          { x: x - width * 0.32, y: y + depth * 0.18 }
        ], 0x302d24, alpha * 0.38);
      };
      const isoBox = (graphics, x, groundY, width, depth, height, light, dark) => {
        const north = { x, y: groundY - depth / 2 };
        const east = { x: x + width / 2, y: groundY };
        const south = { x, y: groundY + depth / 2 };
        const west = { x: x - width / 2, y: groundY };
        const raised = (point) => ({ x: point.x, y: point.y - height });
        const northTop = raised(north);
        const eastTop = raised(east);
        const southTop = raised(south);
        const westTop = raised(west);
        polygon(graphics, [west, south, southTop, westTop], dark, 1, 0x77664c, 0.8);
        polygon(graphics, [south, east, eastTop, southTop], light, 1, 0x9a8665, 0.8);
        return { north, east, south, west, northTop, eastTop, southTop, westTop };
      };
      const wallTexture = (graphics, box, height, color) => {
        for (let course = 1; course < 4; course += 1) {
          const y = box.south.y - height + course * height / 4;
          graphics.lineStyle(1, color, 0.35).lineBetween(box.west.x, y, box.south.x, y);
          graphics.lineBetween(box.south.x, y, box.east.x, y);
        }
        graphics.lineStyle(1, color, 0.32)
          .lineBetween(box.west.x + 5, box.west.y - height + height / 2, box.west.x + 5, box.west.y - height + height * 3 / 4)
          .lineBetween(box.south.x - 6, box.south.y - height + height / 4, box.south.x - 6, box.south.y - height + height / 2)
          .lineBetween(box.east.x - 5, box.east.y - height + height / 2, box.east.x - 5, box.east.y - height + height * 3 / 4);
      };
      const roofTiles = (graphics, x, eaveY, width, depth, rise, color) => {
        const north = { x, y: eaveY - depth / 2 };
        const east = { x: x + width / 2, y: eaveY };
        const south = { x, y: eaveY + depth / 2 };
        const west = { x: x - width / 2, y: eaveY };
        const ridgeNorth = { x, y: north.y - rise };
        const ridgeSouth = { x, y: south.y - rise };
        polygon(graphics, [north, west, south, ridgeSouth, ridgeNorth], color);
        polygon(graphics, [north, east, south, ridgeSouth, ridgeNorth], 0x8e4933);
      };
      const doorWindow = (graphics, x, top, doorHeight, windowColor = 0x526d6b) => {
        graphics.fillStyle(0x806344).fillRect(x - 6, top - 1, 12, doorHeight + 2);
        graphics.fillStyle(0x553b2c).fillRect(x - 4, top + 2, 8, doorHeight - 2);
        graphics.fillStyle(0xb78a52).fillRect(x - 5, top - 2, 10, 2);
        graphics.fillStyle(0xc69b59).fillRect(x + 2, top + doorHeight * 0.55, 1, 2);
        if (doorHeight < 16) {
          graphics.fillStyle(0x9e865d).fillRect(x - 8, top + doorHeight, 16, 3);
          graphics.fillStyle(0xb8a27a).fillRect(x - 10, top + doorHeight + 3, 20, 2);
        }
        graphics.fillStyle(0x8a6c4a).fillRect(x - 13, top + 3, 7, 7);
        graphics.lineStyle(1, 0x594a38).strokeRect(x - 13, top + 3, 7, 7);
        graphics.fillStyle(windowColor).fillRect(x - 11, top + 5, 3, 3);
        graphics.lineStyle(1, 0xd3c18d, 0.85)
          .lineBetween(x - 9.5, top + 4, x - 9.5, top + 10)
          .lineBetween(x - 14, top + 6.5, x - 5, top + 6.5);
      };
      const drawColumns = (graphics, x, y, count, spacing, height) => {
        for (let column = 0; column < count; column += 1) {
          const cx = x + (column - (count - 1) / 2) * spacing;
          graphics.fillStyle(0x9e8965).fillRect(cx - 2.5, y - height, 5, height);
          graphics.lineStyle(1, 0xeee0bf, 0.8).lineBetween(cx - 1, y - height + 2, cx - 1, y - 2);
          graphics.lineStyle(1, 0x756348, 0.8).lineBetween(cx + 2, y - height + 2, cx + 2, y - 2);
          graphics.fillStyle(0xc5b18a).fillRect(cx - 4, y - height - 3, 8, 3);
          graphics.fillStyle(0x766447).fillRect(cx - 4, y - 2, 8, 2);
        }
      };
      const stoneStreet = (graphics, x, y) => {
        const variation = (Math.round(x / 28) + Math.round(y / 14)) % 3;
        const shift = variation - 1;
        polygon(graphics, diamond(x, y), 0x918b7c, 1, 0x716c60, 0.9);
        graphics.lineStyle(3, 0x645f55, 0.8)
          .lineBetween(x - tw / 2 + 3, y + th / 2, x, y + th - 3)
          .lineBetween(x, y + th - 3, x + tw / 2 - 3, y + th / 2);
        const slabs = [
          [{ x: x - 23 + shift, y: y + 10 }, { x: x - 11 + shift, y: y + 6 }, { x: x - 5 + shift, y: y + 12 }, { x: x - 13 + shift, y: y + 17 }],
          [{ x: x - 8 - shift, y: y + 5 }, { x: x + 5 - shift, y: y + 9 }, { x: x + 2 - shift, y: y + 16 }, { x: x - 8 - shift, y: y + 14 }],
          [{ x: x + 9 + shift, y: y + 7 }, { x: x + 21 + shift, y: y + 11 }, { x: x + 14 + shift, y: y + 18 }, { x: x + 5 + shift, y: y + 14 }],
          [{ x: x - 18 - shift, y: y + 19 }, { x: x - 7 - shift, y: y + 16 }, { x: x - 1 - shift, y: y + 22 }, { x: x - 11 - shift, y: y + 25 }],
          [{ x: x + 1 + shift, y: y + 19 }, { x: x + 12 + shift, y: y + 16 }, { x: x + 21 + shift, y: y + 20 }, { x: x + 11 + shift, y: y + 25 }]
        ];
        slabs.forEach((stone, index) =>
          polygon(graphics, stone, [0xb4ad9b, 0xa29b8c, 0xc0b7a3, 0x999385, 0xb0a895][index], 1, 0x777165, 0.8));
        graphics.lineStyle(1, 0xddd2bb, 0.65)
          .lineBetween(x - 17, y + 12, x - 11, y + 9)
          .lineBetween(x + 11, y + 21, x + 17, y + 18);
      };
      const drawTree = (graphics, x, y, scale = 1) => {
        groundShadow(graphics, x + 2 * scale, y + 12 * scale, 31 * scale, 12 * scale, 0.22);
        graphics.fillStyle(0x654b32).fillPoints([
          { x: x - 3 * scale, y: y + 8 * scale }, { x: x + 3 * scale, y: y + 8 * scale },
          { x: x + 2 * scale, y: y - 11 * scale }, { x: x - 2 * scale, y: y - 11 * scale }
        ], true);
        polygon(graphics, [
          { x: x - 14 * scale, y: y - 11 * scale }, { x: x - 10 * scale, y: y - 25 * scale },
          { x: x - 2 * scale, y: y - 36 * scale }, { x: x + 9 * scale, y: y - 31 * scale },
          { x: x + 15 * scale, y: y - 17 * scale }, { x: x + 7 * scale, y: y - 8 * scale },
          { x: x - 8 * scale, y: y - 7 * scale }
        ], 0x587044, 1, 0x435936, 0.8);
        polygon(graphics, [
          { x: x - 9 * scale, y: y - 20 * scale }, { x: x - 3 * scale, y: y - 34 * scale },
          { x: x + 5 * scale, y: y - 30 * scale }, { x: x + 11 * scale, y: y - 18 * scale },
          { x: x + 3 * scale, y: y - 13 * scale }, { x: x - 7 * scale, y: y - 12 * scale }
        ], 0x788b4d);
        polygon(graphics, [
          { x: x - 10 * scale, y: y - 12 * scale }, { x: x - 5 * scale, y: y - 21 * scale },
          { x: x + 1 * scale, y: y - 17 * scale }, { x: x + 4 * scale, y: y - 9 * scale },
          { x: x - 5 * scale, y: y - 7 * scale }
        ], 0x91a35b);
      };
      const drawCobbleRoad = (graphics, x, y) => stoneStreet(graphics, x, y);

      const camera = this.cameras.main;
      camera.setBounds(0, 0, worldWidth, worldHeight);
      camera.setZoom(1.75);
      const cityCenter = cityIso(8, 6);
      camera.centerOn(cityCenter.x, cityCenter.y + 3);
      this.scale.on('resize', () => camera.setBounds(0, 0, worldWidth, worldHeight));

      let targetZoom = camera.zoom;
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
        dragState = {
          pointerId: pointer.id,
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
            targetZoom = Phaser.Math.Clamp(targetZoom * (distance / pinchLastDistance), 0.6, 2);
          }
          pinchLastDistance = distance;
          return;
        }
        if (!dragState || pointer.id !== dragState.pointerId || !pointer.isDown) return;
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
        targetZoom = Phaser.Math.Clamp(targetZoom * Math.exp(-deltaY * 0.0015), 0.6, 2);
      });

      const g = this.add.graphics();
      g.fillStyle(0x7f925a).fillRect(0, 0, worldWidth, worldHeight);
      const minSum = Math.floor((0 - oy) * 2 / th) - 2;
      const maxSum = Math.ceil((worldHeight - oy) * 2 / th) + 2;
      const minDiff = Math.floor((0 - ox) * 2 / tw) - 2;
      const maxDiff = Math.ceil((worldWidth - ox) * 2 / tw) + 2;
      for (let sum = minSum; sum <= maxSum; sum += 1) {
        for (let diff = minDiff; diff <= maxDiff; diff += 1) {
          if ((sum + diff) % 2 !== 0) continue;
          const x = (sum + diff) / 2;
          const y = (sum - diff) / 2;
          const p = iso(x, y);
          g.fillStyle(0x879b62, 1);
          g.fillPoints(diamond(p.x, p.y), true);
        }
      }
      const terrainPatch = (gridPoints, color, alpha) => {
        const points = gridPoints.map(([x, y], index) => {
          const p = iso(x, y);
          const jitter = terrainNoise(x, y, index + 11) % 9 - 4;
          return { x: p.x + jitter, y: p.y - jitter / 2 };
        });
        polygon(g, points, color, alpha);
      };
      terrainPatch([[-3,2],[0,-1],[4,0],[6,3],[5,7],[2,8],[-1,6]], 0x9eae70, 0.2);
      terrainPatch([[13,0],[17,-2],[21,0],[23,4],[20,6],[16,5]], 0x9cac6b, 0.24);
      terrainPatch([[-4,12],[-1,9],[3,10],[5,14],[2,17],[-2,16]], 0x748b55, 0.19);
      terrainPatch([[15,12],[18,10],[22,12],[23,16],[19,18],[16,16]], 0x82945c, 0.2);
      const riverSamples = [];
      const riverY = oy + 428;
      for (let x = -40; x <= worldWidth + 40; x += 16) {
        const centerY = riverY + Math.sin(x / 112) * 24 + Math.sin(x / 53) * 8;
        const northEdge = centerY - 50 - Math.sin(x / 79) * 11 - Math.sin(x / 31) * 7;
        const southEdge = centerY + 44 + Math.sin(x / 101 + 1.1) * 12 + Math.sin(x / 43) * 7;
        riverSamples.push({
          x,
          centerY,
          northEdge,
          southEdge,
          northShore: 22 + Math.sin(x / 61 + 0.8) * 6 + Math.sin(x / 29) * 4,
          southShore: 31 + Math.sin(x / 73 + 2.2) * 9 + Math.sin(x / 41) * 5
        });
      }
      const riverBand = (upperEdge, lowerEdge) => [
        ...riverSamples.map((sample) => ({ x: sample.x, y: upperEdge(sample) })),
        ...riverSamples.slice().reverse().map((sample) => ({ x: sample.x, y: lowerEdge(sample) }))
      ];
      g.fillStyle(0x8f9b68, 0.94).fillPoints(riverBand(
        (sample) => sample.northEdge - sample.northShore - 9 - Math.sin(sample.x / 34) * 3,
        (sample) => sample.northEdge - sample.northShore
      ), true);
      g.fillStyle(0xc8b37b, 1).fillPoints(riverBand(
        (sample) => sample.northEdge - sample.northShore,
        (sample) => sample.northEdge - 9
      ), true);
      g.fillStyle(0xa58b59, 1).fillPoints(riverBand(
        (sample) => sample.northEdge - 9,
        (sample) => sample.northEdge
      ), true);
      g.fillStyle(0x8f9b68, 0.94).fillPoints(riverBand(
        (sample) => sample.southEdge + sample.southShore,
        (sample) => sample.southEdge + sample.southShore + 13 + Math.sin(sample.x / 39 + 0.7) * 5
      ), true);
      g.fillStyle(0xc8b37b, 1).fillPoints(riverBand(
        (sample) => sample.southEdge + 9,
        (sample) => sample.southEdge + sample.southShore
      ), true);
      g.fillStyle(0xa58b59, 1).fillPoints(riverBand(
        (sample) => sample.southEdge,
        (sample) => sample.southEdge + 9
      ), true);

      g.fillStyle(0x1b626e, 1).fillPoints(riverBand(
        (sample) => sample.northEdge,
        (sample) => sample.southEdge
      ), true);
      for (let current = 2; current < riverSamples.length - 4; current += 9) {
        const patchSamples = riverSamples.slice(current, current + 3 + (current % 3));
        const offset = (current * 13) % 29 - 14;
        const halfWidth = 6 + (current * 7) % 13;
        const phase = current * 0.37;
        const patch = [
          ...patchSamples.map((sample) => ({
            x: sample.x,
            y: Math.max(
              sample.northEdge + 3,
              sample.centerY + offset - halfWidth + Math.sin(sample.x / 19 + phase) * 3
            )
          })),
          ...patchSamples.slice().reverse().map((sample) => ({
            x: sample.x,
            y: Math.min(
              sample.southEdge - 3,
              sample.centerY + offset + halfWidth + Math.sin(sample.x / 23 + phase) * 4
            )
          }))
        ];
        const color = current % 3 === 0 ? 0x58a39e : current % 3 === 1 ? 0x347f85 : 0x287078;
        g.fillStyle(color, current % 3 === 2 ? 0.75 : 0.9).fillPoints(patch, true);
      }

      for (let index = 5; index < riverSamples.length - 2; index += 7) {
        const sample = riverSamples[index];
        const x = sample.x + (index * 11) % 23 - 11;
        if (index % 3 !== 0) {
          const y = sample.northEdge - sample.northShore - 5;
          g.lineStyle(1, index % 2 ? 0x566e42 : 0x71834d, 0.85)
            .lineBetween(x, y + 4, x - 4, y - 1)
            .lineBetween(x, y + 4, x + 4, y - 3);
        }
        if (index % 4 === 0) {
          const y = sample.southEdge + sample.southShore + 4;
          polygon(g, [
            { x: x - 8, y: y + 3 }, { x: x - 4, y: y - 5 },
            { x: x + 2, y: y - 7 }, { x: x + 10, y: y },
            { x: x + 6, y: y + 4 }
          ], index % 2 ? 0x827b69 : 0x928775, 0.95);
        }
      }

      for (let current = 0; current < Math.floor(worldWidth / 38); current += 1) {
        const x = 34 + ((current * 73 + current * current * 17) % (worldWidth - 68));
        const centerY = riverY + Math.sin(x / 112) * 24 + Math.sin(x / 53) * 8;
        const northEdge = centerY - 50 - Math.sin(x / 79) * 11 - Math.sin(x / 31) * 7;
        const southEdge = centerY + 44 + Math.sin(x / 101 + 1.1) * 12 + Math.sin(x / 43) * 7;
        const wavePosition = ((current * 29 + current * current * 7) % 71) / 70;
        const y = northEdge + 9 + wavePosition * (southEdge - northEdge - 18);
        const length = 17 + (current * 19 % 43);
        const color = current % 4 === 0 ? 0x14515d : 0x8ac3b5;
        const alpha = current % 4 === 0 ? 0.2 : 0.22;
        g.lineStyle(1, color, alpha);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + length * 0.2, y + Math.sin(current * 1.7) * 2.5);
        g.lineTo(x + length * 0.47, y + Math.sin(current * 1.7 + 1.2) * 3.5);
        g.lineTo(x + length * 0.73, y + Math.sin(current * 1.7 + 2.1) * 2.5);
        g.lineTo(x + length, y + Math.sin(current * 1.7 + 3.2) * 1.5);
        g.strokePath();
      }
      [[9,0,0.82],[13,0,0.78],[17,3,0.78],[8,12,0.82],[4,10,0.75],[15,-2,0.78]]
        .forEach(([x, y, scale]) => {
          const p = iso(x, y);
          drawTree(g, p.x, p.y + 17, scale);
        });
      const drawFarm = (x, y) => {
        const corners = [[x - 2,y - 2],[x + 2,y - 2],[x + 2,y + 2],[x - 2,y + 2]]
          .map(([gx, gy]) => iso(gx, gy));
        polygon(g, corners, 0x9a8253, 0.95, 0x756344, 0.45);
        for (let row = 1; row <= 5; row += 1) {
          const t = row / 6;
          const left = iso(x - 2 + t * 4, y - 2 + t * 4);
          const right = iso(x + 2 - t * 4, y - 2 + t * 4);
          g.lineStyle(2, row % 2 ? 0x657a40 : 0xb19a62, 0.8)
            .lineBetween(left.x, left.y, right.x, right.y);
        }
        const pathStart = iso(x - 2, y + 2);
        const pathEnd = iso(x - 1, y + 3);
        g.lineStyle(5, 0xb49b6a, 0.9).lineBetween(pathStart.x, pathStart.y, pathEnd.x, pathEnd.y);
      };
      // External-image farms (wheat east, vineyard south-west): the
      // artwork is a whole 4x4 plot, shown 3.6 tiles wide so a grass
      // margin stays around it; bottom-centre anchored to the plot
      // front corner, depth by front corner. Program-drawn field
      // stays as load fallback.
      const addFarmPlot = (key, x, y) => {
        if (!this.textures.exists(key)) {
          drawFarm(x, y);
          return;
        }
        const position = iso(x, y);
        const source = this.textures.get(key).getSourceImage();
        const width = tw * 3.6;
        this.add.image(position.x, position.y + th * 2, key)
          .setOrigin(0.5, 1)
          .setDisplaySize(width, width * source.height / source.width)
          .setDepth(position.y + th * 2);
      };
      addFarmPlot('farm-wheat', 22, 0);
      addFarmPlot('farm-vineyard', -1, 13);
      [[-4,9,0.62],[-2,11,0.68],[1,13,0.62],[-6,15,0.67],[15,-4,0.65],[-10,18,0.7]]
        .forEach(([x, y, scale]) => {
          const p = iso(x, y);
          drawTree(g, p.x, p.y + 15, scale);
        });
      for (let x = -6; x <= 22; x += 2) {
        for (let y = -2; y <= 18; y += 2) {
          const mark = terrainNoise(x, y, 23);
          if (mark % 7 !== 0) continue;
          const p = iso(x, y);
          const riverCenter = oy + 428 + Math.sin(p.x / 112) * 24 + Math.sin(p.x / 53) * 8;
          if (Math.abs(p.y - riverCenter) < 112) continue;
          const gx = p.x + (mark % 19) - 9;
          const gy = p.y + 6 + (mark % 11);
          g.lineStyle(1, mark % 2 ? 0x617746 : 0xa8b978, 0.65)
            .lineBetween(gx, gy + 3, gx - 2, gy)
            .lineBetween(gx, gy + 3, gx + 2, gy - 1);
          if (mark % 3 === 0) {
            g.fillStyle(mark % 2 ? 0xd5b56d : 0xc98d78, 0.8).fillCircle(gx + 3, gy, 1.5);
          }
        }
      }

      const roadKeys = new Set();
      const addRoad = (x, y) => roadKeys.add(`${x},${y}`);
      for (let x = -2; x <= 1; x++) addRoad(x, 6);
      for (let x = 2; x <= 9; x++) addRoad(x, 6);
      for (let y = 2; y <= 9; y++) addRoad(5, y);
      for (let y = 5; y <= 8; y++) addRoad(9, y);
      for (let x = 5; x <= 10; x++) addRoad(x, 9);
      for (let x = 9; x <= 14; x++) addRoad(x, 6);
      for (let x = 15; x <= 19; x++) addRoad(x, 6);
      for (let x = 8; x <= 9; x++) addRoad(x, 4);
      for (let y = 3; y <= 22; y += 1) addRoad(19, y);
      addRoad(11, 9);

      const housingPlots = [
        [3,5,21],[4,4,21],[6,5,21],[7,4,21],[3,7,21],
        [4,8,20],[6,8,20],[7,7,20],[8,3,21],
        [2,5,0],[2,7,0],[4,3,0],[4,5,0],[4,7,0],
        [6,4,0],[6,7,0],[4,2,0],[8,8,0],[8,5,0],
        [8,7,0],[10,5,0],[10,8,0],[6,10,0],[7,10,0],
        [7,8,0],[10,7,0],[11,7,0],[12,7,0],[13,7,0],
        [0,4,0],[1,3,0],[0,8,0],[2,10,0],[4,10,0],
        [7,11,0],[10,3,0],[11,3,0],[12,4,0],[14,8,0],[8,10,0]
      ].map(([x, y, residents]) => ({
        x, y, residents, capacity: 28, workersRecruited: 0, buildersAssigned: 0
      }));

      for (const key of roadKeys) {
        const [x, y] = key.split(',').map(Number);
        const p = cityIso(x, y);
        drawCobbleRoad(g, p.x, p.y);
      }
      const bridgeStart = cityIso(19, 3);
      const bridgeEnd = cityIso(19, 10);
      const bridgeDx = bridgeEnd.x - bridgeStart.x;
      const bridgeDy = bridgeEnd.y - bridgeStart.y;
      const bridgeLength = Math.hypot(bridgeDx, bridgeDy);
      const bridgeNormal = { x: -bridgeDy / bridgeLength, y: bridgeDx / bridgeLength };
      const bridgePoint = (ratio, offset = 0) => ({
        x: bridgeStart.x + ratio * bridgeDx + bridgeNormal.x * offset,
        y: bridgeStart.y + ratio * bridgeDy + bridgeNormal.y * offset
      });
      for (const ratio of [0.22, 0.5, 0.78]) {
        const support = bridgePoint(ratio);
        g.fillStyle(0x624a35, 0.95).fillRect(support.x - 4, support.y + 8, 8, 34);
      }
      for (let segment = 0; segment < 10; segment += 1) {
        const from = bridgePoint(segment / 10);
        const to = bridgePoint((segment + 1) / 10);
        g.lineStyle(34, 0x573d2b, 1).lineBetween(from.x, from.y, to.x, to.y);
        g.lineStyle(28, segment % 2 ? 0xa47a4d : 0xb28a58, 1)
          .lineBetween(from.x, from.y, to.x, to.y);
        const seamStart = bridgePoint((segment + 0.5) / 10, -13);
        const seamEnd = bridgePoint((segment + 0.5) / 10, 13);
        g.lineStyle(1, 0x674a31, 0.9).lineBetween(seamStart.x, seamStart.y, seamEnd.x, seamEnd.y);
      }
      for (const offset of [-15, 15]) {
        const start = bridgePoint(0, offset);
        const end = bridgePoint(1, offset);
        g.lineStyle(4, 0x5b3e2a, 1).lineBetween(start.x, start.y - 9, end.x, end.y - 9);
        g.lineStyle(2, 0xb18a58, 1).lineBetween(start.x, start.y - 10, end.x, end.y - 10);
        for (let ratio = 0; ratio <= 1; ratio += 0.125) {
          const deck = bridgePoint(ratio, offset);
          const rail = { x: deck.x, y: deck.y - 9 };
          g.lineStyle(3, 0x65462e, 1).lineBetween(deck.x, deck.y, rail.x, rail.y);
          g.fillStyle(0x65462e).fillRect(rail.x - 3, rail.y - 2, 6, 6);
        }
      }
      for (const ratio of [0, 1]) {
        const end = bridgePoint(ratio);
        g.fillStyle(0x65462e).fillRect(end.x - 5, end.y - 5, 10, 10);
      }

      const drawHouse = (x, y, tone, graphics = g, variant = 0) => {
        const p = cityIso(x, y);
        const base = p.y + 14;
        const styles = [
          { width: 17, depth: 9, height: 13, roofWidth: 22, roofDepth: 10, roofRise: 6 },
          { width: 19, depth: 10, height: 14, roofWidth: 23, roofDepth: 10, roofRise: 3 },
          { width: 15, depth: 9, height: 12, roofWidth: 20, roofDepth: 9, roofRise: 8 }
        ];
        const style = styles[variant];
        groundShadow(graphics, p.x, base + 1, style.width + 6, style.depth + 5);
        const box = isoBox(graphics, p.x, base, style.width, style.depth, style.height, 0xe2d2ad, 0xc2b38f);
        wallTexture(graphics, box, style.height, 0x8e8067);
        graphics.fillStyle(0xb4a17d).fillRect(p.x - style.width / 2 - 1, base - 2, style.width + 2, 3);
        doorWindow(graphics, p.x + 3, base - style.height + 6, Math.max(10, style.height - 6));
        const eaveY = base - style.height;
        if (variant === 1) {
          const north = { x: p.x, y: eaveY - style.roofDepth / 2 };
          const east = { x: p.x + style.roofWidth / 2, y: eaveY };
          const south = { x: p.x, y: eaveY + style.roofDepth / 2 };
          const west = { x: p.x - style.roofWidth / 2, y: eaveY };
          polygon(graphics, [north, west, south, east], tone, 1, 0x8e4933, 0.9);
        } else {
          roofTiles(graphics, p.x, eaveY, style.roofWidth, style.roofDepth, style.roofRise, tone);
        }
      };
      housingPlots.forEach((plot, i) => {
        const position = cityIso(plot.x, plot.y);
        // External-image housing module: level falls with distance from
        // the city centre so growth reads centre-out (palace -> tent).
        const centreDistance = Math.hypot(plot.x - 5.5, plot.y - 6);
        const level = centreDistance < 1.2
          ? 7
          : Math.max(0, Math.min(6, Math.round(7 - centreDistance * 1.15)));
        const key = `house-${level}`;
        if (this.textures.exists(key)) {
          const source = this.textures.get(key).getSourceImage();
          const width = tw * (1 + level * 0.05);
          this.add.image(position.x, position.y + th / 2, key)
            .setOrigin(0.5, 1)
            .setDisplaySize(width, width * source.height / source.width)
            .setDepth(position.y + th / 2);
        } else {
          const artwork = this.add.graphics().setDepth(position.y + 14);
          drawHouse(plot.x, plot.y, [0xb84f38, 0xd29a55, 0x8c5141][i % 3], artwork, i % 3);
        }
      });

      // External-image supply buildings (granary/warehouse/market):
      // bottom-centre anchored to tile front corner, depth by front
      // corner. Warehouse has 3 fill levels (sparse/medium/full) so
      // goods piles read visually; texture wired to live stock below. Program drawing stays as load fallback.
      const addSupplyBuilding = (key, x, y, widthTiles) => {
        const position = cityIso(x, y);
        const source = this.textures.get(key).getSourceImage();
        const width = tw * widthTiles;
        return this.add.image(position.x, position.y + th / 2, key)
          .setOrigin(0.5, 1)
          .setDisplaySize(width, width * source.height / source.width)
          .setDepth(position.y + th / 2);
      };
      const drawGranary = (x, y) => {
        const p = cityIso(x, y);
        const base = p.y + 15;
        groundShadow(g, p.x, base + 1, 56, 19);
        const box = isoBox(g, p.x, base, 39, 20, 31, 0xe1cfaa, 0xc0ad85);
        wallTexture(g, box, 31, 0x887657);
        g.fillStyle(0x95815c).fillRect(p.x - 22, base - 3, 44, 4);
        doorWindow(g, p.x + 2, base - 17, 17);
        roofTiles(g, p.x, base - 31, 49, 23, 16, 0xa85b35);
        for (let sack = 0; sack < 4; sack += 1) {
          const sx = p.x - 28 + (sack % 2) * 10;
          const sy = base - 5 - Math.floor(sack / 2) * 5;
          polygon(g, [
            { x: sx, y: sy + 3 }, { x: sx + 4, y: sy },
            { x: sx + 10, y: sy + 1 }, { x: sx + 12, y: sy + 5 },
            { x: sx + 2, y: sy + 6 }
          ], sack % 2 ? 0xc9a44f : 0xd6b75f, 1, 0x8d6a39, 0.8);
        }
      };
      if (this.textures.exists('supply-granary')) {
        addSupplyBuilding('supply-granary', 7, 2, 2.0);
      } else {
        drawGranary(7, 2);
      }

      const drawWarehouse = (x, y) => {
        const p = cityIso(x, y);
        const base = p.y + 15;
        groundShadow(g, p.x, base + 2, 62, 20);
        const box = isoBox(g, p.x, base, 46, 22, 29, 0xd8c69f, 0xbba982);
        wallTexture(g, box, 29, 0x837253);
        g.fillStyle(0x887452).fillRect(p.x - 25, base - 3, 50, 4);
        doorWindow(g, p.x + 2, base - 18, 18);
        roofTiles(g, p.x, base - 29, 56, 26, 15, 0x934a32);
      };
      // Live warehouse stock (src/warehouse-stock.js): pottery workshop
      // produces in, market consumes out, export caravan drains a
      // near-full warehouse. Texture follows fill thirds so goods piles
      // visibly grow and shrink.
      let warehouseLevel = warehouseFillLevel(city.warehouseStock);
      let warehouseArtwork = null;
      if (this.textures.exists('supply-warehouse-1')) {
        warehouseArtwork = addSupplyBuilding('supply-warehouse-1', 3, 9, 2.0);
      } else {
        drawWarehouse(3, 9);
      }
      const advanceWarehouse = (gameDeltaSeconds) => {
        if (!warehouseArtwork) return;
        const advanced = advanceWarehouseStock(city.warehouseStock, gameDeltaSeconds / 60);
        city.warehouseStock = advanced.stock;
        const level = advanced.fillLevel;
        if (level !== warehouseLevel && this.textures.exists(`supply-warehouse-${level}`)) {
          warehouseLevel = level;
          const width = tw * 2.0;
          const source = this.textures.get(`supply-warehouse-${level}`).getSourceImage();
          warehouseArtwork.setTexture(`supply-warehouse-${level}`)
            .setDisplaySize(width, width * source.height / source.width);
        }
      };

      // External-image pottery workshop on the east road by the wheat
      // farm: same anchoring/depth rules as supply buildings, program
      // drawing stays as load fallback.
      const drawWorkshop = (x, y) => {
        const p = cityIso(x, y);
        const base = p.y + 15;
        groundShadow(g, p.x, base + 2, 58, 20);
        const box = isoBox(g, p.x, base, 42, 21, 26, 0xdcc7a2, 0xbaa37e);
        wallTexture(g, box, 26, 0x837253);
        g.fillStyle(0x887452).fillRect(p.x - 23, base - 3, 46, 4);
        doorWindow(g, p.x + 2, base - 16, 16);
        roofTiles(g, p.x, base - 26, 52, 24, 14, 0xa85b35);
        g.fillStyle(0x9c5a3c).fillCircle(p.x - 26, base - 4, 6);
        g.fillStyle(0xb06a42).fillCircle(p.x + 27, base - 3, 5);
      };
      if (this.textures.exists('workshop-pottery')) {
        addSupplyBuilding('workshop-pottery', 18, 9, 2.0);
      } else {
        drawWorkshop(18, 9);
      }

      // External-image public buildings: grander than housing (2+ tiles),
      // bottom-centre anchored to the tile front corner, depth by front
      // corner like housing. Program drawing stays as load fallback.
      const addPublicBuilding = (key, x, y, widthTiles) => {
        const position = cityIso(x, y);
        const source = this.textures.get(key).getSourceImage();
        const width = tw * widthTiles;
        return this.add.image(position.x, position.y + th / 2, key)
          .setOrigin(0.5, 1)
          .setDisplaySize(width, width * source.height / source.width)
          .setDepth(position.y + th / 2);
      };
      let templeArtwork;
      const drawTemple = (x, y, graphics = g) => {
        const p = cityIso(x, y);
        const base = p.y + 13;
        groundShadow(graphics, p.x, base + 3, 83, 27);
        polygon(graphics, [
          { x: p.x - 34, y: base - 1 }, { x: p.x, y: base - 12 },
          { x: p.x + 35, y: base - 2 }, { x: p.x + 28, y: base + 5 },
          { x: p.x - 27, y: base + 5 }
        ], 0xb8a27a, 1, 0x776549, 0.9);
        polygon(graphics, [
          { x: p.x - 30, y: base + 4 }, { x: p.x, y: base - 6 },
          { x: p.x + 31, y: base + 4 }, { x: p.x + 25, y: base + 10 },
          { x: p.x - 24, y: base + 10 }
        ], 0xd1bf98, 1, 0x897755, 0.9);
        const box = isoBox(graphics, p.x, base, 56, 27, 52, 0xe4d8b9, 0xc3b691);
        wallTexture(graphics, box, 52, 0x958565);
        drawColumns(graphics, p.x, base - 1, 5, 11, 54);
        graphics.fillStyle(0xc9b58e).fillRect(p.x - 33, base - 56, 66, 5);
        graphics.fillStyle(0xe7d8b7).fillRect(p.x - 35, base - 60, 70, 4);
        roofTiles(graphics, p.x, base - 60, 76, 32, 22, 0xb66b43);
        graphics.lineStyle(1, 0x9c8056, 0.55).lineBetween(p.x - 22, base - 17, p.x + 22, base - 17);
      };
      if (this.textures.exists('public-temple')) {
        templeArtwork = addPublicBuilding('public-temple', 2, 2, 2.0);
      } else {
        templeArtwork = this.add.graphics().setDepth(cityIso(2, 2).y + 14);
        drawTemple(2, 2, templeArtwork);
      }

      let theaterArtwork;
      const drawTheater = (x, y, graphics = g) => {
        const p = cityIso(x, y);
        const base = p.y + 12;
        groundShadow(graphics, p.x, base + 3, 88, 27);
        polygon(graphics, [
          { x: p.x - 39, y: base - 21 }, { x: p.x, y: base - 31 },
          { x: p.x + 39, y: base - 21 }, { x: p.x + 28, y: base - 14 },
          { x: p.x - 28, y: base - 14 }
        ], 0xb7a47f, 1, 0x78694e, 0.8);
        const seatCenterY = base - 24;
        for (let tier = 0; tier < 5; tier += 1) {
          const outerX = 38 - tier * 6;
          const outerY = 25 - tier * 3;
          const innerX = outerX - 5;
          const innerY = outerY - 3;
          const points = [];
          for (let step = 0; step <= 8; step += 1) {
            const angle = Math.PI + Math.PI * step / 8;
            points.push({
              x: p.x + Math.cos(angle) * outerX,
              y: seatCenterY + Math.sin(angle) * outerY
            });
          }
          for (let step = 8; step >= 0; step -= 1) {
            const angle = Math.PI + Math.PI * step / 8;
            points.push({
              x: p.x + Math.cos(angle) * innerX,
              y: seatCenterY + Math.sin(angle) * innerY
            });
          }
          polygon(graphics, points, tier % 2 ? 0xb6a27d : 0xd2c09b, 1, 0x78694e, 0.9);
          graphics.lineStyle(1, 0xe2d2ae, 0.7)
            .lineBetween(p.x - outerX + 4, seatCenterY - 2, p.x + outerX - 4, seatCenterY - 2);
        }
        polygon(graphics, [
          { x: p.x - 18, y: base - 12 }, { x: p.x + 18, y: base - 12 },
          { x: p.x + 15, y: base - 3 }, { x: p.x - 15, y: base - 3 }
        ], 0x8e4d35, 1, 0x623a2b, 0.9);
        graphics.lineStyle(2, 0xd0bd93, 1).lineBetween(p.x - 19, base - 13, p.x + 19, base - 13);
        for (let step = 0; step < 3; step += 1) {
          const y = base + step * 4;
          graphics.lineStyle(2, 0x9d835d, 0.9)
            .lineBetween(p.x - 8 + step * 2, y, p.x + 8 - step * 2, y);
        }
        for (const entryX of [p.x - 12, p.x + 12]) {
          graphics.fillStyle(0xc5b18a).fillRect(entryX - 2, base - 3, 4, 10);
        }
        graphics.fillStyle(0x6d4130).fillRect(p.x - 5, base - 11, 10, 8);
        graphics.fillStyle(0xa77b4e).fillRect(p.x - 7, base - 13, 14, 2);
      };
      if (this.textures.exists('public-theater')) {
        theaterArtwork = addPublicBuilding('public-theater', -2, 5, 2.3);
      } else {
        theaterArtwork = this.add.graphics().setDepth(cityIso(-2, 5).y + 14);
        drawTheater(-2, 5, theaterArtwork);
      }

      const wallHeight = 38;
      const drawWallSegment = (from, to) => {
        const start = cityIso(from[0], from[1]);
        const end = cityIso(to[0], to[1]);
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const length = Math.hypot(dx, dy);
        if (!Number.isFinite(length) || length === 0) return;
        const normalX = -dy / length * 4;
        const normalY = dx / length * 4;
        const lowerA = { x: start.x + normalX, y: start.y + 13 + normalY };
        const lowerB = { x: end.x + normalX, y: end.y + 13 + normalY };
        const upperA = { x: lowerA.x, y: lowerA.y - wallHeight };
        const upperB = { x: lowerB.x, y: lowerB.y - wallHeight };
        const farA = { x: start.x - normalX, y: start.y + 13 - normalY };
        const farB = { x: end.x - normalX, y: end.y + 13 - normalY };
        const farUpperA = { x: farA.x, y: farA.y - wallHeight };
        const farUpperB = { x: farB.x, y: farB.y - wallHeight };
        polygon(g, [lowerA, lowerB, upperB, upperA], 0x887754, 1, 0x6f6045, 0.9);
        polygon(g, [farA, farB, farUpperB, farUpperA], 0xa99976, 1, 0x6f6045, 0.9);
        polygon(g, [upperA, upperB, farUpperB, farUpperA], 0xb9a47c, 1, 0x6f6045, 0.9);
        g.lineStyle(1, 0x6f6045, 0.8)
          .lineBetween(lowerA.x, lowerA.y - wallHeight / 2, lowerB.x, lowerB.y - wallHeight / 2)
          .lineBetween(farA.x, farA.y - wallHeight / 2, farB.x, farB.y - wallHeight / 2);
        for (const ratio of [0.25, 0.75]) {
          const centerX = upperA.x + (upperB.x - upperA.x) * ratio;
          const centerY = upperA.y + (upperB.y - upperA.y) * ratio;
          const halfAlongX = dx / length * 4;
          const halfAlongY = dy / length * 4;
          const merlonBase = [
            { x: centerX - halfAlongX + normalX, y: centerY - halfAlongY + normalY },
            { x: centerX + halfAlongX + normalX, y: centerY + halfAlongY + normalY },
            { x: centerX + halfAlongX - normalX, y: centerY + halfAlongY - normalY },
            { x: centerX - halfAlongX - normalX, y: centerY - halfAlongY - normalY }
          ];
          const merlonTop = merlonBase.map((point) => ({ x: point.x, y: point.y - 9 }));
          polygon(g, [merlonBase[0], merlonBase[1], merlonTop[1], merlonTop[0]], 0xa99976);
          polygon(g, [merlonBase[1], merlonBase[2], merlonTop[2], merlonTop[1]], 0x887754);
          polygon(g, merlonTop, 0xc5b38f, 1, 0x756448, 0.9);
        }
      };
      const drawWallTower = (x, y, gateTower = false) => {
        const p = cityIso(x, y);
        const base = p.y + 13;
        const width = gateTower ? 31 : 34;
        const depth = gateTower ? 25 : 28;
        const height = gateTower ? 48 : 54;
        groundShadow(g, p.x, base + 2, width + 18, depth + 10);
        const tower = isoBox(g, p.x, base, width, depth, height, 0xc1b08a, 0x93815d);
        wallTexture(g, tower, height, 0x716246);
        polygon(g, [
          { x: p.x, y: base - height - 11 }, { x: p.x + width / 2 + 3, y: base - height - 4 },
          { x: p.x, y: base - height + 3 }, { x: p.x - width / 2 - 3, y: base - height - 4 }
        ], 0xb9a47c, 1, 0x756448, 0.9);
        g.fillStyle(0xa58f68).fillRect(p.x - width / 2 - 2, base - height - 3, width + 4, 5);
        for (let merlon = -1; merlon <= 1; merlon += 1) {
          g.fillStyle(0xcbbb98).fillRect(p.x + merlon * 10 - 3, base - height - 10, 6, 8);
          g.lineStyle(1, 0x756448).strokeRect(p.x + merlon * 10 - 3, base - height - 10, 6, 8);
        }
        g.fillStyle(0x665039).fillRect(p.x - 1, base - 20, 2, 11);
      };
      const drawWallRun = (from, to) => {
        const spanX = Math.abs(to[0] - from[0]);
        const spanY = Math.abs(to[1] - from[1]);
        if ((spanX === 0 && spanY === 0)
          || (spanX !== 0 && spanY !== 0 && spanX !== spanY)) return;
        const dx = Math.sign(to[0] - from[0]);
        const dy = Math.sign(to[1] - from[1]);
        let x = from[0];
        let y = from[1];
        while (x !== to[0] || y !== to[1]) {
          const next = [x + dx, y + dy];
          drawWallSegment([x, y], next);
          [x, y] = next;
        }
      };
      drawWallRun([-4, -7], [16, -7]);
      drawWallRun([16, -7], [16, 10]);
      drawWallRun([14, 12], [-4, 30]);
      drawWallRun([-4, 30], [-4, -7]);
      for (const [x, y] of [[-4,-7],[16,-7],[-4,30]]) drawWallTower(x, y);
      for (const [x, y] of [[16,10],[14,12]]) drawWallTower(x, y, true);
      const gateStart = cityIso(16, 10);
      const gateEnd = cityIso(14, 12);
      g.lineStyle(8, 0xb9a47c, 1)
        .lineBetween(gateStart.x, gateStart.y - 27, gateEnd.x, gateEnd.y - 27);
      g.lineStyle(2, 0x6f6045, 1)
        .lineBetween(gateStart.x, gateStart.y - 30, gateEnd.x, gateEnd.y - 30);

      const drawLegionnaire = (x, y) => {
        const p = cityIso(x, y);
        const container = this.add.container(p.x, p.y).setDepth(p.y).setScale(personScale);
        const figure = this.add.graphics();
        groundShadow(figure, 0, 10, 20, 8, 0.25);
        figure.fillStyle(0x914233).fillRect(-5, -7, 10, 16);
        figure.lineStyle(1, 0x59382d).strokeRect(-5, -7, 10, 16);
        polygon(figure, [
          { x: -4, y: -15 }, { x: 0, y: -19 },
          { x: 5, y: -15 }, { x: 4, y: -10 },
          { x: -4, y: -10 }
        ], 0xdac394, 1, 0x745a3b, 0.9);
        figure.fillStyle(0xc19b55).fillRect(-7, -17, 14, 3);
        figure.fillStyle(0x9a6d3b).fillRect(-10, -4, 5, 11);
        figure.lineStyle(1, 0x5d402c).strokeRect(-10, -4, 5, 11);
        figure.lineStyle(2, 0x5f4b35).lineBetween(8, -18, 8, 8);
        container.add(figure);
      };
      drawLegionnaire(1, 6);
      drawLegionnaire(1, 7);
      drawLegionnaire(2, 7);

      const drawDock = (x, y) => {
        const p = cityIso(x, y);
        const start = { x: p.x, y: p.y };
        const end = cityIso(x + 3, y + 3);
        const side = { x: 18, y: -8 };
        polygon(g, [
          { x: start.x + side.x, y: start.y + side.y },
          { x: start.x - side.x, y: start.y - side.y },
          { x: end.x - side.x, y: end.y - side.y },
          { x: end.x + side.x, y: end.y + side.y }
        ], 0x795638, 1, 0x4d3525, 0.9);
        for (let plank = 0; plank < 7; plank += 1) {
          const ratio = plank / 6;
          const center = { x: start.x + (end.x - start.x) * ratio, y: start.y + (end.y - start.y) * ratio };
          g.lineStyle(1, plank % 2 ? 0xb18452 : 0x9a7045, 0.8)
            .lineBetween(center.x + side.x, center.y + side.y,
              center.x - side.x, center.y - side.y);
        }
        for (const ratio of [0.35, 0.7, 1]) {
          const postX = start.x + (end.x - start.x) * ratio;
          const postY = start.y + (end.y - start.y) * ratio;
          g.fillStyle(0x65462e).fillRect(postX - 3, postY + 2, 6, 28);
          g.fillStyle(0xb18452).fillRect(postX - 4, postY - 3, 8, 4);
        }
      };
      // External-image dock + merchant ship (one asset): stone quay
      // and crane on land, hull in the river, cart and a few amphorae
      // only (docks transfer goods, they do not store them). Anchored
      // like other supply buildings; program dock/ship stays fallback.
      if (this.textures.exists('supply-dock')) {
        addSupplyBuilding('supply-dock', 13, 9, 3.4);
      } else {
        drawDock(12, 8);

        const ship = cityIso(16, 10);
        groundShadow(g, ship.x + 1, ship.y + 14, 64, 18, 0.2);
        polygon(g, [
          { x: ship.x - 34, y: ship.y + 1 }, { x: ship.x - 23, y: ship.y + 16 },
          { x: ship.x + 22, y: ship.y + 16 }, { x: ship.x + 34, y: ship.y + 1 },
          { x: ship.x + 23, y: ship.y + 6 }, { x: ship.x - 24, y: ship.y + 6 }
        ], 0x563a2b, 1, 0x35271f, 1);
        polygon(g, [
          { x: ship.x - 23, y: ship.y }, { x: ship.x + 23, y: ship.y },
          { x: ship.x + 17, y: ship.y + 7 }, { x: ship.x - 17, y: ship.y + 7 }
        ], 0xb89c6d, 1, 0x6c4930, 0.9);
        for (let plank = -2; plank <= 2; plank += 1) {
          g.lineStyle(1, 0x76583a, 0.8).lineBetween(ship.x + plank * 8, ship.y + 1, ship.x + plank * 7, ship.y + 6);
        }
        g.lineStyle(2, 0x73533a, 0.9)
          .lineBetween(ship.x - 34, ship.y + 5, ship.x - 40, ship.y + 13)
          .lineBetween(ship.x - 32, ship.y + 12, ship.x - 40, ship.y + 20);
        g.lineStyle(3, 0x6c4930).lineBetween(ship.x, ship.y - 2, ship.x, ship.y - 39);
        polygon(g, [
          { x: ship.x + 2, y: ship.y - 35 }, { x: ship.x + 27, y: ship.y - 14 },
          { x: ship.x + 2, y: ship.y - 12 }
        ], 0xb04a35, 1, 0x783c2d, 0.9);
        polygon(g, [
          { x: ship.x - 2, y: ship.y - 33 }, { x: ship.x - 24, y: ship.y - 14 },
          { x: ship.x - 2, y: ship.y - 12 }
        ], 0xe6d6a8, 1, 0x9d835d, 0.9);
      }

      landmarkLabels = [
        { key: 'temple', text: this.add.text(cityIso(2, 2).x, cityIso(2, 2).y - 122, t('temple'), { fontSize: '14px', color: '#493625', backgroundColor: '#f3dfad', padding: { x: 4, y: 2 } }).setOrigin(0.5) },
        { key: 'theater', text: this.add.text(cityIso(-2, 5).x, cityIso(-2, 5).y - 120, t('theater'), { fontSize: '14px', color: '#493625', backgroundColor: '#f3dfad', padding: { x: 4, y: 2 } }).setOrigin(0.5) },
        { key: 'walls', text: this.add.text(cityIso(6, 1).x, cityIso(6, 1).y - 38, t('walls'), { fontSize: '14px', color: '#493625', backgroundColor: '#f3dfad', padding: { x: 4, y: 2 } }).setOrigin(0.5) },
        { key: 'legion', text: this.add.text(cityIso(1, 6).x + 20, cityIso(1, 6).y - 24, t('legion'), { fontSize: '14px', color: '#493625', backgroundColor: '#f3dfad', padding: { x: 4, y: 2 } }).setOrigin(0.5) }
      ];

      const houses = housingPlots.map((plot) => ({
        ...plot,
        label: this.add.text(cityIso(plot.x, plot.y).x, cityIso(plot.x, plot.y).y - 38, '', {
          fontSize: '10px',
          color: '#493625',
          backgroundColor: '#f3dfad',
          padding: { x: 3, y: 1 }
        }).setOrigin(0.5)
      }));
      const facilities = [
        { name: 'temple', x: 2, y: 2, workersRequired: 6, workersAssigned: 0, artwork: templeArtwork, route: [[5,2],[5,3],[5,4],[5,5],[5,6],[4,6],[3,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[8,6],[9,6],[9,5],[9,4],[8,4],[9,4],[9,5],[9,6],[8,6],[7,6],[6,6],[5,6],[5,5],[5,4],[5,3],[5,2]] },
        { name: 'theater', x: -2, y: 5, workersRequired: 8, workersAssigned: 0, artwork: theaterArtwork, route: [[-2,6],[-1,6],[0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[8,6],[9,6],[9,7],[9,8],[9,7],[9,6],[8,6],[7,6],[6,6],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[-1,6]] }
      ].map((facility) => ({
        ...facility,
        label: this.add.text(cityIso(facility.x, facility.y).x,
          cityIso(facility.x, facility.y).y - (facility.name === 'temple' ? 124 : 122), '', {
          fontSize: '11px',
          color: '#493625',
          backgroundColor: '#f3dfad',
          padding: { x: 4, y: 2 }
        }).setOrigin(0.5)
      }));

      const site = { x: 11, y: 8, access: [11,9], progress: 0, complete: false };
      const sitePosition = cityIso(site.x, site.y);
      const siteArtwork = this.add.graphics().setDepth(sitePosition.y + 14);
      const siteLabel = this.add.text(sitePosition.x, sitePosition.y - 42, '', {
        fontSize: '12px',
        color: '#493625',
        backgroundColor: '#f3dfad',
        padding: { x: 4, y: 2 }
      }).setOrigin(0.5).setDepth(sitePosition.y + 2);
      const drawSiteProgress = () => {
        siteArtwork.clear();
        const base = sitePosition.y + 14;
        groundShadow(siteArtwork, sitePosition.x, base + 2, 48, 17, 0.25);
        polygon(siteArtwork, [
          { x: sitePosition.x - 22, y: base - 2 }, { x: sitePosition.x, y: base - 10 },
          { x: sitePosition.x + 22, y: base - 2 }, { x: sitePosition.x + 17, y: base + 4 },
          { x: sitePosition.x - 17, y: base + 4 }
        ], 0xb99d69, 1, 0x80613f, 0.9);
        for (let brick = 0; brick < 5; brick += 1) {
          const bx = sitePosition.x - 22 + (brick % 3) * 13;
          const by = base - 1 - Math.floor(brick / 3) * 4;
          siteArtwork.fillStyle(brick % 2 ? 0xb77d4e : 0xc28b58).fillRect(bx, by, 9, 4);
          siteArtwork.lineStyle(1, 0x785338, 0.8).strokeRect(bx, by, 9, 4);
        }
        if (site.progress >= 30) {
          const wallProgress = site.progress < 68
            ? (site.progress - 30) / 38
            : 1;
          const wallHeight = 28 * wallProgress;
          const box = isoBox(siteArtwork, sitePosition.x, base, 35, 18, wallHeight, 0xe2d2ad, 0xc1b18f);
          wallTexture(siteArtwork, box, wallHeight, 0x89795e);
          if (wallHeight > 8) {
            siteArtwork.fillStyle(0x806344).fillRect(sitePosition.x - 4, base - wallHeight + 9, 8, Math.min(12, wallHeight - 8));
            siteArtwork.fillStyle(0x526d6b).fillRect(sitePosition.x + 8, base - wallHeight + 5, 6, 6);
            siteArtwork.lineStyle(1, 0xd3c18d, 0.85)
              .lineBetween(sitePosition.x + 11, base - wallHeight + 4, sitePosition.x + 11, base - wallHeight + 12);
          }
          const scaffoldHeight = Math.max(12, wallHeight + (site.progress >= 68 ? 12 : 5));
          for (const scaffoldX of [sitePosition.x - 25, sitePosition.x + 22]) {
            siteArtwork.fillStyle(0x68472f, 1).fillRect(scaffoldX, base - scaffoldHeight, 4, scaffoldHeight + 2);
            siteArtwork.fillStyle(0xa77b4e, 1).fillRect(scaffoldX - 2, base - scaffoldHeight, 8, 4);
            siteArtwork.lineStyle(2, 0x765137, 1)
              .lineBetween(scaffoldX + 3, base - scaffoldHeight + 7, scaffoldX + 15, base - scaffoldHeight + 18)
              .lineBetween(scaffoldX + 3, base - scaffoldHeight + 18, scaffoldX + 15, base - scaffoldHeight + 29);
          }
          for (let level = 0; level < 3; level += 1) {
            const platformY = base - scaffoldHeight + 9 + level * 13;
            if (platformY >= base - 3) continue;
            siteArtwork.fillStyle(0xb18452, 1).fillRect(sitePosition.x - 24, platformY, 50, 4);
            siteArtwork.lineStyle(1, 0x68472f, 0.95)
              .lineBetween(sitePosition.x - 24, platformY + 4, sitePosition.x + 26, platformY + 4)
              .lineBetween(sitePosition.x - 8, platformY, sitePosition.x - 8, platformY + 4)
              .lineBetween(sitePosition.x + 9, platformY, sitePosition.x + 9, platformY + 4);
          }
          for (let board = 0; board < 3; board += 1) {
            const boardX = sitePosition.x + 27 + board * 2;
            const boardY = base + 1 - board * 4;
            siteArtwork.fillStyle(board % 2 ? 0x9b7045 : 0xb18452, 1)
              .fillRect(boardX, boardY, 16, 3);
            siteArtwork.lineStyle(1, 0x68472f, 0.9)
              .lineBetween(boardX + 2, boardY + 1, boardX + 14, boardY + 1);
          }
          if (site.progress >= 68) {
            const roofRise = 16 * Math.min(1, (site.progress - 68) / 32);
            if (roofRise > 1) roofTiles(siteArtwork, sitePosition.x, base - wallHeight, 44, 21, roofRise, 0xb66b43);
          }
        }
      };
      const updateSiteLabel = () => {
        const stage = site.progress < 30 ? t('foundation')
          : site.progress < 68 ? t('wallsStage') : t('roofStage');
        siteLabel.setText(`${t('construction')} · ${t('market')} · ${stage} ${Math.floor(site.progress)}%`);
      };
      drawSiteProgress();
      const roadLabelPosition = cityIso(19, 17);
      const roadLabel = this.add.text(roadLabelPosition.x + 48, roadLabelPosition.y - 18, t('roadToRome'), {
        fontSize: '12px',
        color: '#493625',
        backgroundColor: '#f3dfad',
        padding: { x: 4, y: 2 }
      }).setOrigin(0.5);

      const makePerson = (gridX, gridY, color) => {
        const point = cityIso(gridX, gridY);
        const container = this.add.container(point.x, point.y).setScale(personScale);
        const shadow = this.add.graphics();
        polygon(shadow, [
          { x: -7, y: 8 }, { x: 0, y: 5 }, { x: 8, y: 7 },
          { x: 5, y: 11 }, { x: -5, y: 12 }
        ], 0x403b2d, 0.34);
        const leftLeg = this.add.line(-3, 10, 0, -3, 0, 5, 0x4a3829).setLineWidth(2);
        const rightLeg = this.add.line(3, 10, 0, -3, 0, 5, 0x4a3829).setLineWidth(2);
        const body = this.add.rectangle(0, 1, 8, 13, color).setStrokeStyle(1, 0xf1d6a5);
        const head = this.add.rectangle(0, -9, 8, 8, 0xe1bd91).setStrokeStyle(1, 0x74513b);
        container.add([shadow, leftLeg, rightLeg, body, head]);
        container.setDepth(point.y + 3);
        return { container, route: [], index: 1, phase: 0 };
      };
      const buildingTiles = new Set([
        ...housingPlots.map(({ x, y }) => `${x},${y}`),
        ...facilities.map(({ x, y }) => `${x},${y}`),
        `${site.x},${site.y}`,
        '3,9',
        '7,2',
        '18,9',
        '2,1',
        '9,1'
      ]);
      for (const [farmX, farmY] of [[22,0],[-1,13]]) {
        for (let x = farmX - 2; x < farmX + 2; x += 1) {
          for (let y = farmY - 2; y < farmY + 2; y += 1) {
            buildingTiles.add(`${x},${y}`);
          }
        }
      }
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
      const immigrantEntry = [14, 6];
      const reachableRoadKeys = new Set();
      if (isWalkableRoad(immigrantEntry)) {
        const queue = [immigrantEntry];
        reachableRoadKeys.add(`${immigrantEntry[0]},${immigrantEntry[1]}`);
        while (queue.length) {
          const current = queue.shift();
          roadNeighbors(current).forEach((next) => {
            const key = `${next[0]},${next[1]}`;
            if (!reachableRoadKeys.has(key)) {
              reachableRoadKeys.add(key);
              queue.push(next);
            }
          });
        }
      }
      const accessRoadFor = (plot) => roadNeighbors([plot.x, plot.y])
        .find(([x, y]) => reachableRoadKeys.has(`${x},${y}`));
      const immigrants = [];
      const pendingFor = (house) => immigrants.filter((immigrant) => immigrant.home === house).length;
      const builders = [];
      const recruiters = facilities.map((facility, index) => {
        const sprite = makePerson(facility.route[0][0], facility.route[0][1], 0x76518d);
        sprite.route = validateRoadRoute(facility.route);
        sprite.index = 1;
        sprite.facility = facility;
        sprite.phase = index * 0.8;
        sprite.marker = this.add.text(sprite.container.x, sprite.container.y - 13, t('recruiter'), {
          fontSize: '9px',
          color: '#493625',
          backgroundColor: '#f3dfad',
          padding: { x: 2, y: 1 }
        }).setOrigin(0.5).setDepth(sprite.container.depth + 1);
        return sprite;
      });
      let immigrantsArrived = 0;
      let immigrationTimer = 4;
      let builderCrewDispatched = false;
      const refreshSimulation = () => {
        houses.forEach((house) => {
          const roadNote = accessRoadFor(house) ? '' : ` · ${t('needsRoad')}`;
          house.label.setText(`${t('residents')} ${house.residents}/${house.capacity}${roadNote}`);
        });
        facilities.forEach((facility) => {
          const ratio = facility.workersAssigned / facility.workersRequired;
          facility.artwork.setAlpha(0.35 + ratio * 0.65);
          const status = ratio < 1 ? ` · ${t('idle')}` : '';
          facility.label.setText(`${t(facility.name)} · ${t('staffing')} ${facility.workersAssigned}/${facility.workersRequired} · ${t('efficiency')} ${Math.round(ratio * 100)}%${status}`);
        });
        recruiters.forEach((recruiter) => recruiter.marker.setText(t('recruiter')));
        roadLabel.setText(t('roadToRome'));
        if (site.complete) siteLabel.setText(t('market'));
        else updateSiteLabel();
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
      const movePerson = (person, step) => {
        const targetGrid = person.route[person.index];
        if (!targetGrid) return true;
        const target = cityIso(targetGrid[0], targetGrid[1]);
        const dx = target.x - person.container.x;
        const dy = target.y - person.container.y;
        const remaining = Math.hypot(dx, dy);
        person.phase += step * 0.3;
        const stride = Math.sin(person.phase) * 3;
        person.container.list[1].setRotation(stride * 0.12);
        person.container.list[2].setRotation(-stride * 0.12);
        if (remaining <= step) {
          person.container.setPosition(target.x, target.y);
          person.container.setDepth(target.y + 3);
          person.index += 1;
          return person.index >= person.route.length;
        }
        if (remaining > 0) {
          person.container.x += dx / remaining * step;
          person.container.y += dy / remaining * step;
          person.container.setDepth(person.container.y + 3);
        }
        return false;
      };
      const dispatchBuilders = () => {
        builderCrewDispatched = true;
        immigrantHomes.slice(0, 3).forEach((house, index) => {
          const access = accessRoadFor(house);
          const path = access && findRoadPath(access, site.access);
          if (!path || path.length === 0) return;
          const builder = makePerson(access[0], access[1], [0x9d3f32,0xd3a33d,0x3f6a75][index]);
          builder.route = path;
          builder.index = 1;
          builder.arrived = false;
          builders.push(builder);
        });
      };
      const immigrantHomes = [];
      const launchImmigrant = () => {
        if (immigrants.length >= 2) return;
        // Food and jobs count too (#3 follow-up): when the outlook turns
        // negative, nobody new moves in even if houses stand empty.
        const vacantHousing = houses
          .filter((house) => accessRoadFor(house))
          .reduce((sum, house) => sum + Math.max(0, house.capacity - house.residents - pendingFor(house)), 0);
        const facilityJobs = facilities.reduce((sum, facility) => sum + facility.workersRequired, 0);
        if (immigrationOutlook(city, { vacantHousing, facilityJobs }).migration <= 0) return;
        const home = chooseImmigrantHome(houses, pendingFor, (house) => !!accessRoadFor(house));
        const access = home && accessRoadFor(home);
        const path = access && findRoadPath(immigrantEntry, access);
        if (!home || !path || path.length === 0) return;
        const immigrant = makePerson(immigrantEntry[0], immigrantEntry[1], 0x3f6a75);
        immigrant.route = path;
        immigrant.index = 1;
        immigrants.push({ sprite: immigrant, home });
      };
      const drawMarket = () => {
        if (this.textures.exists('supply-market')) {
          const source = this.textures.get('supply-market').getSourceImage();
          const width = tw * 1.9;
          this.add.image(sitePosition.x, sitePosition.y + th / 2, 'supply-market')
            .setOrigin(0.5, 1)
            .setDisplaySize(width, width * source.height / source.width)
            .setDepth(sitePosition.y + th / 2);
          site.complete = true;
          siteArtwork.setVisible(false);
          siteLabel.setText(t('market'));
          builders.forEach((builder) => builder.container.setVisible(false));
          return;
        }
        const artwork = this.add.graphics().setDepth(sitePosition.y + 14);
        const base = sitePosition.y + 14;
        groundShadow(artwork, sitePosition.x, base + 2, 54, 18);
        const box = isoBox(artwork, sitePosition.x, base, 37, 19, 24, 0xe5d6b5, 0xc6b58f);
        wallTexture(artwork, box, 24, 0x8e8067);
        roofTiles(artwork, sitePosition.x, base - 24, 46, 22, 14, 0xa84b35);
        doorWindow(artwork, sitePosition.x + 2, base - 15, 15);
        for (let stall = 0; stall < 3; stall += 1) {
          const sx = sitePosition.x - 27 + stall * 19;
          const sy = base + 6 + (stall % 2) * 4;
          artwork.fillStyle(0x6a4b32).fillRect(sx, sy, 15, 5);
          artwork.fillStyle(stall % 2 ? 0xb54b38 : 0xc5964e).fillTriangle(sx - 1, sy, sx + 7, sy - 11, sx + 16, sy);
          artwork.lineStyle(1, 0x67452f).lineBetween(sx + 1, sy, sx + 1, sy + 8)
            .lineBetween(sx + 14, sy, sx + 14, sy + 8);
          artwork.fillStyle(0xd0a343 + stall * 0x030000).fillRect(sx + 3, sy + 1, 3, 3);
          artwork.fillStyle(0x758148).fillRect(sx + 8, sy + 1, 4, 3);
        }
        site.complete = true;
        siteArtwork.setVisible(false);
        siteLabel.setText(t('market'));
        builders.forEach((builder) => builder.container.setVisible(false));
      };
      detailLabels = [
        ...houses.map((house) => house.label),
        ...facilities.map((facility) => facility.label),
        siteLabel,
        ...recruiters.map((recruiter) => recruiter.marker)
      ];
      applyLabelVisibility();
      refreshSimulationLabels = refreshSimulation;
      refreshSimulation();

      const routes = [
        [[5,2],[5,4],[5,6],[3,6],[2,6],[3,6],[5,6],[5,4]],
        [[5,6],[7,6],[9,6],[12,6],[14,6],[12,6],[9,6],[7,6]],
        [[9,5],[9,6],[9,8],[9,7],[9,5],[9,6]],
        [[5,8],[5,6],[5,4],[5,2],[5,4],[5,6]],
        [[8,4],[9,4],[9,6],[9,8],[9,6],[9,4]],
        [[5,9],[7,9],[10,9],[9,9],[7,9],[5,9]],
        [[2,6],[5,6],[9,6],[13,6],[9,6],[5,6]],
        [[9,8],[9,6],[7,6],[5,6],[5,3],[5,6],[9,6]],
        [[5,2],[5,6],[5,9],[8,9],[10,9],[8,9],[5,9]],
        [[8,4],[9,4],[9,5],[9,8],[9,6],[8,6],[5,6]],
        [[10,9],[9,9],[8,9],[5,9],[5,6],[9,6],[9,8]],
        [[3,6],[5,6],[5,8],[5,9],[7,9],[9,9],[9,6]]
      ];
      const colors = [
        0x9d3f32,0x3f6a75,0xd3a33d,0x6e4c78,0x7d6b3d,0xb84f38,
        0x8c633e,0x53734a,0xa65748,0x78643e,0x50687a,0xb07d42
      ];
      const walkers = routes.map((route, i) => {
        const start = cityIso(route[0][0], route[0][1]);
        const container = this.add.container(start.x, start.y);
        const shadow = this.add.graphics();
        polygon(shadow, [
          { x: -7, y: 8 }, { x: 0, y: 5 }, { x: 8, y: 7 },
          { x: 5, y: 11 }, { x: -5, y: 12 }
        ], 0x403b2d, 0.34);
        const leftLeg = this.add.line(-3, 10, 0, -3, 0, 5, 0x4a3829).setLineWidth(2);
        const rightLeg = this.add.line(3, 10, 0, -3, 0, 5, 0x4a3829).setLineWidth(2);
        const body = this.add.rectangle(0, 1, 8, 13, colors[i]).setStrokeStyle(1, 0xf1d6a5);
        const head = this.add.rectangle(0, -9, 8, 8, 0xe1bd91).setStrokeStyle(1, 0x74513b);
        container.add([shadow, leftLeg, rightLeg, body, head]);
        container.setScale(personScale);
        container.setDepth(start.y);
        return { container, route: validateRoadRoute(route), index: 1, phase: i * 0.8 };
      });

      const seasonalCanopies = this.add.graphics().setDepth(70);
      const ambientTintOverlay = this.add.graphics().setDepth(71);
      const festivalArtwork = this.add.graphics().setDepth(72);
      const treeSites = [[9,0,0.82],[13,0,0.78],[17,3,0.78],[8,12,0.82],[4,10,0.75],[15,-2,0.78]]
        .map(([x, y, scale]) => {
          const point = iso(x, y);
          return { x: point.x, y: point.y + 17, scale };
        });

      refreshSeasonalVisuals = () => {
        const from = seasonPalettes[seasonTransitionFrom];
        const to = seasonPalettes[targetSeason];
        const rawProgress = seasonTransitioning ? seasonTransition : 1;
        const blend = rawProgress * rawProgress * (3 - 2 * rawProgress);
        const ambientColor = mixColor(from.ambientTint, to.ambientTint, blend);
        ambientTintOverlay.clear().fillStyle(ambientColor, 0.2)
          .fillRect(0, 0, worldWidth, worldHeight);
        seasonalCanopies.clear();
        treeSites.forEach(({ x, y, scale }) => {
          const dark = from.treeCanopyDark.map((color, index) =>
            mixColor(color, to.treeCanopyDark[index], blend));
          const leaves = from.treeCanopy.map((color, index) =>
            mixColor(color, to.treeCanopy[index], blend));
          const snowAlpha = seasonTransitionFrom === 'winter'
            ? 1 - blend
            : targetSeason === 'winter' ? blend : 0;
          polygon(seasonalCanopies, [
            { x: x - 14 * scale, y: y - 11 * scale }, { x: x - 10 * scale, y: y - 25 * scale },
            { x: x - 2 * scale, y: y - 36 * scale }, { x: x + 9 * scale, y: y - 31 * scale },
            { x: x + 15 * scale, y: y - 17 * scale }, { x: x + 7 * scale, y: y - 8 * scale },
            { x: x - 8 * scale, y: y - 7 * scale }
          ], dark[0], 1, dark[1], 0.85);
          polygon(seasonalCanopies, [
            { x: x - 9 * scale, y: y - 20 * scale }, { x: x - 3 * scale, y: y - 34 * scale },
            { x: x + 5 * scale, y: y - 30 * scale }, { x: x + 11 * scale, y: y - 18 * scale },
            { x: x + 3 * scale, y: y - 13 * scale }, { x: x - 7 * scale, y: y - 12 * scale }
          ], leaves[1]);
          polygon(seasonalCanopies, [
            { x: x - 10 * scale, y: y - 12 * scale }, { x: x - 5 * scale, y: y - 21 * scale },
            { x: x + 1 * scale, y: y - 17 * scale }, { x: x + 4 * scale, y: y - 9 * scale },
            { x: x - 5 * scale, y: y - 7 * scale }
          ], leaves[2]);
          if (snowAlpha > 0) {
            seasonalCanopies.lineStyle(2 * scale, 0xf4f8fa, snowAlpha * 0.82)
              .lineBetween(x - 9 * scale, y - 24 * scale, x + 7 * scale, y - 24 * scale)
              .lineBetween(x - 5 * scale, y - 15 * scale, x + 9 * scale, y - 15 * scale);
          }
        });
      };

      const festivalSites = [[0,4],[15,4],[7,11]].map(([x, y]) => {
        const point = cityIso(x, y);
        return { x: point.x, y: point.y + 12 };
      });
      const drawFestivalFlag = (site, decoration, index) => {
        const x = site.x + (index - 1) * 9;
        const top = site.y - 42;
        festivalArtwork.lineStyle(2, 0x705238, 0.95).lineBetween(x, top, x, site.y);
        polygon(festivalArtwork, [
          { x, y: top + 1 }, { x: x + 15, y: top + 5 },
          { x: x + 11, y: top + 13 }, { x, y: top + 11 }
        ], index % 2 ? decoration.color : decoration.bannerColor, 1, 0x705238, 0.75);
        festivalArtwork.fillStyle(decoration.particleColor, 0.9)
          .fillCircle(x + 5 + Math.sin(city.elapsedGameSeconds + index) * 3, top - 4, 2);
      };

      refreshFestivalVisuals = () => {
        festivalArtwork.clear();
        if (!festivalActive) return;
        const decoration = festivalDecorations[festivalActive.id];
        const pulse = 0.78 + Math.sin(city.elapsedGameSeconds * 3) * 0.12;
        festivalSites.forEach((site, index) => {
          const x = site.x;
          const y = site.y;
          if (festivalActive.id === 'ludi_romani') {
            drawFestivalFlag(site, decoration, index);
          } else if (festivalActive.id === 'saturnalia') {
            festivalArtwork.lineStyle(4, decoration.color, 0.95)
              .strokeCircle(x, y - 18, 12);
            festivalArtwork.fillStyle(decoration.particleColor, 0.95)
              .fillCircle(x - 8, y - 25, 2).fillCircle(x + 8, y - 11, 2);
            [-5, 5].forEach((offset) => {
              festivalArtwork.fillStyle(decoration.color, 0.85).fillRect(x + offset - 2, y - 9, 4, 10);
              festivalArtwork.fillStyle(decoration.bannerColor, pulse)
                .fillCircle(x + offset, y - 12, 4);
              polygon(festivalArtwork, [
                { x: x + offset, y: y - 21 }, { x: x + offset - 4, y: y - 13 },
                { x: x + offset + 4, y: y - 13 }
              ], decoration.bannerColor, pulse);
            });
          } else if (festivalActive.id === 'floralia') {
            festivalArtwork.lineStyle(3, decoration.color, 0.95)
              .lineBetween(x - 17, y - 16, x - 9, y - 7)
              .lineBetween(x - 9, y - 7, x, y - 15)
              .lineBetween(x, y - 15, x + 9, y - 7)
              .lineBetween(x + 9, y - 7, x + 17, y - 16);
            for (let petal = 0; petal < 5; petal += 1) {
              const px = x - 13 + petal * 7;
              const py = y - 14 + (petal % 2) * 5;
              festivalArtwork.fillStyle(decoration.bannerColor, 1)
                .fillCircle(px, py, 3);
              festivalArtwork.fillStyle(decoration.particleColor, pulse)
                .fillCircle(px + Math.sin(city.elapsedGameSeconds + petal) * 4, py - 8, 2);
            }
          } else if (festivalActive.id === 'vestalia') {
            festivalArtwork.fillStyle(decoration.color, 0.95)
              .fillRect(x - 12, y - 12, 24, 8);
            festivalArtwork.fillStyle(decoration.bannerColor, pulse)
              .fillCircle(x, y - 20, 10);
            for (const offset of [-7, 0, 7]) {
              polygon(festivalArtwork, [
                { x: x + offset, y: y - 41 },
                { x: x + offset - 4, y: y - 24 },
                { x: x + offset + 4, y: y - 24 }
              ], decoration.bannerColor, pulse);
            }
            festivalArtwork.fillStyle(decoration.particleColor, 1)
              .fillEllipse(x - 7, y - 7, 9, 5).fillEllipse(x + 7, y - 7, 9, 5);
          } else if (festivalActive.id === 'ceres') {
            festivalArtwork.fillStyle(decoration.color, 0.95)
              .fillRect(x - 14, y - 8, 28, 8);
            festivalArtwork.fillStyle(decoration.bannerColor, 1)
              .fillTriangle(x - 16, y - 9, x, y - 15, x + 16, y - 9);
            for (let stalk = -2; stalk <= 2; stalk += 1) {
              const stalkX = x + stalk * 6;
              festivalArtwork.lineStyle(2, decoration.bannerColor, 1)
                .lineBetween(stalkX, y - 13, stalkX + stalk * 2, y - 35);
              festivalArtwork.fillStyle(decoration.particleColor, 1)
                .fillEllipse(stalkX + stalk * 2, y - 35, 4, 7);
            }
          }
        });
      };
      refreshSeasonalVisuals();
      refreshFestivalVisuals();

      this.events.on('update', (_, rawDelta) => {
        // Cap one frame's step so returning from a hidden tab does not
        // jump the city forward by the whole time away.
        const delta = Math.min(rawDelta, 1000);
        const zoomLerp = 1 - Math.exp(-delta * 0.012);
        const nextZoom = Phaser.Math.Clamp(Phaser.Math.Linear(camera.zoom, targetZoom, zoomLerp), 0.6, 2);
        if (nextZoom !== camera.zoom) {
          const worldBefore = camera.getWorldPoint(zoomAnchor.x, zoomAnchor.y);
          camera.zoom = nextZoom;
          const worldAfter = camera.getWorldPoint(zoomAnchor.x, zoomAnchor.y);
          camera.scrollX += worldBefore.x - worldAfter.x;
          camera.scrollY += worldBefore.y - worldAfter.y;
        }
        if (city.paused) return;
        const previousDay = city.gameDay;
        const gameDelta = delta * city.speedScale / 1000;
        city.elapsedGameSeconds += gameDelta;
        city.gameDay = Math.floor(city.elapsedGameSeconds / 60) + 1;
        updateSeasonState(delta);
        if (Math.floor((city.gameDay - 1) / 30) !== Math.floor((previousDay - 1) / 30)) {
          settleCityMonth(city, {
            residences: houses.map((house) => ({ level: 1, population: house.residents })),
            roadCount: roadKeys.size,
            publicBuildings: facilities.map(() => ({ monthlyMaintenance: 2 }))
          });
        }
        if (city.gameDay !== previousDay) renderStats();
        advanceWarehouse(gameDelta);
        refreshSeasonalVisuals();
        refreshFestivalVisuals();
        const step = 38 * city.speedScale * delta / 1000;
        immigrationTimer -= gameDelta;
        if (immigrationTimer <= 0) {
          launchImmigrant();
          immigrationTimer = 8;
        }
        immigrants.forEach((immigrant, index) => {
          if (!movePerson(immigrant.sprite, step)) return;
          immigrant.home.residents += 1;
          city.population += 1;
          immigrantsArrived += 1;
          if (immigrantsArrived <= 3) immigrant.home.buildersAssigned += 1;
          immigrantHomes.push(immigrant.home);
          immigrant.sprite.container.destroy();
          immigrants.splice(index, 1);
          renderStats();
          refreshSimulation();
          if (immigrantsArrived >= 3 && !builderCrewDispatched) dispatchBuilders();
        });
        recruiters.forEach((recruiter) => {
          const previousIndex = recruiter.index;
          const finishedRoute = movePerson(recruiter, step);
          if (recruiter.index !== previousIndex) {
            const reached = recruiter.route[previousIndex];
            if (reached) recruitAtRoad(recruiter, reached[0], reached[1]);
          }
          if (finishedRoute) recruiter.index = 1;
          const markerY = recruiter.container.y - 13;
          recruiter.marker.setPosition(recruiter.container.x, markerY);
          recruiter.marker.setDepth(recruiter.container.depth + 1);
        });
        builders.forEach((builder) => {
          if (!builder.arrived && movePerson(builder, step)) builder.arrived = true;
        });
        if (!site.complete && builders.length > 0 && builders.every((builder) => builder.arrived)) {
          site.progress = Math.min(100, site.progress + gameDelta * builders.length * 0.4);
          drawSiteProgress();
          updateSiteLabel();
          if (site.progress >= 100) drawMarket();
        }
        walkers.forEach((walker) => {
          const targetGrid = walker.route[walker.index];
          const target = cityIso(targetGrid[0], targetGrid[1]);
          const dx = target.x - walker.container.x;
          const dy = target.y - walker.container.y;
          const remaining = Math.hypot(dx, dy);
          walker.phase += delta * 0.012 * city.speedScale;
          const stride = Math.sin(walker.phase) * 3;
          walker.container.list[1].setRotation(stride * 0.12);
          walker.container.list[2].setRotation(-stride * 0.12);
          if (remaining <= step) {
            walker.container.setPosition(target.x, target.y);
            walker.index = (walker.index + 1) % walker.route.length;
          } else if (remaining > 0) {
            walker.container.x += dx / remaining * step;
            walker.container.y += dy / remaining * step;
          }
          walker.container.setDepth(walker.container.y);
        });
      });
    }
  }
});
showMessage('initialMessage');
updateLanguage();
