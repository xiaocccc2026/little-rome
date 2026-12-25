// What the card over a person in the street says (#54). `who` is what
// main.js knows about them: { is, ... }; the facts come from
// src/townspeople.js, the words from src/i18n.js. Pure.
import { FESTIVAL_NAMES } from './event-card.js';
import { CARTS } from './street-life.js';
import { familyLines } from './families.js';
import { sayingOf } from './street-talk.js';
import { citizenOf, nameOf, placeNear } from './townspeople.js';

const CART_GOES_TO = { wheat: 'granary' };

// "Near the bathhouse": the names on the buttons begin with a capital.
const inside = (name) => name[0].toLowerCase() + name.slice(1);

// Where a home is, in the same words everywhere.
export const homeText = (city, home, { t, fill }) => {
  const near = placeNear(city, home.x, home.y);
  return fill('personHome', { near: inside(t(`label_${near}`) ?? t(near)), home: t(`homeKind_${home.level}`) });
};

export function personText(city, who, { t, fill, locale }) {
  const place = (kind) => inside(t(`label_${kind}`) ?? t(kind));
  const homeWords = (home) => homeText(city, home, { t, fill });
  // Someone special (#56): who they are and what they say.
  const special = () => `${t(`visitor_${who.is}`)}\n${t(`visitorSays_${who.is}`)}`;
  const says = {
    poet: special,
    trader: special,
    architect: special,
    engineer: special,
    veteran: () => (who.guards ? `${t('visitor_veteran')}\n${t('visitorGuards')}` : special()),
    citizen() {
      const person = citizenOf(city, who.index);
      if (!person) return t('person_stranger');
      const { name, home, moved, job } = person;
      const work = job.is === 'work' ? t(`job_${job.at}`) : t(`job_${job.is}`);
      return [
        name[locale],
        fill(moved ? 'personMoved' : 'personLives', { home: homeWords(home) }),
        job.learns ? fill('jobLearning', { work }) : work,
        ...familyLines(city, who.index, { t, fill, locale }),
        ...(who.to ? [fill('personGoing', { place: place(placeNear(city, ...who.to)) })] : []),
        t(sayingOf(city, who.index, person)) // (#115)
      ].join('\n');
    },
    immigrant: () => `${t('person_immigrant')}\n${fill('personMovingIn', { home: homeWords(who.home) })}`,
    recruiter() {
      const { kind, x, y, workersRequired, workersAssigned } = who.facility;
      const short = workersRequired - workersAssigned;
      return `${nameOf('man', x, y)[locale]}\n${short > 0
        ? fill('personRecruits', { place: place(kind), count: short }) : fill('personRecruited', { place: place(kind) })}`;
    },
    builder: () => `${t('person_builder')}\n${fill(who.arrived ? 'personBuilds' : 'personToBuild', { place: who.kind === 'housing' ? inside(t('house')) : who.kind === 'road' ? t('roadWord') : place(who.kind) })}`,
    soldier: () => `${nameOf('man', ...who.at)[locale]}\n${t('personGuards')}`,
    prefect: () => `${nameOf('man', who.index, 77)[locale]}\n${t('personPatrols')}`,
    reveller: () => `${nameOf(who.look, who.index, 55)[locale]}\n${fill('personCelebrates', { festival: t(FESTIVAL_NAMES[who.festival]) })}`,
    cart() {
      const good = who.good ?? CARTS[who.index].good;
      return `${t('person_cart')}\n${fill(who.loaded ? 'personHauls' : 'personFetches', {
        good: inside(t(`good_${good}`)), place: place(who.to ?? CART_GOES_TO[good] ?? 'warehouse')
      })}`;
    }
  };
  return says[who.is]();
}
