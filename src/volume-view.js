// The three volumes on the settings page (#71): a button that switches a
// line on and off, and a slider beside it. Turning it to nothing is off.
import { LINES } from './sound.js';

const SETTING = { ambience: 'sound', effects: 'effects', music: 'music' };
const FULL = 10;

export const volumesFrom = (settings) => Object.fromEntries(LINES
  .map((line) => [line, settings.get(SETTING[line]) ? settings.get('levels')[line] : 0]));

export function createVolumeView({ box, settings, sound, t }) {
  const rows = LINES.map((line) => {
    const button = box.querySelector(`[data-line="${line}"]`);
    const slider = box.querySelector(`[data-level="${line}"]`);
    const change = (on, level = settings.get('levels')[line]) => {
      settings.set({ [SETTING[line]]: on, levels: { ...settings.get('levels'), [line]: level } });
      sound.setVolume(line, on ? level : 0);
      render();
      if (line === 'effects' && on) sound.play('confirm'); // how loud is that?
    };
    const toggle = () => change(!settings.get(SETTING[line]));
    button.addEventListener('click', toggle);
    slider.addEventListener('input', () => {
      const level = Number(slider.value) / FULL;
      if (level > 0) change(true, level);
      else change(false); // the button brings back the last level
    });
    return { line, button, slider, toggle };
  });
  function render() {
    for (const { line, button, slider } of rows) {
      const on = settings.get(SETTING[line]);
      button.textContent = t(`${line}${on ? 'On' : 'Off'}`);
      button.setAttribute('aria-pressed', String(on));
      slider.value = String(on ? Math.round(settings.get('levels')[line] * FULL) : 0);
      slider.setAttribute('aria-label', t(`${line}Volume`));
    }
  }
  render();
  return { render, toggle: (line) => rows.find((row) => row.line === line).toggle() };
}
