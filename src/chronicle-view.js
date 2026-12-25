// The monthly paper and the album (#55) as sheets over the map. Plain DOM;
// the rules are in src/chronicle.js and src/album.js.
const element = (tag, parent, className = '') => {
  const made = document.createElement(tag);
  if (className) made.className = className;
  if (tag === 'button') made.type = 'button';
  parent.append(made);
  return made;
};
const onEscape = (sheet, close) => sheet.addEventListener('keydown', ({ key }) => { if (key === 'Escape') close(); });

export function createNewsSheet({ sheet, button, city, t, fill, dateText, personName, onOpen }) {
  const heading = element('div', sheet, 'panel-heading');
  const title = element('h2', heading);
  title.id = 'news-title';
  const closeButton = element('button', heading);
  closeButton.textContent = '×';
  const lines = element('ol', sheet);
  const paging = element('div', sheet, 'sheet-paging');
  const older = element('button', paging);
  const month = element('span', paging);
  const newer = element('button', paging);
  [older.textContent, newer.textContent] = ['‹', '›'];
  let back = 0; // how many months before the newest
  let read = null; // the newest month that was opened

  const issues = () => city.chronicle?.issues ?? [];
  const names = (kinds) => kinds.map((kind) => t(`label_${kind}`) ?? t(kind)).join(t('listComma'));
  function render() {
    const all = issues();
    button.hidden = !all.length;
    button.classList.toggle('unread', Boolean(all.length) && read !== all.at(-1).month);
    button.setAttribute('aria-label', t('newsTitle'));
    if (sheet.hidden) return;
    if (!all.length) {
      sheet.hidden = true;
      return;
    }
    back = Math.min(back, all.length - 1);
    const issue = all[all.length - 1 - back];
    title.textContent = t('newsTitle');
    month.textContent = dateText(issue.month);
    lines.replaceChildren(...issue.lines.map(({ key, variant, params }) => {
      const line = document.createElement('li');
      line.textContent = fill(`news_${key}_${variant}`, { ...params, ...(params.kinds ? { what: names(params.kinds) } : {}),
        ...(params.person === undefined ? {} : { name: personName(params.person) }) });
      return line;
    }));
    older.disabled = back >= all.length - 1;
    newer.disabled = back === 0;
    older.setAttribute('aria-label', t('newsOlder'));
    newer.setAttribute('aria-label', t('newsNewer'));
    closeButton.setAttribute('aria-label', t('close'));
  }
  const close = () => { sheet.hidden = true; };
  const turn = (by) => { back += by; render(); };
  older.addEventListener('click', () => turn(1));
  newer.addEventListener('click', () => turn(-1));
  closeButton.addEventListener('click', close);
  onEscape(sheet, close);
  button.addEventListener('click', () => {
    if (!sheet.hidden) {
      close();
      return;
    }
    onOpen();
    back = 0;
    read = issues().at(-1)?.month ?? null;
    sheet.hidden = false;
    render();
  });
  return { render, close };
}

