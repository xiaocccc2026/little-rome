// The tutorial on the screen (#68, #164): a small card that says what
// happens next and a frame around the button to press, where there is
// one. The steps are in src/tutorial.js.
import { STEPS, advanceTutorial, currentStep, newTutorial, skipTutorial } from './tutorial.js';

const byId = (id) => document.getElementById(id);
const MARGIN = 5;

// `orderKind()` is what the order bar is about, or null; `isNight()` says
// whether the sky has gone dark (or night is switched off).
export function createTutorial({ app, card, frame, city, t, fill, tutorial, orderKind, isNight, onChange, onEnd }) {
  let state = tutorial;
  let happened = {};
  let shown = '';
  let running = false;

  const element = (tag, parent) => {
    const made = document.createElement(tag);
    parent.append(made);
    return made;
  };
  const top = element('div', card);
  top.className = 'tutorial-top';
  const count = element('span', top);
  const skipButton = element('button', top);
  skipButton.type = 'button';
  skipButton.id = 'tutorial-skip';
  const title = element('strong', card);
  const words = element('p', card);

  const panelOpen = () => !app.classList.contains('panel-collapsed');
  // The order each building step is waiting for; the choice takes either.
  const WANTED = { house: ['housing'], well: ['well'], road: ['road'], choice: ['school', 'bathhouse'] };
  const isWaiting = () => (WANTED[currentStep(state)] ?? []).some((kind) => city.projects.some((project) => project.kind === kind));

  // The way to an order: open the panel, the tab, the group, the button.
  function wayToOrder(kind, groupName) {
    if (!panelOpen()) return byId('panel-toggle');
    if (byId('orders-section').hidden) return byId('orders-tab');
    const group = document.querySelector(`#order-groups [data-group="${groupName}"]`);
    return group.getAttribute('aria-pressed') === 'true' ? byId(`order-${kind}`) : group;
  }
  // What to press now: an element, or nothing while the city does it.
  function target() {
    const step = currentStep(state);
    const kind = orderKind();
    if (WANTED[step]) {
      if (WANTED[step].includes(kind)) return byId(byId('order-confirm').disabled ? 'order-another' : 'order-confirm');
      if (kind) return byId('order-cancel');
      if (isWaiting()) return null;
      const [first] = WANTED[step];
      return wayToOrder(first, first === 'housing' || first === 'road' ? 'homes' : 'public');
    }
    switch (step) {
      case 'ship': return panelOpen() ? byId('trade') : byId('panel-toggle');
      case 'paper': return byId('news').hidden ? null : byId('news');
      default: return null; // petition, festival, night: watch
    }
  }

  function placeFrame() {
    const covered = document.querySelector('[role="dialog"]:not([hidden])')
      || app.classList.contains('appreciation') || app.classList.contains('ending');
    const at = covered ? null : target();
    const box = at instanceof Element ? at.getBoundingClientRect() : at;
    const place = box && box.width ? [box.left, box.top, box.width, box.height].map(Math.round).join() : '';
    if (place === shown) return;
    shown = place;
    frame.hidden = !place;
    if (!place) return;
    const [left, up, width, height] = place.split(',').map(Number);
    Object.assign(frame.style, {
      left: `${left - MARGIN}px`, top: `${up - MARGIN}px`, width: `${width + 2 * MARGIN}px`, height: `${height + 2 * MARGIN}px`
    });
  }

  function render() {
    const step = currentStep(state);
    app.classList.toggle('tutoring', Boolean(step));
    card.hidden = !step;
    if (!step) {
      frame.hidden = true;
      shown = '';
      return;
    }
    const say = (node, text) => { if (node.textContent !== text) node.textContent = text; };
    say(count, fill('tutorialCount', { now: STEPS.indexOf(step) + 1, total: STEPS.length }));
    say(skipButton, t('tutorialSkip'));
    say(title, t(`tutor_${step}`));
    say(words, t(isWaiting() ? `tutorWait_${step}` : `tutorText_${step}`));
  }

  function look() {
    if (state.status !== 'on') {
      running = false;
      return;
    }
    // The night step waits for a night around or after the festival, not
    // one that fell while the player was still building (#164).
    if (['festival', 'night'].includes(currentStep(state)) && isNight?.()) happened.night = true;
    if (city.events.card?.type === 'festival') happened.festival = true;
    const next = advanceTutorial(state, city, happened);
    if (next !== state) {
      state = next;
      onChange(state);
    }
    render();
    if (state.status === 'done') onEnd('tutorialDone');
    else placeFrame();
    requestAnimationFrame(look);
  }
  function run() {
    render();
    if (state.status !== 'on' || running) return;
    running = true;
    requestAnimationFrame(look);
  }

  skipButton.addEventListener('click', () => {
    state = skipTutorial(state);
    onChange(state);
    render();
    onEnd('tutorialSkipped');
  });

  return {
    start() {
      onChange(state);
      run();
    },
    render,
    // Something the city does not remember.
    note(what) { if (state.status === 'on') happened[what] = true; },
    replay() {
      state = newTutorial(city);
      happened = {};
      this.start();
    }
  };
}
