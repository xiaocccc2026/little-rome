// The card for a new title, and the ending over a view of the whole city
// (#45). Plain DOM; the rules are in src/titles.js, the camera in main.js.
const CARD_TIME = 7000;

export function createEndingView({ card, screen, t, fill, onOpen, onClose, onRestart }) {
  const element = (tag, className, parent) => {
    const made = document.createElement(tag);
    if (className) made.className = className;
    parent.append(made);
    return made;
  };

  const cardTitle = element('strong', '', card);
  const cardNext = element('span', '', card);
  let cardTimer = null;
  function hideCard() {
    clearTimeout(cardTimer);
    card.hidden = true;
  }
  // `next` is the name of the goal that brings the title after this one.
  // Without one, `last` says what is still to do.
  function celebrate(title, next, last) {
    hideCard();
    card.hidden = false;
    cardTitle.textContent = fill('titleReached', { title: t(`title_${title}`) });
    cardNext.textContent = next ? fill('titleNext', { goal: next }) : last;
    cardTimer = setTimeout(hideCard, CARD_TIME);
  }
  // Any other good news on the same card (#72).
  function cheer(what, line) {
    hideCard();
    card.hidden = false;
    cardTitle.textContent = what;
    cardNext.textContent = line;
    cardTimer = setTimeout(hideCard, CARD_TIME);
  }
  card.addEventListener('click', hideCard);

  const box = element('div', 'ending-box', screen);
  const heading = element('h2', '', box);
  heading.id = 'ending-title';
  const story = element('p', '', box);
  const facts = element('dl', 'ending-facts', box);
  const fact = () => {
    const pair = element('div', '', facts);
    return { label: element('dt', '', pair), value: element('dd', '', pair) };
  };
  const [time, people, built] = [fact(), fact(), fact()];
  const buttons = element('div', 'ending-buttons', box);
  const button = (id, action) => {
    const made = element('button', '', buttons);
    made.type = 'button';
    made.id = id;
    made.addEventListener('click', action);
    return made;
  };
  const stay = button('ending-continue', () => close());
  // Leaving the city behind takes two presses, as in the panel.
  let sure = false;
  const again = button('ending-restart', () => {
    if (!sure) {
      sure = true;
      render();
      return;
    }
    close();
    onRestart();
  });

  let told = null; // { start, title, years, months, people, built } while open
  function render() {
    if (!told) return;
    const number = (value) => value.toLocaleString(document.documentElement.lang);
    heading.textContent = t(`endingTitle_${told.start}`);
    story.textContent = `${fill('endingStory', { title: t(`title_${told.title}`) })}${t('endingGift')}`;
    time.label.textContent = t('endingTime');
    time.value.textContent = fill('endingYears', told);
    people.label.textContent = t('endingPeople');
    people.value.textContent = number(told.people);
    built.label.textContent = t('endingBuilt');
    built.value.textContent = number(told.built);
    stay.textContent = t('endingContinue');
    again.textContent = t(sure ? 'restartConfirm' : 'restart');
  }
  function open(what) {
    hideCard();
    told = what;
    sure = false;
    screen.hidden = false;
    render();
    onOpen();
    stay.focus();
  }
  function close() {
    if (!told) return;
    told = null;
    screen.hidden = true;
    onClose();
  }
  return { celebrate, cheer, hideCard, open, close, render };
}