export function createAlbumSheet({ sheet, album, t, fill, caption, people, onOpen }) {
  const heading = element('div', sheet, 'panel-heading');
  const title = element('h2', heading);
  title.id = 'album-title';
  const closeButton = element('button', heading);
  closeButton.textContent = '×';
  const note = element('p', sheet);
  const pages = element('div', sheet, 'album-pages');
  // Who the player has met in the streets (#56); the others are a shadow.
  const met = element('div', sheet, 'album-people');
  const actions = element('div', sheet, 'panel-actions');
  const compare = element('button', actions);
  const turnPage = element('button', actions);
  let showsPeople = false;
  const renderPeople = () => met.replaceChildren(...people().map(({ picture, name, words }) => {
    const box = document.createElement('figure');
    const portrait = element('img', box);
    portrait.src = picture;
    portrait.alt = '';
    const caption = element('figcaption', box);
    element('b', caption).textContent = name;
    element('span', caption).textContent = words;
    return box;
  }));
  const question = element('div', sheet, 'panel-actions');
  const [keep, discard, cancel] = [0, 1, 2].map(() => element('button', question));
  let photos = [];
  let answer = null; // waiting for what to do with the old pictures

  const makePage = () => {
    const box = element('figure', pages);
    const frame = element('div', box, 'album-frame');
    const picture = element('img', frame);
    const words = element('figcaption', box);
    const row = element('div', box, 'sheet-paging');
    const older = element('button', row);
    const count = element('span', row);
    const newer = element('button', row);
    const zoom = element('button', row);
    const save = element('button', row);
    [older.textContent, newer.textContent] = ['‹', '›'];
    const page = { box, index: 0, url: null, shown: null };
    const turn = (by) => {
      page.index = Math.max(0, Math.min(photos.length - 1, page.index + by));
      page.render();
    };
    older.addEventListener('click', () => turn(-1));
    newer.addEventListener('click', () => turn(1));
    zoom.addEventListener('click', () => {
      frame.classList.toggle('large');
      page.render();
    });
    save.addEventListener('click', () => {
      const link = document.createElement('a');
      link.href = page.url;
      link.download = `little-rome-${photos[page.index].day}.png`;
      link.click();
    });
    page.forget = () => {
      if (page.url) URL.revokeObjectURL(page.url);
      [page.url, page.shown] = [null, null];
      picture.removeAttribute('src');
    };
    page.render = () => {
      const photo = photos[page.index];
      if (!photo) return;
      if (page.shown !== photo) {
        page.forget();
        page.url = URL.createObjectURL(photo.image);
        page.shown = photo;
        picture.src = page.url;
      }
      words.textContent = caption(photo);
      picture.alt = words.textContent;
      count.textContent = `${page.index + 1} / ${photos.length}`;
      older.disabled = page.index === 0;
      newer.disabled = page.index === photos.length - 1;
      older.setAttribute('aria-label', t('albumOlder'));
      newer.setAttribute('aria-label', t('albumNewer'));
      zoom.textContent = t(frame.classList.contains('large') ? 'albumSmaller' : 'albumLarger');
      save.textContent = t('albumDownload');
    };
    return page;
  };
  const [first, second] = [makePage(), makePage()];
  second.box.hidden = true;

  function render() {
    if (sheet.hidden) return;
    title.textContent = t('album');
    closeButton.setAttribute('aria-label', t('close'));
    question.hidden = !answer;
    pages.hidden = Boolean(answer) || showsPeople || !photos.length;
    met.hidden = Boolean(answer) || !showsPeople;
    if (!met.hidden) renderPeople();
    actions.hidden = Boolean(answer);
    compare.hidden = showsPeople || photos.length < 2;
    turnPage.textContent = t(showsPeople ? 'albumPhotos' : 'albumPeople');
    note.textContent = showsPeople && !answer ? t('albumPeopleNote') : answer ? fill('albumAsk', { count: photos.length })
      : [photos.length ? '' : t('albumEmpty'), album.kept ? '' : t('albumNotKept')].filter(Boolean).join(' ');
    note.hidden = !note.textContent;
    keep.textContent = t('albumKeep');
    discard.textContent = t('albumDiscard');
    cancel.textContent = t('orderCancel');
    compare.textContent = t(second.box.hidden ? 'albumCompare' : 'albumSingle');
    if (pages.hidden) return;
    first.render();
    if (!second.box.hidden) second.render();
  }
  function finish(value) {
    answer?.(value);
    answer = null;
  }
  function close() {
    finish(null);
    sheet.hidden = true;
    first.forget();
    second.forget();
  }
  compare.addEventListener('click', () => {
    second.box.hidden = !second.box.hidden;
    sheet.classList.toggle('comparing', !second.box.hidden);
    if (!second.box.hidden) [first.index, second.index] = [0, photos.length - 1];
    render();
  });
  turnPage.addEventListener('click', () => {
    showsPeople = !showsPeople;
    render();
  });
  closeButton.addEventListener('click', close);
  onEscape(sheet, close);
  for (const [button, value] of [[keep, 'keep'], [discard, 'discard'], [cancel, null]]) {
    button.addEventListener('click', () => {
      finish(value);
      close();
    });
  }
  async function show() {
    photos = await album.list();
    first.index = photos.length - 1;
    sheet.hidden = false;
    render();
  }
  return {
    async open() {
      onOpen();
      showsPeople = false;
      await show();
    },
    close,
    render,
    // A new picture while the album is open.
    async refresh() {
      if (sheet.hidden) return;
      photos = await album.list();
      render();
    },
    // Before starting over: 'keep', 'discard', or null for not after all.
    // Without pictures there is nothing to ask.
    async askAboutOld() {
      if (!(await album.list()).length) return 'keep';
      onOpen();
      const decided = new Promise((resolve) => { answer = resolve; });
      await show();
      return decided;
    }
  };
}
