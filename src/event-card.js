// The little card that asks about a festival, the winter, a fire (#44) or a wish (#74).
// Plain DOM; the rules are in src/events.js. It never takes the keyboard
// and never stops the game.
import { answerCard, cardOf, clockSpeed } from './events.js';
import { LOAN, paysLater } from './petitions.js';
import { pictureUrl } from './picture-url.js';
import { foodRunsOutSoon } from './food-supply.js';

export const FESTIVAL_NAMES = {
  ludi_romani: 'festivalLudiRomani', saturnalia: 'festivalSaturnalia', floralia: 'festivalFloralia',
  vestalia: 'festivalVestalia', ceres: 'festivalCeres'
};

export function createEventCard({ card: box, city, t, fill, onAnswer, onLook, personOf }) {
  const element = (tag, parent, id) => {
    const made = document.createElement(tag);
    if (id) made.id = id;
    parent.append(made);
    return made;
  };
  const face = element('span', box);
  face.className = 'event-face';
  const title = element('strong', box, 'event-title');
  const text = element('p', box);
  const look = element('button', text);
  const slow = element('small', box);
  const answers = element('div', box);
  answers.className = 'event-answers';
  const words = document.createTextNode('');
  text.prepend(words);
  look.type = 'button';
  look.className = 'event-look';
  look.addEventListener('click', () => {
    const { x, y } = city.events.card ?? {};
    if (x !== undefined) onLook(x, y);
  });
  let shown = '';
  let buttons = [];

  function render() {
    const card = cardOf(city);
    box.hidden = !card;
    if (!card) return;
    // The buttons stay the same ones while a card is open: the city redraws
    // its numbers every day, and a tap must not fall between two buttons.
    const key = `${card.type} ${card.until} ${card.options.map(({ id }) => id)}`; // guards may no longer be needed (#115)
    if (key !== shown) {
      shown = key;
      answers.replaceChildren();
      buttons = card.options.map(({ id }) => {
        const button = element('button', answers);
        button.type = 'button';
        button.dataset.answer = id;
        const [name, effect] = [element('b', button), element('span', button)];
        button.addEventListener('click', () => {
          const answered = answerCard(city, id);
          if (answered) onAnswer(answered);
          render();
        });
        return { button, name, effect };
      });
    }
    const what = card.type === 'festival' ? t(FESTIVAL_NAMES[card.id])
      : card.type === 'fire' ? t(card.item.residents !== undefined ? 'house' : card.item.kind === 'market' ? 'market' : `label_${card.item.kind}`) : '';
    // Who has come (#74): the picture, name and home a tap on them shows.
    const wish = card.type === 'petition' ? card.id : null;
    const person = wish && personOf(card.person);
    face.hidden = !wish;
    if (wish) {
      const { look, width, height } = person;
      Object.assign(face.style, { backgroundImage: `url("${pictureUrl(`assets/people/${look}.png`)}")`, width: `${width * 3}px`, height: `${height * 3}px`, backgroundSize: `${width * 12}px auto` });
    }
    title.textContent = fill(`card_${card.type}`, { what, name: person?.name });
    words.data = wish ? fill('cardText_petition', { home: person.home, words: fill(`petition_${wish}`, { cost: card.options[0].cost }) })
      : fill(`cardText_${card.words ?? card.type}`, card);
    slow.hidden = city.speedScale <= 1 || clockSpeed(city) === city.speedScale;
    // Slowed for hunger as well as for the card (#179): say the reason
    // that is still true after the card is answered.
    slow.textContent = t(foodRunsOutSoon(city) ? 'foodSlow' : 'cardSlow');
    look.hidden = card.x === undefined;
    look.textContent = t('cardLook');
    card.options.forEach(({ id, cost, affordable }, index) => {
      const { button, name, effect } = buttons[index];
      const about = wish ? `petition_${id}_${wish}` : `${card.type}_${id}`;
      const price = cost ? fill('cardCost', { cost }) : t(id === 'yes' && paysLater(wish) ? 'cardLater' : 'cardFree');
      name.textContent = `${t(id === 'no' ? 'answer_petition_no' : `answer_${about}`)} · ${price}`;
      effect.textContent = fill(`effect_${about}`, { back: LOAN.back });
      button.disabled = !affordable;
    });
  }
  return { render };
}
