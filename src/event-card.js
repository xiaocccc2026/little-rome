// The little card that asks about a festival, the winter or a fire (#44).
// Plain DOM; the rules are in src/events.js. It never takes the keyboard
// and never stops the game.
import { answerCard, cardOf, clockSpeed } from './events.js';

export const FESTIVAL_NAMES = {
  ludi_romani: 'festivalLudiRomani', saturnalia: 'festivalSaturnalia', floralia: 'festivalFloralia',
  vestalia: 'festivalVestalia', ceres: 'festivalCeres'
};

export function createEventCard({ card: box, city, t, fill, onAnswer, onLook }) {
  const element = (tag, parent, id) => {
    const made = document.createElement(tag);
    if (id) made.id = id;
    parent.append(made);
    return made;
  };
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
    const key = `${card.type} ${card.until}`;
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
    title.textContent = fill(`card_${card.type}`, { what });
    words.data = fill(`cardText_${card.type}`, { days: card.days });
    slow.hidden = city.speedScale <= 1 || clockSpeed(city) === city.speedScale;
    slow.textContent = t('cardSlow');
    look.hidden = card.type !== 'fire';
    look.textContent = t('cardLook');
    card.options.forEach(({ id, cost, affordable }, index) => {
      const { button, name, effect } = buttons[index];
      name.textContent = `${t(`answer_${card.type}_${id}`)} · ${cost ? fill('cardCost', { cost }) : t('cardFree')}`;
      effect.textContent = t(`effect_${card.type}_${id}`);
      button.disabled = !affordable;
    });
  }
  return { render };
}
