import { adviceFor, advanceGoals, currentGoal } from './guidance.js';
import { GROW_DAYS, growHouses, homeNeeds } from './housing.js';
import { MONTHLY_FOOD_PER_FARM, MONTHLY_FOOD_PER_VEGETABLE_FARM, SECONDS_PER_DAY, buildingOf, createGameState, populationOf, settleCityMonth, immigrationOutlook } from './game-state.js';
import { WAREHOUSE_CAPACITY, advanceWarehouseStock, warehouseFillLevel } from './warehouse-stock.js';
import { chooseImmigrantHome } from './migration.js';
import {
  PALETTE, PIXEL_TILES, SEASON_GROUND, SEASON_LEAVES, TILE_W, TILE_H, recolourPixels,
  anchoredScroll, clampZoom, groundTile, inBoxShadow, inRoundShadow,
  riverKind, shadePixels, snapScroll, snapZoom, stepZoom,
  ROAD_EAST, ROAD_NORTH, ROAD_SOUTH, ROAD_WEST
} from './pixel-art.js';
import {
  CITY_ART, CITY_ART_KEYS, FESTIVAL_SITES, GUARDS, SHIP, TREES, artFor, artHeight, artTiles, footprint, footprintCentre, houseArt
} from './city-art.js';
import { PEOPLE, WALK_FRAMES, facingFor, frameOf, walkFrame } from './people-art.js';
import { CARTS, STROLLERS, cartLook, cartRoute, routeTiles } from './street-life.js';
import {
  ORDER_COSTS, ORDER_KINDS, BUILDER_RATE, CITY_ENTRY, FARM_KIND, advanceProject, completeProject, placeOrder, planOrder, reachableRoads, roadKeysOf
} from './orders.js';
import { restoreCity, serializeCity } from './city-save.js';
import { SAVE_SCHEMA_VERSION, createSaveStore } from './save.js';

const paletteColor = (key) => parseInt(PALETTE[key].slice(1), 16);

