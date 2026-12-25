// The people in the streets have a life (#114): they marry, have children,
// the children go to school and find work, and now and then someone changes
// jobs. One thing at a time, a month or more apart, and only good news.
// Pure rules. src/townspeople.js reads `couples` and `jobs` from here; the
// words are in src/story-words.js.
import { roll } from './events.js';
import { PEOPLE_NAMES } from './people-names.js';
import { homesReached, isServing, tilesOfBuilding } from './services.js';
import { citizenOf, citizens, isChild, isElder, isWoman } from './townspeople.js';

export const APART = [30, 60]; // days between two things that happen
const FIRST = [40, 60];
export const MOST_CHILDREN = 3; // of one couple
const BABY_AFTER = 90; // days after the wedding, or after the last one
const SCHOOL_AFTER = 240; // time flies here
const LEARNS = 180;
const KEPT = 5; // of what happened last, so that things take turns

export const startingFamilies = () => ({
  seed: null, // dice of its own: festivals, fires and wishes fall as they always did
  next: null, // the day something happens again
  couples: [], // { a, b, day }: b moved in with a
  children: [], // { sex, name, couple, born, school, work }: days, and a kind of building
  jobs: {}, // who -> the kind of building, when it is not the one they began with
  left: {}, // the two children in the streets -> the day they finished school
  told: [], // what happened last
  report: null // for the next paper: { key, ...who }
});

const pick = (families, list) => list[Math.floor(roll(families) * list.length)];
const between = (families, [from, to]) => from + Math.floor(roll(families) * (to - from + 1));
const isWed = ({ couples }, index) => couples.some(({ a, b }) => a === index || b === index);
export const partnerOf = ({ stories: { families } }, index) => {
  const couple = families.couples.find(({ a, b }) => a === index || b === index);
  return couple ? (couple.a === index ? couple.b : couple.a) : null;
};
export const childrenOf = ({ stories: { families } }, index) =>
  families.children.filter(({ couple }) => [families.couples[couple]?.a, families.couples[couple]?.b].includes(index));
export const childName = ({ sex, name }, locale) => PEOPLE_NAMES[sex][name][locale];

// Whoever asked for something keeps their home until that is settled (#74).
const isBusy = ({ petitions, events }, index) =>
  [petitions.promise, petitions.loan, petitions.report, events.card].some((item) => item?.person === index);

const openPlaces = (city) => [...new Set(city.buildings
  .filter(({ kind, fire, complete, public: isPublic, workersAssigned }) => !fire && complete !== false
    && kind !== 'well' && kind !== 'fountain' && kind !== 'statue' && kind !== 'arch' && (!isPublic || workersAssigned > 0))
  .map(({ kind }) => kind))];
const schoolNear = (city, home) => city.buildings.some((building) => building.kind === 'school' && isServing(building)
  && homesReached([home], 'school', tilesOfBuilding(building)).length > 0);

const homeOfCouple = (city, { a }) => citizenOf(city, a)?.home ?? null;

// Each returns { type, ...who } once done, or null when nobody is ready.
const HAPPENS = {
  wedding(city, families, day) {
    const free = citizens().filter(({ look, index }) => !isChild(look) && !isElder(look)
      && !isWed(families, index) && !isBusy(city, index) && citizenOf(city, index));
    const pairs = free.filter(({ look }) => !isWoman(look)).flatMap((man) => free
      // Whoever began in the same home is family.
      .filter((woman) => isWoman(woman.look) && !(woman.x === man.x && woman.y === man.y))
      .map((woman) => [man.index, woman.index]));
    if (!pairs.length) return null;
    const [person, other] = pick(families, pairs);
    // The better home, the longer known one when they are alike.
    const level = (index) => citizenOf(city, index).home.level;
    const [a, b] = level(other) > level(person) ? [other, person] : [person, other];
    const { job } = citizenOf(city, b);
    if (job.is === 'work') families.jobs[b] ??= job.at; // moving is no reason to change work
    families.couples.push({ a, b, day });
    return { person, other };
  },
  birth(city, families, day) {
    if (city.foodStock <= 0) return null;
    const ready = families.couples.map((couple, index) => ({ couple, index })).filter(({ couple, index }) => {
      const own = families.children.filter((child) => child.couple === index);
      const home = homeOfCouple(city, couple);
      return own.length < MOST_CHILDREN && day - Math.max(couple.day, ...own.map(({ born }) => born)) >= BABY_AFTER
        && home && !home.fire && home.residents < home.capacity;
    });
    if (!ready.length) return null;
    const { couple, index } = pick(families, ready);
    const sex = pick(families, ['woman', 'man']);
    const known = new Set([...citizens().map(({ name }) => name.en), ...families.children.map((child) => childName(child, 'en'))]);
    const names = PEOPLE_NAMES[sex].map((_, name) => name).filter((name) => !known.has(PEOPLE_NAMES[sex][name].en));
    if (!names.length) return null;
    const child = { sex, name: pick(families, names), couple: index, born: day, school: null, work: null };
    families.children.push(child);
    homeOfCouple(city, couple).residents += 1;
    city.population += 1;
    return { person: couple.a, other: couple.b, child };
  },
  school(city, families, day) {
    const child = families.children.find(({ couple, born, school }) => school === null && day - born >= SCHOOL_AFTER
      && homeOfCouple(city, families.couples[couple]) && schoolNear(city, homeOfCouple(city, families.couples[couple])));
    if (!child) return null;
    child.school = day;
    const { a, b } = families.couples[child.couple];
    return { person: a, other: b, child };
  },
  work(city, families, day) {
    const places = openPlaces(city);
    if (!places.length) return null;
    const child = families.children.find(({ school, work }) => school !== null && work === null && day - school >= LEARNS);
    if (child) {
      child.work = pick(families, places);
      const { a, b } = families.couples[child.couple];
      return { person: a, other: b, child, at: child.work };
    }
    const pupil = citizens().find(({ look, index }) => isChild(look) && families.left[index] === undefined
      && day > LEARNS * 2 && !isBusy(city, index) && citizenOf(city, index)?.job.is === 'pupil');
    if (!pupil) return null;
    families.left[pupil.index] = day;
    families.jobs[pupil.index] = pick(families, places);
    return { person: pupil.index, at: families.jobs[pupil.index] };
  },
  job(city, families) {
    const places = openPlaces(city);
    const workers = citizens().filter(({ look, index }) => !isChild(look) && citizenOf(city, index)?.job.is === 'work');
    if (!workers.length || places.length < 2) return null;
    const { index } = pick(families, workers);
    const { job } = citizenOf(city, index);
    families.jobs[index] = pick(families, places.filter((kind) => kind !== job.at));
    return { person: index, at: families.jobs[index] };
  }
};
export const HAPPENINGS = Object.keys(HAPPENS);

