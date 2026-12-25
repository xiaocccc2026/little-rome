// The tutorial on the screen (#68): a small card that says what to do and
// a frame around the button to press. The steps are in src/tutorial.js.
import { STEPS, advanceTutorial, currentStep, newTutorial, skipTutorial } from './tutorial.js';

const byId = (id) => document.getElementById(id);
const MARGIN = 5;

// `orderKind()` is what the order bar is about, or null; `homes` finds a
// house on the map and tells where it is on the screen.
export function createTutorial({ app, card, frame, city, t, fill, tutorial, orderKind, homes, onChange, onEnd }) {
  let state = tutorial;
  let happened = {};
  let home = null;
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
  const isWaiting = () => currentStep(state) === 'house' && city.projects.some(({ kind }) => kind === 'housing');

  // The way to an order: open the panel, the tab, the group, the button.
  function wayToHousing() {
    if (!panelOpen()) return byId('panel-toggle');
    if (byId('orders-section').hidden) return byId('orders-tab');
    const group = document.querySelector('#order-groups [data-group="homes"]');
    return group.getAttribute('aria-pressed') === 'true' ? byId('order-housing') : group;
  }
  // What to press now: an element, a place on the map, or nothing.
  function target() {
    const kind = orderKind();
    switch (currentStep(state)) {
      case 'advisor': return panelOpen() ? byId('advisors-tab') : byId('panel-toggle');
      case 'house':
        if (kind === 'housing') return byId(byId('order-confirm').disabled ? 'order-another' : 'order-confirm');
        if (kind) return byId('order-cancel');
        return isWaiting() ? null : wayToHousing();
      case 'spot':
        if (kind === 'demolish') return byId('order-cancel');
        return kind ? byId('order-another') : wayToHousing();
      case 'look':
        if (kind) return byId('order-cancel');
        if (panelOpen() && (window.innerWidth <= 700 || window.innerHeight <= 500)) return byId('panel-toggle');
        if (!home || !city.residences.includes(home)) home = homes.find();
        return home && homes.frame(home);
      case 'speed': return byId('speed');
      default: return null;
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
    say(words, t(isWaiting() ? 'tutorWait_house' : `tutorText_${step}`));
  }

  function look() {
    if (state.status !== 'on') {
      running = false;
      return;
    }
    if (panelOpen() && !byId('advisors-section').hidden) happened.advisor = true;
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
    // Something the city does not remember: 'spot' or 'look'.
    note(what) { if (state.status === 'on') happened[what] = true; },
    replay() {
      state = newTutorial(city);
      happened = {};
      home = null;
      this.start();
    }
  };
}
