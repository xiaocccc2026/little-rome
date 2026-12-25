// The sheet that makes a postcard (#76): what to show, a name, a preview,
// and the finished picture to keep or to share. Rules in src/postcard.js.
import { NAME_LENGTH, cardFrame, cardWords, cleanName, drawCard } from './postcard.js';
import { pictureUrl } from './picture-url.js';

const element = (tag, parent, className = '') => {
  const made = document.createElement(tag);
  if (className) made.className = className;
  if (tag === 'button') made.type = 'button';
  parent.append(made);
  return made;
};
const nextFrame = () => new Promise((resolve) => { requestAnimationFrame(() => setTimeout(resolve)); });
const loadPicture = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error(`No picture: ${src}`));
  image.src = src;
});

// `shoot({ shape, whole, night })` gives a canvas with the city; `facts()`
// the line under the name; `file()` what to call the picture.
export function createPostcardSheet({ sheet, t, font, ink, game, name, rename, facts, file, isNight, shoot, onClose }) {
  const chosen = { whole: true, shape: 'wide', night: false };
  const CHOICES = [['whole', [true, false], ['cardWhole', 'cardHere']], ['shape', ['wide', 'tall'], ['cardWide', 'cardTall']],
    ['night', [false, true], ['cardDay', 'cardNight']]];
  let url = null;
  let blob = null;
  let asked = 0; // only the newest wish is finished
  let parts = null;
  let timer = null;

  function forget() {
    if (url) URL.revokeObjectURL(url);
    [url, blob] = [null, null];
  }
  const asFile = () => new File([blob], file(), { type: 'image/png' });
  const canShare = () => {
    try {
      return Boolean(blob && navigator.share && navigator.canShare?.({ files: [asFile()] }));
    } catch (error) {
      return false;
    }
  };

  function build() {
    sheet.replaceChildren();
    const heading = element('div', sheet, 'panel-heading');
    const title = element('h2', heading);
    title.id = 'postcard-title';
    title.textContent = t('postcard');
    const shut = element('button', heading);
    shut.textContent = '×';
    shut.setAttribute('aria-label', t('close'));
    shut.addEventListener('click', close);
    const frame = element('div', sheet, 'card-preview');
    const preview = element('img', frame);
    preview.alt = t('postcard');
    const label = element('label', sheet, 'card-name');
    element('span', label).textContent = t('cardName');
    const input = element('input', label);
    input.type = 'text';
    input.maxLength = NAME_LENGTH;
    input.value = name();
    input.placeholder = t('cardNameNone');
    input.addEventListener('input', () => {
      rename(cleanName(input.value));
      clearTimeout(timer);
      timer = setTimeout(make, 400);
    });
    const options = element('div', sheet, 'card-options');
    const buttons = CHOICES.flatMap(([key, values, words]) => values.map((value, index) => {
      const button = element('button', options);
      button.textContent = t(words[index]);
      button.addEventListener('click', () => {
        chosen[key] = value;
        make();
      });
      return { button, key, value };
    }));
    const actions = element('div', sheet, 'panel-actions');
    const save = element('button', actions, 'card-save');
    save.textContent = t('cardDownload');
    save.addEventListener('click', () => {
      const link = document.createElement('a');
      link.href = url;
      link.download = file();
      link.click();
    });
    const share = element('button', actions);
    share.textContent = t('cardShare');
    share.addEventListener('click', () => {
      // Changing one's mind in the phone's own menu is no error.
      navigator.share({ files: [asFile()] }).catch((error) => {
        if (error.name !== 'AbortError') console.warn('Could not share the picture:', error);
      });
    });
    const note = element('p', sheet);
    parts = { preview, buttons, save, share, note, frame, shut };
  }

  function render(failed = false) {
    const { preview, buttons, save, share, note, frame } = parts;
    buttons.forEach(({ button, key, value }) => button.setAttribute('aria-pressed', String(chosen[key] === value)));
    const [width, height] = cardFrame(chosen.shape).size;
    frame.style.aspectRatio = `${width} / ${height}`;
    frame.classList.toggle('tall', chosen.shape === 'tall');
    preview.hidden = !url;
    if (url) preview.src = url;
    save.disabled = !url;
    share.hidden = !canShare();
    note.textContent = t(failed ? 'cardFailed' : url ? 'cardPrivate' : 'cardWait');
  }

  // One step a frame, so a phone does not stop.
  async function make() {
    const wish = asked += 1;
    clearTimeout(timer);
    forget();
    render();
    const { shape } = chosen;
    const canvas = document.createElement('canvas');
    let photo = null;
    try {
      const [frame, stamp] = await Promise.all([loadPicture(pictureUrl(cardFrame(shape).art)), loadPicture(pictureUrl('assets/ui/postmark.png'))]);
      await nextFrame();
      if (wish !== asked) return;
      photo = shoot({ ...chosen });
      await nextFrame();
      if (wish !== asked) return;
      const context = canvas.getContext('2d');
      const measure = (text, size) => {
        context.font = `bold ${size}px ${font}`;
        return context.measureText(text).width;
      };
      const words = cardWords({ shape, name: name(), facts: facts(), game, measure });
      drawCard({ canvas, shape, photo, frame, stamp, words, font, ink });
      const made = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/png'); });
      if (wish !== asked) return;
      if (!made) throw new Error('No picture');
      blob = made;
      url = URL.createObjectURL(blob);
      render();
    } catch (error) {
      console.warn('Could not make a postcard:', error);
      if (wish === asked) render(true);
    } finally {
      // Give the memory back at once; phones have little of it.
      for (const used of [canvas, photo]) if (used) used.width = used.height = 0;
    }
  }

  function close() {
    if (sheet.hidden) return;
    asked += 1;
    clearTimeout(timer);
    forget();
    sheet.hidden = true;
    sheet.replaceChildren();
    parts = null;
    onClose();
  }
  sheet.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.stopPropagation(); // the city view behind it stays
    close();
  });
  return {
    close,
    open() {
      chosen.night = isNight();
      sheet.hidden = false;
      build();
      parts.shut.focus();
      return make();
    }
  };
}