const APP_VERSION = '0.2.58';
const LABEL_DEPTH = 100000;
const LABEL_FONT = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", "Hiragino Sans", sans-serif';
const translations = {
  'zh-TW': {
    loading: '載入中…', pause: '暫停', resume: '繼續', speed: '速度',
    save: '儲存', language: '語言', gameSpeed: '遊戲速度',
    denarii: '第納里', population: '人口', temple: '神殿',
    theater: '劇場', walls: '城牆', legion: '軍團',
    date: '日期', panel: '城市管理', orders: '下令', advisors: '顧問',
    versionNote: '含 v0.2.7 存檔遷移', migrated: '已遷移 v0.2.7 存檔。',
    ordersHeading: '城市建設', data: '存檔與語言', advisorHeading: '顧問報告',
    advice_foodOut: '糧倉空了，房子開始變差。快蓋農場。',
    advice_foodLow: '存糧大約只夠 {months} 個月，該蓋農場了。',
    advice_foodShrinking: '吃的比種的多，存糧還夠 {months} 個月。早點蓋農場比較安心。',
    advice_treasuryLow: '國庫只剩 {denarii} 第納里，先別急著花錢。',
    advice_losingMoney: '上個月虧了 {amount} 第納里。住的人多、房子好，稅才收得多。',
    advice_unemployed: '有 {percent}% 的人沒工作。蓋學校、浴場、圖書館或農場，給大家工作。',
    advice_unemployedRoad: '有 {percent}% 的人沒工作，但能蓋的地方不夠，先鋪一段路開地。',
    advice_needRoad: '想蓋的地方還沒路，先鋪一段路開地。',
    advice_housingFull: '空房只剩 {vacant} 個位子，蓋新住宅才有人搬進來。',
    advice_marketSoon: '市場蓋到 {progress}%。蓋好後有 {waiting} 間房子可以升級。',
    advice_allWell: '吃得飽，每個月還多 {surplus} 份糧。照著目標往前蓋吧。',
    adviceOrder: '{order}（{cost} 第納里）',
    goal: '目標：{goal}（{now}/{target}）', goalReached: '達成目標：{goal}！',
    goal_firstHouse: '蓋一間新住宅', goal_people250: '人口到 250', goal_firstFarm: '蓋一座農場',
    goal_theaterStaff: '劇場補滿人手', goal_firstWinter: '不欠債過完第一年', goal_people500: '人口到 500',
    goal_firstSchool: '蓋一間學校', goal_firstBathhouse: '蓋一間浴場', goal_people750: '人口到 750',
    goal_firstLibrary: '蓋一間圖書館', goal_firstWell: '挖一口井', goal_vegetableFarm: '蓋一座蔬菜農場',
    goal_people1000: '人口到 1000', goal_secondSchool: '蓋第二間學校', goal_people1250: '人口到 1250',
    goal_secondLibrary: '蓋第二間圖書館', goal_people1500: '人口到 1500',
    houseGrew: '有一間住宅變漂亮了。', houseFell: '沒東西吃，有一間住宅變差了。', seasonStarts: '{season}到了。',
    house: '住宅', level: '等級', home_best: '已經最好', home_ready: '快升級了', home_people: '等更多人住',
    home_food: '缺糧', home_market: '等市場蓋好',
    load: '讀取', appreciation: '欣賞城市', restore: '返回管理',
    collapse: '收合面板', expand: '展開面板', close: '關閉面板',
    road: '鋪設道路', housing: '建造住宅', farm: '建造農場',
    'vegetable-farm': '建造蔬菜農場', school: '建造學校', bathhouse: '建造浴場',
    library: '建造圖書館', well: '挖水井',
    label_school: '學校', label_bathhouse: '浴場', label_library: '圖書館',
    label_well: '水井', 'label_vegetable-farm': '蔬菜農場',
    orderConfirm: '確定', orderAnother: '換一塊', orderCancel: '取消', cost: '花費 {cost} 第納里',
    orderPlaced: '已付 {cost} 第納里，工人出發了。', orderNoMoney: '第納里不夠，至少要 {cost}。',
    orderNoSpot_road: '沒有可以再延伸的路了。', orderNoSpot_housing: '沒有接得到路的空地，先鋪一段路吧。',
    orderNoSpot_farm: '城外沒有接得到路的大塊空地，先把路往城外鋪。',
    'orderNoSpot_vegetable-farm': '城外沒有接得到路的大塊空地，先把路往城外鋪。',
    orderNoSpot_school: '城內沒有接得到路的大塊空地，先鋪一段路開地。',
    orderNoSpot_bathhouse: '城內沒有接得到路的大塊空地，先鋪一段路開地。',
    orderNoSpot_library: '城內沒有接得到路的大塊空地，先鋪一段路開地。',
    orderNoSpot_well: '城內沒有接得到路的空地，先鋪一段路吧。',
    built_road: '新的路鋪好了。', built_housing: '新住宅蓋好了，等人搬進來。', built_farm: '新農場開始耕作了。',
    'built_vegetable-farm': '蔬菜農場開始耕作了。', built_school: '學校蓋好了，招募員去找老師了。',
    built_bathhouse: '浴場蓋好了，招募員去找人手了。', built_library: '圖書館蓋好了，招募員去找人手了。',
    built_well: '水井挖好了。',
    restart: '重新開始', restartConfirm: '再按一次：放棄這座城', restarted: '新的小城開始了。',
    resumed: '接著上次的城繼續。',
    saved: '城市已儲存。', saveFailed: '儲存失敗，請檢查瀏覽器儲存空間。',
    loaded: '城市已載入。', loadFailed: '找不到存檔或讀取失敗。',
    noSave: '目前沒有可載入的存檔。', initialMessage: '羅馬小城欣欣向榮。',
    roadToRome: '通往羅馬', residents: '居民', needsRoad: '需要道路', construction: '施工',
    foundation: '地基', wallsStage: '牆體', roofStage: '屋頂', market: '市場',
    staffing: '人力', idle: '缺人', food: '存糧', goods: '貨量', monthlyFood: '每月產糧',
    granary: '糧倉', warehouse: '倉庫', workshop: '陶器工坊', dock: '碼頭', 'wheat-farm': '麥田', vineyard: '葡萄園',
    efficiency: '效率', recruiter: '招募員',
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
    advice_foodOut: 'The granary is empty and homes are getting worse. Build a farm now.',
    advice_foodLow: 'Food will last about {months} more months. Time to build a farm.',
    advice_foodShrinking: 'We eat more than we grow. Food lasts {months} months, so plan a farm soon.',
    advice_treasuryLow: 'Only {denarii} denarii left. Hold off on spending.',
    advice_losingMoney: 'We lost {amount} denarii last month. More people in better homes pay more tax.',
    advice_unemployed: '{percent}% of people have no work. A school, bathhouse, library or farm gives them jobs.',
    advice_unemployedRoad: '{percent}% of people have no work, but there is nowhere to build. Pave a road to open ground first.',
    advice_needRoad: 'There is no road to build beside yet. Pave one to open ground first.',
    advice_housingFull: 'Only {vacant} places left in our homes. Build housing so people can move in.',
    advice_marketSoon: 'The market is {progress}% built. When it opens, {waiting} homes can improve.',
    advice_allWell: 'Everyone eats, with {surplus} food to spare each month. Keep building toward the goal.',
    adviceOrder: '{order} ({cost} denarii)',
    goal: 'Goal: {goal} ({now}/{target})', goalReached: 'Goal reached: {goal}!',
    goal_firstHouse: 'build a new home', goal_people250: 'reach 250 people', goal_firstFarm: 'build a farm',
    goal_theaterStaff: 'staff the theater', goal_firstWinter: 'end year one without debt', goal_people500: 'reach 500 people',
    goal_firstSchool: 'build a school', goal_firstBathhouse: 'build a bathhouse', goal_people750: 'reach 750 people',
    goal_firstLibrary: 'build a library', goal_firstWell: 'dig a well', goal_vegetableFarm: 'build a vegetable farm',
    goal_people1000: 'reach 1000 people', goal_secondSchool: 'build a second school', goal_people1250: 'reach 1250 people',
    goal_secondLibrary: 'build a second library', goal_people1500: 'reach 1500 people',
    houseGrew: 'A home has improved.', houseFell: 'With no food, a home got worse.', seasonStarts: '{season} has come.',
    house: 'Home', level: 'level', home_best: 'as good as it gets', home_ready: 'about to improve', home_people: 'needs more people',
    home_food: 'needs food', home_market: 'waiting for the market',
    load: 'Load', appreciation: 'Appreciate city', restore: 'Return to management',
    collapse: 'Collapse panel', expand: 'Expand panel', close: 'Close panel',
    road: 'Build road', housing: 'Build housing', farm: 'Build farm',
    'vegetable-farm': 'Build vegetable farm', school: 'Build school', bathhouse: 'Build bathhouse',
    library: 'Build library', well: 'Dig well',
    label_school: 'School', label_bathhouse: 'Bathhouse', label_library: 'Library',
    label_well: 'Well', 'label_vegetable-farm': 'Vegetable farm',
    orderConfirm: 'Build here', orderAnother: 'Another spot', orderCancel: 'Cancel', cost: 'costs {cost} denarii',
    orderPlaced: 'Paid {cost} denarii. The builders are on their way.', orderNoMoney: 'Not enough denarii: you need at least {cost}.',
    orderNoSpot_road: 'There is nowhere left to extend a road.', orderNoSpot_housing: 'No free plot touches a road. Build a road first.',
    orderNoSpot_farm: 'No large field outside the walls touches a road. Extend a road out there first.',
    'orderNoSpot_vegetable-farm': 'No large field outside the walls touches a road. Extend a road out there first.',
    orderNoSpot_school: 'No large plot inside the walls touches a road. Pave a road to open ground first.',
    orderNoSpot_bathhouse: 'No large plot inside the walls touches a road. Pave a road to open ground first.',
    orderNoSpot_library: 'No large plot inside the walls touches a road. Pave a road to open ground first.',
    orderNoSpot_well: 'No free plot inside the walls touches a road. Build a road first.',
    built_road: 'The new road is open.', built_housing: 'The new house is ready for its first residents.', built_farm: 'The new farm is being worked.',
    'built_vegetable-farm': 'The vegetable farm is being worked.', built_school: 'The school is open; its recruiter is looking for teachers.',
    built_bathhouse: 'The bathhouse is open; its recruiter is looking for staff.', built_library: 'The library is open; its recruiter is looking for staff.',
    built_well: 'The well is dug.',
    restart: 'Start over', restartConfirm: 'Press again to give up this city', restarted: 'A new little Rome begins.',
    resumed: 'Welcome back to your city.',
    saved: 'City saved.', saveFailed: 'Save failed. Check browser storage availability.',
    loaded: 'City loaded.', loadFailed: 'Could not find or load the save.',
    noSave: 'There is no saved city to load.', initialMessage: 'Little Rome is flourishing.',
    roadToRome: 'Road to Rome', residents: 'Residents', needsRoad: 'Needs road', construction: 'Building',
    foundation: 'Foundation', wallsStage: 'Walls', roofStage: 'Roof', market: 'Market',
    staffing: 'Staff', idle: 'Short of staff', food: 'Food', goods: 'Goods', monthlyFood: 'Food per month',
    granary: 'Granary', warehouse: 'Warehouse', workshop: 'Pottery', dock: 'Dock', 'wheat-farm': 'Wheat farm', vineyard: 'Vineyard',
    efficiency: 'Efficiency', recruiter: 'Recruiter',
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
    advice_foodOut: '穀物庫が空で、家が悪くなっています。すぐ農場を建てましょう。',
    advice_foodLow: '食料はあと約{months}か月分です。農場を建てましょう。',
    advice_foodShrinking: '食べる量が収穫より多く、残りは{months}か月分です。早めに農場を。',
    advice_treasuryLow: '国庫は残り{denarii}デナリです。出費は控えましょう。',
    advice_losingMoney: '先月は{amount}デナリの赤字でした。人が増え家が良くなれば税収も増えます。',
    advice_unemployed: '{percent}%の人に仕事がありません。学校・浴場・図書館・農場で仕事を作りましょう。',
    advice_unemployedRoad: '{percent}%の人に仕事がありませんが、建てる場所がありません。まず道路を延ばしましょう。',
    advice_needRoad: '建てる場所に道路がありません。まず道路を延ばしましょう。',
    advice_housingFull: '空きは残り{vacant}人分です。住宅を建てれば人が来ます。',
    advice_marketSoon: '市場は{progress}%完成。開けば{waiting}軒が良くなります。',
    advice_allWell: '食料は毎月{surplus}余っています。目標に向けて建てていきましょう。',
    adviceOrder: '{order}（{cost}デナリ）',
    goal: '目標：{goal}（{now}/{target}）', goalReached: '目標達成：{goal}！',
    goal_firstHouse: '新しい住宅を建てる', goal_people250: '人口250人', goal_firstFarm: '農場を建てる',
    goal_theaterStaff: '劇場の人手をそろえる', goal_firstWinter: '借金なしで1年を終える', goal_people500: '人口500人',
    goal_firstSchool: '学校を建てる', goal_firstBathhouse: '浴場を建てる', goal_people750: '人口750人',
    goal_firstLibrary: '図書館を建てる', goal_firstWell: '井戸を掘る', goal_vegetableFarm: '野菜農場を建てる',
    goal_people1000: '人口1000人', goal_secondSchool: '2つ目の学校を建てる', goal_people1250: '人口1250人',
    goal_secondLibrary: '2つ目の図書館を建てる', goal_people1500: '人口1500人',
    houseGrew: '家が1軒、立派になりました。', houseFell: '食料がなく、家が1軒悪くなりました。', seasonStarts: '{season}になりました。',
    house: '住宅', level: 'レベル', home_best: 'これ以上なし', home_ready: 'もうすぐ良くなる', home_people: '住民を待っている',
    home_food: '食料不足', home_market: '市場の完成待ち',
    load: 'ロード', appreciation: '都市を鑑賞', restore: '管理に戻る',
    collapse: 'パネルを閉じる', expand: 'パネルを開く', close: 'パネルを閉じる',
    road: '道路を建設', housing: '住宅を建設', farm: '農場を建設',
    'vegetable-farm': '野菜農場を建設', school: '学校を建設', bathhouse: '浴場を建設',
    library: '図書館を建設', well: '井戸を掘る',
    label_school: '学校', label_bathhouse: '浴場', label_library: '図書館',
    label_well: '井戸', 'label_vegetable-farm': '野菜農場',
    orderConfirm: 'ここに建てる', orderAnother: '別の場所', orderCancel: 'やめる', cost: '費用 {cost} デナリウス',
    orderPlaced: '{cost} デナリウスを支払いました。職人が向かいます。', orderNoMoney: 'デナリウスが足りません。最低 {cost} 必要です。',
    orderNoSpot_road: 'これ以上道路を延ばせる場所がありません。', orderNoSpot_housing: '道路に面した空き地がありません。先に道路を延ばしましょう。',
    orderNoSpot_farm: '城外に道路に面した広い土地がありません。先に道路を城外へ延ばしましょう。',
    'orderNoSpot_vegetable-farm': '城外に道路に面した広い土地がありません。先に道路を城外へ延ばしましょう。',
    orderNoSpot_school: '城内に道路に面した広い土地がありません。まず道路を延ばしましょう。',
    orderNoSpot_bathhouse: '城内に道路に面した広い土地がありません。まず道路を延ばしましょう。',
    orderNoSpot_library: '城内に道路に面した広い土地がありません。まず道路を延ばしましょう。',
    orderNoSpot_well: '城内に道路に面した空き地がありません。まず道路を延ばしましょう。',
    built_road: '新しい道路ができました。', built_housing: '新しい住宅が完成しました。入居を待っています。', built_farm: '新しい農場で耕作が始まりました。',
    'built_vegetable-farm': '野菜農場で耕作が始まりました。', built_school: '学校が完成しました。採用係が先生を探しています。',
    built_bathhouse: '浴場が完成しました。採用係が人手を探しています。', built_library: '図書館が完成しました。採用係が人手を探しています。',
    built_well: '井戸が掘れました。',
    restart: '最初から', restartConfirm: 'もう一度押すとこの都市を手放します', restarted: '新しい小さなローマの始まりです。',
    resumed: '前回の都市の続きです。',
    saved: '都市を保存しました。', saveFailed: '保存に失敗しました。ブラウザーの保存領域を確認してください。',
    loaded: '都市を読み込みました。', loadFailed: 'セーブデータが見つからないか、読み込めませんでした。',
    noSave: '読み込めるセーブデータがありません。', initialMessage: '小さなローマは繁栄しています。',
    roadToRome: 'ローマへの道', residents: '住民', needsRoad: '道路が必要', construction: '建設中',
    foundation: '基礎', wallsStage: '壁', roofStage: '屋根', market: '市場',
    staffing: '人員', idle: '人手不足', food: '食料', goods: '在庫', monthlyFood: '月の収穫',
    granary: '穀物庫', warehouse: '倉庫', workshop: '陶器工房', dock: '埠頭', 'wheat-farm': '麦畑', vineyard: 'ぶどう園',
    efficiency: '効率', recruiter: '採用係',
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

const festivalDecorations = {
  ludi_romani: { color: 0xc84a3a, bannerColor: 0xffd84a, particleColor: 0xff6a3a },
  saturnalia: { color: 0x8a4a8a, bannerColor: 0xffd84a, particleColor: 0xaa6a8a },
  floralia: { color: 0xc86a8a, bannerColor: 0xffd8a8, particleColor: 0xe88aa8 },
  vestalia: { color: 0xf8d84a, bannerColor: 0xfff8a8, particleColor: 0xf8c84a },
  ceres: { color: 0x8ab85a, bannerColor: 0xd8f88a, particleColor: 0x8ac85a }
};

let seasonTransitionFrom = 'spring';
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
  if (appreciating) sceneView?.select(null);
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

const fill = (key, params) => t(key).replace(/\{(\w+)\}/g, (_, name) => params[name]);
let messageAt = 0;
function showMessage(key, params = {}) {
  messageAt = performance.now();
  messageBar.textContent = fill(key, params);
}

// Small news must not push out something the player just did.
function showNews(key, params) {
  if (performance.now() - messageAt > 6000) showMessage(key, params);
}

// The goal strip and the advisor (#8, src/guidance.js).
const goalBar = document.getElementById('goal-bar');
const advisorOrder = document.getElementById('advisor-order');
function renderGuidance() {
  const goal = currentGoal(city);
  goalBar.hidden = !goal;
  if (goal) {
    const [now, target] = goal.progress(city);
    goalBar.textContent = fill('goal', { goal: t(`goal_${goal.id}`), now, target });
  }
  const { key, params, order: kind, turn } = adviceFor(city);
  document.getElementById('advisor-message').textContent = fill(`advice_${key}`, params);
  advisorOrder.hidden = !kind;
  advisorOrder.dataset.kind = kind ?? '';
  // A road suggestion names the exact run that opens ground (#1).
  advisorOrder.dataset.turn = turn ?? 0;
  if (kind) advisorOrder.textContent = fill('adviceOrder', { order: t(kind), cost: ORDER_COSTS[kind] });
}

function checkGoals() {
  const reached = advanceGoals(city);
  if (reached.length) showMessage('goalReached', { goal: t(`goal_${reached.at(-1)}`) });
}

function renderStats() {
  renderGuidance();
  document.getElementById('budget-value').textContent = city.denarii.toLocaleString(activeLocale);
  document.getElementById('population-value').textContent = city.population.toLocaleString(activeLocale);
  document.getElementById('date-value').textContent = formatDate();
  const seasonName = t(currentSeason);
  const festival = document.createElement('span');
  festival.className = 'festival';
  if (festivalActive) festival.textContent = ` · ${t(festivalActive.nameKey)}`;
  document.getElementById('season-value').replaceChildren(seasonName, festival);
}

function setPanelTab(tab) {
  const showingOrders = tab === 'orders';
  ordersSection.hidden = !showingOrders;
  advisorsSection.hidden = showingOrders;
  ordersTab.setAttribute('aria-selected', String(showingOrders));
  advisorsTab.setAttribute('aria-selected', String(!showingOrders));
}

function setAppreciationMode(enabled) {
  if (enabled) endOrder();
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
  disarmRestart();
  renderOrderBar();
  document.getElementById('budget-label').textContent = t('denarii');
  document.getElementById('population-label').textContent = t('population');
  document.getElementById('date-label').textContent = t('date');
  document.getElementById('season-label').textContent = t('season');
  document.getElementById('panel-title').textContent = t('panel');
  document.getElementById('orders-tab').textContent = t('orders');
  document.getElementById('advisors-tab').textContent = t('advisors');
  document.getElementById('orders-heading').textContent = t('ordersHeading');
  document.getElementById('advisors-heading').textContent = t('advisorHeading');
  document.getElementById('data-heading').textContent = t('data');
  for (const kind of ORDER_KINDS) {
    document.getElementById(`order-${kind}`).textContent = t(kind);
  }
  panelToggle.textContent = '☰';
  panelToggle.setAttribute('aria-label', app.classList.contains('panel-collapsed') ? t('expand') : t('collapse'));
  panelClose.setAttribute('aria-label', t('close'));
  appreciationButton.textContent = t('appreciation');
  appreciationExit.textContent = t('restore');
  updateAmbientSoundButton();
  renderStats();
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

// Orders (#5): the city suggests a spot, the player accepts it, asks for
// another or walks away. The scene draws the preview and the work.
const orderBar = document.getElementById('order-bar');
const orderText = document.getElementById('order-text');
const orderConfirm = document.getElementById('order-confirm');
const orderAnother = document.getElementById('order-another');
const orderCancel = document.getElementById('order-cancel');
let order = null; // { kind, turn, plan, choices }
let sceneView = null; // { showPreview, startProject, select, restart }, set by create()

function renderOrderBar() {
  orderBar.hidden = !order;
  if (!order) return;
  orderText.textContent = `${t(order.kind)} · ${fill('cost', { cost: order.plan.cost })}`;
  orderConfirm.textContent = t('orderConfirm');
  orderAnother.textContent = t('orderAnother');
  orderAnother.disabled = order.choices < 2;
  orderCancel.textContent = t('orderCancel');
}

function endOrder() {
  order = null;
  sceneView?.showPreview(null);
  renderOrderBar();
}

function refuseOrder(kind, { reason, cost }) {
  endOrder();
  if (reason === 'noMoney') showMessage('orderNoMoney', { cost });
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
}

function startOrder(kind, turn = 0) {
  // On a phone the panel covers the map, so step aside for the preview.
  if (window.innerWidth <= 700 && !app.classList.contains('panel-collapsed')) panelToggle.click();
  suggestSpot(kind, turn);
}
for (const kind of ORDER_KINDS) {
  document.getElementById(`order-${kind}`).addEventListener('click', () => startOrder(kind));
}
advisorOrder.addEventListener('click', () =>
  startOrder(advisorOrder.dataset.kind, Number(advisorOrder.dataset.turn ?? 0)));
// The goal leads to the order that gets you there, else to the advisor.
goalBar.addEventListener('click', () => {
  const goal = currentGoal(city);
  if (goal?.order) {
    startOrder(goal.order);
    return;
  }
  setPanelTab('advisors');
  if (app.classList.contains('panel-collapsed')) panelToggle.click();
});
orderAnother.addEventListener('click', () => { if (order) suggestSpot(order.kind, order.turn + 1); });
orderCancel.addEventListener('click', endOrder);
orderConfirm.addEventListener('click', () => {
  if (!order) return;
  const { kind, plan } = order;
  const placed = placeOrder(city, plan);
  if (!placed.project) {
    refuseOrder(kind, placed);
    return;
  }
  endOrder();
  renderStats();
  sceneView.startProject(placed.project);
  showMessage('orderPlaced', { cost: placed.project.cost });
  autosave();
});
appreciationButton.addEventListener('click', () => setAppreciationMode(true));
appreciationExit.addEventListener('click', () => setAppreciationMode(false));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && app.classList.contains('appreciation')) {
    setAppreciationMode(false);
    panelToggle.focus();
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

// Saves (#6): the whole city goes through src/save.js. Slot 0 is the
// player's own save. Slot 1 is kept up to date by the game, and opening
// the page carries on from whichever of the two is newer.
const MANUAL_SLOT = 0;
const AUTO_SLOT = 1;
const saveStore = createSaveStore({ appVersion: APP_VERSION });
// Off when an existing save could not be read: never write over a city
// the player might still get back.
let autosaveOn = true;

async function saveCity(slot) {
  await saveStore.save(slot, serializeCity(city), {
    locale: activeLocale,
    summary: { population: city.population, budget: city.denarii }
  });
  if (saveStore.backend === 'memory') throw new Error('Browser storage is unavailable');
}

function autosave() {
  if (autosaveOn) saveCity(AUTO_SLOT).catch((error) => console.warn('Could not autosave:', error));
}

function takeOver(record) {
  if (record.saveSchemaVersion > SAVE_SCHEMA_VERSION) throw new Error('The save is from a newer version');
  Object.assign(city, restoreCity(record.state));
}

// Redraw everything from the city state.
function showCity() {
  endOrder();
  speedInput.value = String(city.speedScale);
  updateSeasonState();
  sceneView?.restart();
  updateLanguage();
}

saveButton.addEventListener('click', async () => {
  saveButton.disabled = true;
  try {
    await saveCity(MANUAL_SLOT);
    showMessage('saved');
  } catch (error) {
    console.error('Could not save city:', error);
    showMessage('saveFailed');
  } finally {
    saveButton.disabled = false;
  }
});

loadButton.addEventListener('click', async () => {
  loadButton.disabled = true;
  try {
    const record = await saveStore.load(MANUAL_SLOT) ?? await saveStore.load(AUTO_SLOT);
    if (!record) {
      showMessage('noSave');
      return;
    }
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
restartButton.addEventListener('click', () => {
  if (!restartTimer) {
    restartButton.textContent = t('restartConfirm');
    restartTimer = setTimeout(disarmRestart, 5000);
    return;
  }
  Object.assign(city, createGameState());
  autosaveOn = true;
  showCity();
  autosave();
  showMessage('restarted');
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') autosave();
});

// Carry on with the last city. A browser that never answers must not
// keep the game from opening.
async function resumeCity() {
  let timer;
  try {
    const records = await Promise.race([
      saveStore.list(),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Storage did not answer')), 3000); })
    ]);
    const newest = records.filter(({ slot }) => slot === MANUAL_SLOT || slot === AUTO_SLOT)
      .sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (!newest) return 'initialMessage';
    takeOver(newest);
    return 'resumed';
  } catch (error) {
    console.warn('Could not resume the last city:', error);
    autosaveOn = false;
    return 'loadFailed';
  } finally {
    clearTimeout(timer);
  }
}
const openingMessage = await resumeCity();
speedInput.value = String(city.speedScale);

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
  render: { pixelArt: true, antialias: false, roundPixels: true },
  scene: {
    preload() {
      if (this.textures.exists(PIXEL_TILES[0].key)) return; // restarted after loading a save
      for (const key of CITY_ART_KEYS) {
        this.load.image(key, `assets/buildings/${key}.png`);
      }
      for (const look of Object.keys(PEOPLE)) {
        const { width, height } = frameOf(look);
        this.load.spritesheet(`people-${look}`, `assets/people/${look}.png`, { frameWidth: width, frameHeight: height });
      }
      for (const tile of PIXEL_TILES) {
        this.load.image(tile.key, `assets/pixel/${tile.key}.png`);
      }
    },
    create() {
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
          select(thingAt(pointer.x, pointer.y));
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
      // bridge deck are 48x24 palette tiles stamped once onto a
      // single canvas texture. Diamonds tessellate edge to edge, so
      // banks and road/bridge joints have no gaps. Light from the
      // left, shadows to the right, per #15.
      const g = this.add.graphics();
      const bridgeCells = city.roads.filter(({ x, y }) => riverKind(x + 4, y) !== 'grass')
        .map(({ x, y }) => [x, y]);
      const roadTile = (x, y, has) => `road-${(has(x + 1, y) ? ROAD_EAST : 0) | (has(x - 1, y) ? ROAD_WEST : 0)
        | (has(x, y + 1) ? ROAD_SOUTH : 0) | (has(x, y - 1) ? ROAD_NORTH : 0)}`;
      if (this.textures.exists('pixel-ground')) this.textures.remove('pixel-ground');
      const groundTexture = this.textures.createCanvas('pixel-ground', worldWidth, worldHeight);
      const groundCtx = groundTexture.getContext();
      groundCtx.imageSmoothingEnabled = false;
      const tileSource = (key) => (this.textures.exists(key)
        ? this.textures.get(key).getSourceImage() : null);
      // Stamp the tiles that touch one rectangle of the map: all of it at
      // the start, a small patch when something gets built.
      const stampGround = ({ left, top, right, bottom }) => {
        groundCtx.fillStyle = PALETTE.G2;
        groundCtx.fillRect(left, top, right - left, bottom - top);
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
            } else {
              const tile = groundTile(x, y);
              const variants = kind === 'grass' ? 8 : kind === 'water' ? 3 : 2;
              key = tile.includes('corner') ? tile
                : `${tile}-${terrainNoise(x, y, 7) % variants}`;
            }
            const source = tileSource(key);
            if (source) {
              groundCtx.drawImage(source, Math.round(p.x - tw / 2), Math.round(p.y - th / 2));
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

      // Everything standing on the map uses one placement rule (#15):
      // the sprite's anchor pixel lands on the bottom corner of its
      // front tile, at native size, sorted by the middle of its
      // footprint. If an image fails to load, a flat palette tile
      // marks the spot instead of leaving a hole.
      const placeArt = (art, x, y) => {
        const front = cityIso(x, y);
        const centre = footprintCentre(art, x, y);
        // Someone inside a gateway is hidden by it, so gates sort a little
        // further forward, at their outer face.
        const depth = cityIso(centre.x, centre.y).y + (art.startsWith('wall-gate') ? 9 : 0);
        if (!this.textures.exists(art)) {
          const patch = this.add.graphics().setDepth(depth);
          for (const [tileX, tileY] of footprint(art, x, y)) {
            const p = cityIso(tileX, tileY);
            polygon(patch, diamond(p.x, p.y - th / 2), paletteColor('P2'), 1, paletteColor('P0'));
          }
          return patch;
        }
        const [anchorX, anchorY] = CITY_ART[art].anchor;
        return this.add.image(front.x - anchorX, front.y + th / 2 - anchorY, art)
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
        ...city.residences.map((home) => ({ art: houseArt(home), x: home.x, y: home.y })),
        ...city.buildings.map((building) => ({ art: artFor(building), x: building.x, y: building.y })),
        ...city.walls.map(({ kind, x, y }) => ({ art: kind, x, y }))
      ];
      // Trees give way to whatever gets built on their tile.
      const standingTrees = () => {
        const cleared = new Set([
          ...city.roads.map(({ x, y }) => `${x},${y}`),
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
      // colours. Water is left alone except under the ship.
      const paintGround = (area) => {
        const left = Math.max(0, Math.floor(area.left));
        const top = Math.max(0, Math.floor(area.top));
        const right = Math.min(worldWidth, Math.ceil(area.right));
        const bottom = Math.min(worldHeight, Math.ceil(area.bottom));
        const width = right - left;
        const height = bottom - top;
        if (width <= 0 || height <= 0) return;
        groundCtx.save();
        groundCtx.beginPath();
        groundCtx.rect(left, top, width, height);
        groundCtx.clip();
        stampGround({ left, top, right, bottom });
        groundCtx.restore();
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
        for (const { art, x, y } of standingTrees()) {
          const p = cityIso(x, y);
          const round = { cx: p.x, cy: p.y, r: art === 'tree' ? 11 : 6 };
          shade(p.x - tw, p.y - th, tw * 2, th * 2, (px, py) => inRoundShadow(px, py, round));
        }
        const shipFront = cityIso(SHIP.x, SHIP.y);
        shade(shipFront.x - tw, shipFront.y - th, tw * 2, th * 2, (px, py) =>
          inRoundShadow(px, py, { cx: shipFront.x - 2, cy: shipFront.y + 6, r: 24 }));
        // One read and one write: reading a canvas back is the slow part.
        const ground = groundCtx.getImageData(left, top, width, height);
        shadePixels(ground, (px, py) => shaded[py * width + px] === 1);
        recolourPixels(ground, SEASON_GROUND[currentSeason]);
        groundCtx.putImageData(ground, left, top);
        groundTexture.refresh();
      };
      paintGround({ left: 0, top: 0, right: worldWidth, bottom: worldHeight });
      this.add.image(0, 0, 'pixel-ground').setOrigin(0, 0).setDepth(-1);
      // Repaint around some tiles, with room for the longest shadow.
      const repaintAround = (tiles) => {
        const spots = tiles.map(([x, y]) => cityIso(x, y));
        paintGround({
          left: Math.min(...spots.map(({ x }) => x)) - tw * 2,
          right: Math.max(...spots.map(({ x }) => x)) + tw * 3,
          top: Math.min(...spots.map(({ y }) => y)) - th * 2,
          bottom: Math.max(...spots.map(({ y }) => y)) + th * 3
        });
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
        if (paintedSeason === currentSeason) return;
        paintedSeason = currentSeason;
        paintGround({ left: 0, top: 0, right: worldWidth, bottom: worldHeight });
        treeSprites.forEach((sprite, { art }) => sprite.setTexture(treeArt(art)));
        grassShadow();
        showMessage('seasonStarts', { season: t(currentSeason) });
      };
      const treeSprites = new Map();
      for (const tree of standingTrees()) {
        const { art, x, y } = tree;
        const p = cityIso(x, y);
        if (!this.textures.exists(art)) continue;
        const source = this.textures.get(art).getSourceImage();
        treeSprites.set(tree, this.add.image(Math.round(p.x - source.width / 2), p.y - source.height + 2, treeArt(art))
          .setOrigin(0, 0).setDepth(p.y));
      }
      const clearTrees = () => {
        const left = new Set(standingTrees());
        treeSprites.forEach((sprite, tree) => {
          if (left.has(tree)) return;
          sprite.destroy();
          treeSprites.delete(tree);
        });
      };
      placeArt('ship', SHIP.x, SHIP.y);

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
        houseSprites.set(home, placeArt(houseArt(home), home.x, home.y));
      };
      // A little arrow over a house that just got better or worse.
      const markChange = (home, change) => {
        const { x, y } = labelPoint(houseArt(home), home.x, home.y);
        const mark = this.add.graphics().setDepth(LABEL_DEPTH - 1).setPosition(Math.round(x), Math.round(y));
        mark.fillStyle(paletteColor(change > 0 ? 'Y1' : 'R'));
        for (let row = 0; row < 5; row += 1) {
          mark.fillRect(-row - 1, change > 0 ? row - 9 : -row, row * 2 + 3, 1);
        }
        mark.fillRect(-1, change > 0 ? -4 : -9, 3, 5);
        this.time.delayedCall(2500, () => mark.destroy());
      };
      city.residences.forEach(showHouse);
      for (const { kind, x, y } of city.walls) placeArt(kind, x, y);
      let warehouseLevel = warehouseFillLevel(city.warehouseStock);
      const artOf = (building) => artFor(building, { warehouseLevel });
      const buildingSprites = new Map();
      // Swap in the picture that matches the building's state now, e.g.
      // the warehouse filling up or the market being finished. The
      // pictures of one building differ in height, so place it again.
      const showBuilding = (building) => {
        const art = artOf(building);
        const shown = buildingSprites.get(building);
        if (shown?.art === art) return;
        shown?.sprite.destroy();
        buildingSprites.set(building, { art, sprite: placeArt(art, building.x, building.y) });
      };
      city.buildings.forEach(showBuilding);

      // Live warehouse stock (src/warehouse-stock.js): pottery workshop
      // produces in, market consumes out, export caravan drains a
      // near-full warehouse. The picture follows fill thirds.
      const advanceWarehouse = (gameDeltaSeconds) => {
        const advanced = advanceWarehouseStock(city.warehouseStock, gameDeltaSeconds / SECONDS_PER_DAY);
        city.warehouseStock = advanced.stock;
        warehouseLevel = advanced.fillLevel;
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

      // The legion guards the gate on the road to Rome.
      for (const [x, y] of GUARDS) {
        makePerson(x, y, 'soldier', { ground: 'grass', standing: true });
      }

      landmarkLabels = [
        { key: 'walls', text: this.add.text(cityIso(7, -4).x, cityIso(7, -4).y - 46, t('walls'), { fontFamily: LABEL_FONT, fontSize: '14px', color: PALETTE.K, backgroundColor: PALETTE.P3, padding: { x: 4, y: 2 } }).setOrigin(0.5) },
        { key: 'legion', text: this.add.text(cityIso(16, 4).x, cityIso(16, 4).y - 24, t('legion'), { fontFamily: LABEL_FONT, fontSize: '14px', color: PALETTE.K, backgroundColor: PALETTE.P3, padding: { x: 4, y: 2 } }).setOrigin(0.5) }
      ];

      // Houses and facilities are the state objects themselves, so
      // residents/workers the simulation updates are the city's own
      // numbers. Render attachments (labels, artwork, routes) live in
      // these Maps, never on the state objects: the state stays plain
      // data so saving it (#6) cannot drag Phaser objects along.
      const houses = city.residences;
      const facilityRoutes = {
        temple: [[5,2],[5,3],[5,4],[5,5],[5,6],[4,6],[3,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[8,6],[9,6],[9,5],[9,4],[8,4],[9,4],[9,5],[9,6],[8,6],[7,6],[6,6],[5,6],[5,5],[5,4],[5,3],[5,2]],
        theater: [[-2,6],[-1,6],[0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[8,6],[9,6],[9,7],[9,8],[9,7],[9,6],[8,6],[7,6],[6,6],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[-1,6]]
      };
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
        if (facilityRoutes[facility.kind]) return facilityRoutes[facility.kind];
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
            fontFamily: LABEL_FONT, fontSize: '14px',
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
          fontFamily: LABEL_FONT, fontSize: '14px',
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
        fontFamily: LABEL_FONT, fontSize: '14px',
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
        fontFamily: LABEL_FONT, fontSize: '14px',
        color: PALETTE.K,
        backgroundColor: PALETTE.P3,
        padding: { x: 4, y: 2 }
      }).setOrigin(0.5);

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
          view.needsStaff.setVisible(facility.workersAssigned < facility.workersRequired);
          view.label.setText(describe(facility));
        });
        recruiters.forEach((recruiter) => recruiter.marker.setText(t('recruiter')));
        roadLabel.setText(t('roadToRome'));
        if (site.complete) siteLabel.setText(t('market'));
        else updateSiteLabel();
        refreshSelection();
      };
      // Tap a building to read about it: one label at a time, on top (#7).
      function describe(thing) {
        if (thing.residents !== undefined) {
          const needs = homeNeeds(city, thing, reachableRoadKeys) ?? 'ready';
          return `${t('house')} · ${t('level')} ${thing.level + 1}\n${t('residents')} ${thing.residents}/${thing.capacity} · ${
            needs === 'road' ? t('needsRoad') : t(`home_${needs}`)}`;
        }
        const name = t(`label_${thing.kind}`) ?? t(thing.kind);
        if (thing.public) {
          const short = thing.workersAssigned < thing.workersRequired ? ` · ${t('idle')}` : '';
          return `${name} · ${t('staffing')} ${thing.workersAssigned}/${thing.workersRequired}${short}`;
        }
        if (thing === site && !site.complete) return `${t('construction')} · ${t('market')} · ${Math.floor(site.progress)}%`;
        const detail = {
          granary: () => `${t('food')} ${Math.round(city.foodStock)}`,
          warehouse: () => `${t('goods')} ${Math.round(city.warehouseStock)}/${WAREHOUSE_CAPACITY}`,
          'wheat-farm': () => `${t('monthlyFood')} ${MONTHLY_FOOD_PER_FARM}`,
          'vegetable-farm': () => `${t('monthlyFood')} ${MONTHLY_FOOD_PER_VEGETABLE_FARM}`
        }[thing.kind];
        return detail ? `${name} · ${detail()}` : name;
      }
      let selected = null;
      const selectionLabel = this.add.text(0, 0, '', {
        fontFamily: LABEL_FONT, fontSize: '14px', color: PALETTE.K, backgroundColor: PALETTE.P3, padding: { x: 6, y: 4 }, align: 'center'
      }).setOrigin(0.5, 1).setDepth(LABEL_DEPTH + 1).setVisible(false);
      function refreshSelection() {
        if (selected) selectionLabel.setText(describe(selected));
      }
      function select(thing) {
        selected = thing;
        selectionLabel.setVisible(Boolean(thing));
        if (!thing) return;
        const art = thing.residents !== undefined ? houseArt(thing) : artOf(thing);
        const at = labelPoint(art, thing.x, thing.y);
        refreshSelection();
        // Keep the whole label on screen when the building is at the edge.
        selectionLabel.setScale(1 / camera.zoom);
        const half = selectionLabel.displayWidth / 2 + 4;
        const middle = camera.scrollX + camera.width / 2;
        const reach = Math.max(0, camera.width / camera.zoom / 2 - half);
        selectionLabel.setPosition(
          Math.round(Phaser.Math.Clamp(at.x, middle - reach, middle + reach)), Math.round(at.y) + 6);
      }
      const { textures } = this;
      // The front-most picture with a solid pixel under the finger.
      function thingAt(screenX, screenY) {
        const { x, y } = camera.getWorldPoint(screenX, screenY);
        const pictures = [
          ...houseSprites,
          ...[...buildingSprites].map(([building, { sprite }]) => [building, sprite])
        ].filter(([, sprite]) => sprite.texture && textures.getPixelAlpha(
          Math.floor(x - sprite.x), Math.floor(y - sprite.y), sprite.texture.key) > 0);
        pictures.sort((a, b) => b[1].depth - a[1].depth);
        return pictures[0]?.[0] ?? null;
      }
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
            route: path, index: 1, arrived: false,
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
          .filter((house) => accessRoadFor(house))
          .reduce((sum, house) => sum + Math.max(0, house.capacity - house.residents - pendingFor(house)), 0);
        const facilityJobs = facilities.reduce((sum, facility) => sum + facility.workersRequired, 0);
        if (immigrationOutlook(city, { vacantHousing, facilityJobs }).migration <= 0) return;
        // Among equally empty homes the newest goes first, so a house the
        // player just ordered soon has someone living in it.
        const home = chooseImmigrantHome([...houses].reverse(), pendingFor, (house) => !!accessRoadFor(house));
        const access = home && accessRoadFor(home);
        const path = access && findRoadPath(CITY_ENTRY, access);
        if (!home || !path || path.length === 0) return;
        const immigrant = makePerson(CITY_ENTRY[0], CITY_ENTRY[1], 'immigrant');
        immigrant.route = path;
        immigrant.index = 1;
        immigrants.push({ sprite: immigrant, home });
      };
      const finishMarket = () => {
        site.complete = true;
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
        if (plan.kind !== 'road') return [placeArt(projectArt(plan), plan.x, plan.y)];
        const own = new Set([...plan.tiles, plan.access].map(([x, y]) => `${x},${y}`));
        return plan.tiles.map(([x, y]) => {
          const p = cityIso(x, y);
          return this.add.image(p.x - tw / 2, p.y - th / 2, roadTile(x, y, (a, b) => own.has(`${a},${b}`)))
            .setOrigin(0, 0).setDepth(-0.4);
        });
      };
      const showProgress = (project) => {
        const { images } = projectViews.get(project);
        const done = project.progress / 100;
        if (project.kind === 'road') {
          images.forEach((image, index) => image.setVisible(done * images.length >= index + 1));
          return;
        }
        const [image] = images;
        if (!image.setCrop) return; // missing picture: a plain patch marks the spot
        const rows = Math.floor(image.height * done);
        image.setVisible(rows > 0).setCrop(0, image.height - rows, image.width, rows);
      };
      const showProject = (project) => {
        projectViews.set(project, { patch: earthPatch(project.tiles), images: projectImages(project) });
        showProgress(project);
        sendCrew(project, project.tiles[0]);
      };
      const finishProject = (project) => {
        const added = completeProject(city, project);
        const { patch, images } = projectViews.get(project);
        [patch, ...images].forEach((item) => item.destroy());
        projectViews.delete(project);
        dismissCrew(project);
        if (project.kind === 'road') {
          roadKeys = roadKeysOf(city);
        } else if (project.kind === 'housing') {
          showHouse(added);
        } else {
          showBuilding(added);
          if (added.public) addFacility(added);
        }
        buildingTiles = tilesInUse();
        reachableRoadKeys = reachableRoads(city);
        repaintAround(project.tiles);
        refreshSimulation();
        showMessage(`built_${project.kind}`);
        autosave();
      };

      // Order preview: a see-through picture on marked tiles, over
      // everything else so it cannot hide behind a roof.
      let preview = [];
      const showPreview = (plan) => {
        preview.forEach((item) => item.destroy());
        preview = [];
        panTarget = null;
        if (!plan) return;
        const marks = this.add.graphics().setDepth(LABEL_DEPTH - 2);
        for (const [x, y] of plan.tiles) {
          const p = cityIso(x, y);
          polygon(marks, diamond(p.x, p.y - th / 2), paletteColor('P2'), 0.7, paletteColor('R'));
        }
        preview = [marks, ...projectImages(plan).map((image) => image.setAlpha(0.75).setDepth(LABEL_DEPTH - 1))];
        const spots = plan.tiles.map(([x, y]) => cityIso(x, y));
        // A bobbing arrow, so the spot is easy to find among the roofs.
        const highest = Math.max(0, ...preview.slice(1).map((image) => spots[0].y - image.y));
        const arrow = this.add.graphics().setDepth(LABEL_DEPTH - 1);
        for (let row = 0; row < 7; row += 1) {
          arrow.fillStyle(paletteColor(row === 0 ? 'T3' : 'R')).fillRect(row - 7, row, 15 - row * 2, 1);
        }
        arrow.fillStyle(paletteColor('R')).fillRect(-2, -7, 5, 7);
        const middle = Math.round(spots.reduce((sum, { x }) => sum + x, 0) / spots.length);
        arrow.setPosition(middle, 0).setData('top', Math.round(spots[0].y - highest - 16));
        preview.push(arrow);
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
        ...STROLLERS.map(({ look, route }) => ({ look, route })),
        ...CARTS.map((cart) => ({ look: cart.look, route: cartRoute(cart), cart }))
      ].map(({ look, route, cart }) => {
        routeTiles(route).forEach((tile) => validateRoadRoute([tile]));
        return Object.assign(makePerson(route[0][0], route[0][1], look), { route, cart });
      });

      const festivalSites = FESTIVAL_SITES.map(([x, y]) => {
        const point = cityIso(x, y);
        return { x: point.x, y: point.y + 12 };
      });
      // One layer per site so buildings in front still cover it.
      const festivalLayers = festivalSites.map((site) => this.add.graphics().setDepth(site.y - 12));
      let festivalArtwork = festivalLayers[0];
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
        festivalLayers.forEach((layer) => layer.clear());
        if (!festivalActive) return;
        const decoration = festivalDecorations[festivalActive.id];
        const pulse = 0.78 + Math.sin(city.elapsedGameSeconds * 3) * 0.12;
        festivalSites.forEach((site, index) => {
          festivalArtwork = festivalLayers[index];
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
      refreshFestivalVisuals();

      city.projects.forEach(showProject);
      sendMarketCrew();
      sceneView = {
        showPreview,
        select,
        startProject: (project) => {
          clearTrees();
          repaintAround(project.tiles);
          showProject(project);
        },
        restart: () => this.scene.restart()
      };

      const onUpdate = (_, rawDelta) => {
        // Cap one frame's step so returning from a hidden tab does not
        // jump the city forward by the whole time away.
        const delta = Math.min(rawDelta, 1000);
        const zoomLerp = 1 - Math.exp(-delta * 0.012);
        let nextZoom = clampZoom(Phaser.Math.Linear(camera.zoom, targetZoom, zoomLerp));
        // Settle exactly on the level instead of creeping toward it.
        if (Math.abs(nextZoom - targetZoom) < 0.01) nextZoom = targetZoom;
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
        if (panTarget) {
          const aim = camera.getScroll(panTarget.x, panTarget.y);
          const far = Math.hypot(aim.x - camera.scrollX, aim.y - camera.scrollY);
          const ease = far < 1 ? 1 : 1 - Math.exp(-delta * 0.006);
          camera.scrollX += (aim.x - camera.scrollX) * ease;
          camera.scrollY += (aim.y - camera.scrollY) * ease;
          if (ease === 1) panTarget = null;
        }
        if (camera.zoom === targetZoom && Number.isInteger(camera.zoom) && !panTarget) {
          // Resting on an integer level: put scroll on the 1/zoom grid
          // so every pixel is the same size on screen (#16). Dragging
          // then pans in exact screen-pixel steps.
          camera.scrollX = snapScroll(camera.scrollX, camera.zoom);
          camera.scrollY = snapScroll(camera.scrollY, camera.zoom);
        }
        // Same size on screen at every zoom, so the words stay sharp.
        mapLabels.forEach((label) => label.setScale(1 / camera.zoom));
        const arrow = preview.at(-1);
        if (arrow) arrow.y = arrow.getData('top') + (Math.floor(this.time.now / 250) % 2) * 3;
        if (city.paused) return;
        const previousDay = city.gameDay;
        const gameDelta = delta * city.speedScale / 1000;
        city.elapsedGameSeconds += gameDelta;
        city.gameDay = Math.floor(city.elapsedGameSeconds / SECONDS_PER_DAY) + 1;
        const hadFestival = Boolean(festivalActive);
        updateSeasonState(delta);
        showSeason();
        const passed = (days) => Math.floor((city.gameDay - 1) / days) !== Math.floor((previousDay - 1) / days);
        if (passed(30)) settleCityMonth(city);
        if (passed(GROW_DAYS)) {
          const grown = growHouses(city);
          if (grown) {
            showHouse(grown.home);
            repaintAround([[grown.home.x, grown.home.y]]);
            markChange(grown.home, grown.change);
            showNews(grown.change > 0 ? 'houseGrew' : 'houseFell');
          }
        }
        if (festivalActive && !hadFestival) showNews(festivalActive.nameKey);
        if (passed(1)) {
          checkGoals();
          renderStats();
          refreshSelection();
        }
        // Not only when the page closes: a write started then may not finish.
        if (passed(10)) autosave();
        advanceWarehouse(gameDelta);
        refreshFestivalVisuals();
        const step = 38 * city.speedScale * delta / 1000;
        immigrationTimer -= gameDelta;
        if (immigrationTimer <= 0) {
          launchImmigrant();
          immigrationTimer = 8;
        }
        immigrants.forEach((immigrant, index) => {
          if (!movePerson(immigrant.sprite, step)) return;
          const { home } = immigrant;
          home.residents = Math.min(home.capacity, home.residents + HOUSEHOLD);
          city.population = populationOf(city);
          city.immigrantsArrived += 1;
          if (city.immigrantsArrived <= 3) immigrant.home.buildersAssigned += 1;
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
          });
          if (!builders.every((builder) => builder.arrived)) continue;
          if (job === site) {
            site.progress = Math.min(100, site.progress + gameDelta * builders.length * BUILDER_RATE);
            showBuilding(site);
            updateSiteLabel();
            if (site.progress >= 100) finishMarket();
          } else {
            const done = advanceProject(job, builders.length, gameDelta);
            showProgress(job);
            if (done) finishProject(job);
          }
        }
        walkers.forEach((walker) => {
          if (walker.cart) walker.look = cartLook(walker.cart, walker.index);
          if (movePerson(walker, step)) walker.index = 0;
        });
      };
      this.events.on('update', onUpdate);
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
showMessage(openingMessage);
updateLanguage();
