// The city hall (#116): the letter from the Senate on top, the
// craftsmen's academy (#150), then the three policies. Plain DOM; the rules are in src/senate.js and
// src/policies.js. The buttons stay the same ones while the city redraws
// its numbers every day, so a tap never falls between two.
import { CHOICES, POLICIES, POLICY_IDS, choosePolicy } from './policies.js';
import { answerLetter, progressOf, rewardOf, sendGoods, settleTask } from './senate.js';
import { CRAFTS, CRAFT_IDS, beginCraft, isOpen, refusal } from './guild.js';

// "Send 300 rations of grain to Rome": the words of a letter or a task.
export const commissionText = ({ id, amount, good, kind }, { t, fill }) =>
  fill(`senateAsk_${id}`, { amount, good: good ? t(`good_${good}`) : '', building: kind ? t(`label_${kind}`) : '' });

// The line under the goal: a letter that waits, or how far the task is.
export function senateLine(city, { t, fill }) {
  const { letter } = city.senate;
  if (letter) return t('senateWaits');
  const progress = progressOf(city);
  return progress ? fill('senateGoal', { what: commissionText(city.senate.task, { t, fill }), ...progress }) : null;
}

export function createCityHallSheet({ sheet, city, t, fill, onOpen, onChange }) {
  const element = (tag, parent, className) => {
    const made = document.createElement(tag);
    if (tag === 'button') made.type = 'button';
    if (className) made.className = className;
    parent.append(made);
    return made;
  };
  const heading = element('div', sheet, 'panel-heading');
  const title = element('h2', heading);
  title.id = 'cityhall-title';
  const closeButton = element('button', heading);
  closeButton.textContent = '×';

  const letterBox = element('section', sheet, 'hall-letter');
  const letterTitle = element('b', letterBox);
  const letterText = element('p', letterBox);
  const letterMore = element('small', letterBox);
  const buttons = element('div', letterBox, 'hall-answers');
  const act = (action) => {
    const button = element('button', buttons);
    button.addEventListener('click', () => {
      action();
      render();
    });
    return button;
  };
  const yes = act(() => answerLetter(city, true) && onChange('senateYes'));
  const no = act(() => answerLetter(city, false) && onChange('senateNo'));
  const send = act(() => {
    const count = sendGoods(city);
    if (!count) return;
    const kept = settleTask(city);
    onChange(kept ? kept.type : 'senateSent', { count: kept ? kept.count : count });
  });

  // The academy (#150): six crafts, one button each. The buttons stay
  // the same ones while the days go by, like the policies below.
  const guildBox = element('section', sheet, 'hall-guild');
  const guildTitle = element('b', guildBox);
  const guildText = element('p', guildBox);
  const craftRows = CRAFT_IDS.map((id) => {
    const row = element('div', guildBox, 'hall-craft');
    row.dataset.craft = id;
    const words = element('div', row, 'hall-craft-words');
    const name = element('b', words);
    const gain = element('small', words);
    const why = element('small', words, 'hall-craft-why');
    const button = element('button', row);
    button.addEventListener('click', () => {
      if (!beginCraft(city, id)) return;
      render();
      onChange('guildBegun', { craft: t(`craft_${id}`), days: CRAFTS[id].days });
    });
    return { id, name, gain, why, button };
  });
  function renderGuild() {
    const { known, learning } = city.guild ?? { known: [], learning: null };
    guildTitle.textContent = t('guildTitle');
    guildText.textContent = learning
      ? fill('guildLearning', { craft: t(`craft_${learning.id}`), days: learning.left })
      : isOpen(city) ? t('guildAbout') : t('guildClosed');
    for (const { id, name, gain, why, button } of craftRows) {
      const craft = CRAFTS[id];
      name.textContent = t(`craft_${id}`);
      gain.textContent = t(`craftGain_${id}`);
      const no = refusal(city, id);
      why.textContent = learning?.id === id ? ''
        : no === 'after' ? fill('guildNot_after', { craft: t(`craft_${craft.after}`) })
          : no && no !== 'known' ? fill(`guildNot_${no}`, { cost: craft.cost }) : '';
      button.textContent = known.includes(id) ? t('guildKnown')
        : learning?.id === id ? fill('guildLearningDays', { days: learning.left })
          : fill('guildLearn', { cost: craft.cost, days: craft.days });
      button.disabled = Boolean(no);
      button.setAttribute('aria-pressed', String(known.includes(id) || learning?.id === id));
    }
  }

  const rows = POLICY_IDS.map((id) => {
    const box = element('section', sheet, 'hall-policy');
    box.dataset.policy = id;
    const name = element('b', box);
    const group = element('div', box, 'hall-choices');
    group.setAttribute('role', 'group');
    const choices = CHOICES.map((choice) => {
      const button = element('button', group);
      button.dataset.choice = choice;
      button.addEventListener('click', () => {
        choosePolicy(city, id, choice);
        render();
        onChange(city.policies.now[id] === choice ? 'policySame' : 'policyNext');
      });
      return button;
    });
    return { id, name, group, choices, text: element('p', box), when: element('small', box) };
  });

  function renderLetter() {
    const { letter, task, kept } = city.senate;
    const what = letter ?? task;
    letterTitle.textContent = t(letter ? 'senateLetterTitle' : task ? 'senateTaskTitle' : 'senateQuietTitle');
    letterText.textContent = what ? commissionText(what, { t, fill }) : t('senateQuiet');
    const progress = progressOf(city);
    letterMore.textContent = letter ? fill('senateOffer', { reward: rewardOf(city, letter), days: letter.until - city.events.day })
      : task ? fill('senateProgress', { ...progress, reward: rewardOf(city, task) }) : fill('senateCount', { count: kept });
    [yes.hidden, no.hidden, send.hidden] = [!letter, !letter, !progress?.sends];
    yes.textContent = t('senateAccept');
    no.textContent = t('senateDecline');
    if (!progress?.sends) return;
    send.disabled = progress.ready === 0;
    send.textContent = progress.ready ? fill('senateSend', { count: progress.ready }) : t('senateNothing');
  }
  function render() {
    if (sheet.hidden) return;
    title.textContent = t('cityHall');
    closeButton.setAttribute('aria-label', t('close'));
    renderLetter();
    renderGuild();
    for (const { id, name, group, choices, text, when } of rows) {
      const { now, next } = city.policies;
      name.textContent = t(`policy_${id}`);
      group.setAttribute('aria-label', name.textContent);
      choices.forEach((button) => {
        const { choice } = button.dataset;
        button.textContent = fill(`policy_${id}_${choice}`, { rate: POLICIES.tax[choice].rate });
        button.setAttribute('aria-pressed', String(next[id] === choice));
      });
      text.textContent = t(`policyText_${id}_${next[id]}`);
      when.textContent = now[id] === next[id] ? '' : fill('policyFrom', { now: fill(`policy_${id}_${now[id]}`, { rate: POLICIES.tax[now[id]].rate }) });
    }
  }
  function close() {
    sheet.hidden = true;
  }
  closeButton.addEventListener('click', close);
  return {
    render, close,
    open() {
      onOpen();
      sheet.hidden = false;
      render();
      closeButton.focus();
    }
  };
}