// Works through one day. Returns news: { type: 'story', what, ...who }.
export function familyDay(city) {
  const { events: { day, seed }, stories: { families } } = city;
  families.seed ??= seed ^ 0x2545F491;
  families.next ??= day + between(families, FIRST);
  if (day < families.next) return [];
  families.next = day + between(families, APART);
  const waited = (what) => families.told.lastIndexOf(what);
  for (const what of [...HAPPENINGS].sort((a, b) => waited(a) - waited(b))) {
    const who = HAPPENS[what](city, families, day);
    if (!who) continue;
    families.told = [...families.told, what].slice(-KEPT);
    const { child, ...others } = who;
    const facts = { ...others, ...(child ? { child: { sex: child.sex, name: child.name } } : {}) };
    // A child of the streets has no parents to name.
    families.report = { key: `family_${what}${what === 'work' && child ? 'Child' : ''}`, ...facts };
    return [{ type: 'story', what: families.report.key, ...facts }];
  }
  return [];
}

export function takeFamilyReport({ stories: { families } }) {
  const { report } = families;
  families.report = null;
  return report;
}

// --- Words

// What a sentence about them is filled with.
export function storyParams({ person, other, child, at }, { t, locale }) {
  const nameOf = (index) => citizens()[index].name[locale];
  return {
    ...(person === undefined ? {} : { name: nameOf(person) }), ...(other === undefined ? {} : { other: nameOf(other) }),
    ...(child ? { child: childName(child, locale) } : {}), ...(at ? { place: t(`label_${at}`) ?? t(at) } : {})
  };
}

// The lines about the family on someone's card.
export function familyLines(city, index, { t, fill, locale }) {
  const partner = partnerOf(city, index);
  if (partner === null) return [];
  const children = childrenOf(city, index).map((child) => childName(child, locale));
  return [
    fill('familyWith', { other: citizens()[partner].name[locale] }),
    ...(children.length ? [fill('familyChildren', { children: children.join(t('listComma')) })] : [])
  ];
}

// --- Saving

const isDay = Number.isInteger;
const isPerson = (index) => isDay(index) && index >= 0 && index < citizens().length;
const isName = (child) => Object.hasOwn(PEOPLE_NAMES, child?.sex) && Boolean(PEOPLE_NAMES[child.sex][child.name]);
export function isFamilies(families) {
  const { seed, next, couples, children, jobs, left, told, report } = families ?? {};
  const byPerson = (map, valid) => Boolean(map) && typeof map === 'object'
    && Object.entries(map).every(([index, value]) => isPerson(Number(index)) && valid(value));
  return Boolean(families) && [seed, next].every((value) => value === null || isDay(value))
    && Array.isArray(couples) && couples.every((couple) => isPerson(couple?.a) && isPerson(couple.b) && couple.a !== couple.b && isDay(couple.day))
    && new Set(couples.flatMap(({ a, b }) => [a, b])).size === couples.length * 2
    && Array.isArray(children) && children.every((child) => isName(child) && Boolean(couples[child.couple]) && isDay(child.born)
      && (child.school === null || isDay(child.school)) && (child.work === null || typeof child.work === 'string'))
    && byPerson(jobs, (kind) => typeof kind === 'string') && byPerson(left, isDay)
    && Array.isArray(told) && told.every((what) => HAPPENINGS.includes(what))
    && (report === null || (typeof report?.key === 'string' && isPerson(report.person)
      && (report.other === undefined || isPerson(report.other)) && (report.child === undefined || isName(report.child))));
}
