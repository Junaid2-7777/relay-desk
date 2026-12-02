const chapterSections = [...document.querySelectorAll('[data-chapter]')];
const index = document.getElementById('tour-index');
const indexPanel = document.getElementById('tour-index-panel');
const indexPrompt = indexPanel.querySelector('summary');
const mobileLabel = document.querySelector('[data-tour-menu-current]');
const modeSwitch = document.querySelector('[data-tour-mode-switch]');
const status = document.querySelector('[data-tour-status]');
const header = document.querySelector('.tour-header');
const imageDialog = document.querySelector('.tour-image-dialog');
const phoneLayout = matchMedia('(max-width: 780px)');
const chapterLinks = new Map([...index.querySelectorAll('a[href^="#"]')].map(link => [link.hash.slice(1), link]));
const deepLinks = new Map();
const searchForm = index.querySelector('.tour-search');
const searchInput = searchForm.querySelector('input');
const searchStatus = searchForm.querySelector('[data-tour-search-status]');
const emptySearch = index.querySelector('.tour-search-empty');

const searchText = value => value.normalize('NFKD').toLocaleLowerCase('en-IN')
  .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const searchableChapters = chapterSections.map(chapter => ({
  link: chapterLinks.get(chapter.id),
  text: searchText(chapter.querySelector('.chapter-head').textContent + chapter.querySelector('.chapter-steps').textContent)
}));

function searchChapters() {
  const query = searchText(searchInput.value);
  const words = query ? query.split(' ') : [];
  const matches = [];
  for (const { link, text } of searchableChapters) {
    const matchesQuery = words.every(word => text.includes(word));
    link.parentElement.hidden = !matchesQuery;
    if (matchesQuery) matches.push(link);
  }
  emptySearch.hidden = matches.length > 0;
  searchStatus.textContent = query ? `${matches.length} matching ${matches.length === 1 ? 'chapter' : 'chapters'}.` : '';
  return matches;
}

searchForm.hidden = false;
searchInput.addEventListener('input', searchChapters);
searchForm.addEventListener('submit', event => {
  event.preventDefault();
  const matches = searchChapters();
  if (matches.length === 1) matches[0].click();
  else matches[0]?.focus();
});

function syncStickyOffsets() {
  const style = document.documentElement.style;
  style.setProperty('--header-offset', `${header.getBoundingClientRect().height}px`);
  style.setProperty('--tour-menu-height', `${indexPrompt.getBoundingClientRect().height}px`);
}

syncStickyOffsets();
if ('ResizeObserver' in window) {
  const measure = new ResizeObserver(syncStickyOffsets);
  measure.observe(header);
  measure.observe(indexPrompt);
}

function makeElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function makeButton(text) {
  const button = makeElement('button', '', text);
  button.type = 'button';
  return button;
}

for (const command of document.querySelectorAll('[data-tour-command]')) {
  const row = makeElement('div', 'guide-command-actions');
  const copy = makeButton('Copy commands');
  function labelCopy(label) {
    copy.textContent = label;
    copy.setAttribute('aria-label', `${label} · ${command.dataset.tourCommand}`);
  }
  labelCopy('Copy commands');
  row.append(copy);
  command.after(row);
  let restoreCopyLabel;
  copy.addEventListener('click', async () => {
    clearTimeout(restoreCopyLabel);
    try {
      await navigator.clipboard.writeText(command.textContent.trim());
      labelCopy('Copied');
      status.textContent = 'Setup commands copied.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(command);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      labelCopy('Selected');
      status.textContent = 'Setup commands selected. Use your usual copy shortcut.';
    }
    restoreCopyLabel = setTimeout(() => labelCopy('Copy commands'), 2400);
  });
}

function mountSteps(section) {
  const list = section.querySelector('.chapter-steps');
  const steps = [...list.querySelectorAll(':scope > [data-tour-step]')];
  const visuals = [...section.querySelectorAll('[data-visual-step]')];
  const title = section.querySelector('h2');
  const before = makeElement('div', 'step-control step-control--top');
  const after = makeElement('div', 'step-control step-control--bottom');
  const meta = makeElement('div', 'step-meta');
  const counter = makeElement('p', 'step-count');
  const copy = makeButton('Copy step link');
  copy.className = 'step-link-button';
  const ruler = makeElement('div', 'step-ruler');
  ruler.setAttribute('role', 'group');
  ruler.setAttribute('aria-label', `Steps for ${title.textContent}`);
  const previous = makeButton('Previous step');
  const next = makeButton('Next step');
  let current = 0;
  let guide = true;

  const markers = steps.map((step, position) => {
    const stepTitle = step.querySelector('h3');
    stepTitle.tabIndex = -1;
    step.id = `${section.id}-step-${position + 1}`;
    const marker = makeButton(String(position + 1).padStart(2, '0'));
    marker.dataset.stepMarker = '';
    marker.setAttribute('aria-label', `Step ${marker.textContent}. ${stepTitle.textContent}`);
    marker.setAttribute('aria-controls', step.id);
    marker.addEventListener('click', () => choose(position, true));
    deepLinks.set(step.id, () => {
      choose(position);
      step.scrollIntoView({ block: 'start' });
    });
    return marker;
  });

  function draw() {
    before.hidden = after.hidden = !guide;
    for (const [position, step] of steps.entries()) {
      const isCurrent = position === current;
      step.hidden = guide && !isCurrent;
      step.toggleAttribute('data-current-step', guide && isCurrent);
      if (isCurrent) markers[position].setAttribute('aria-current', 'step');
      else markers[position].removeAttribute('aria-current');
    }
    counter.textContent = `Step ${current + 1} of ${steps.length}`;
    previous.disabled = current === 0;
    next.disabled = current === steps.length - 1;
    const illustration = visuals.findLast(visual => Number(visual.dataset.visualStep) <= current + 1);
    for (const visual of visuals) visual.hidden = guide && visual !== illustration;
  }

  function choose(position, moveFocus = false) {
    if (position < 0 || position >= steps.length) return;
    current = position;
    draw();
    if (moveFocus) {
      const destination = steps[current].querySelector('h3');
      destination.focus({ preventScroll: true });
      const rect = destination.getBoundingClientRect();
      const offset = header.getBoundingClientRect().bottom + indexPrompt.getBoundingClientRect().height;
      if (rect.top < offset || rect.bottom > innerHeight) destination.scrollIntoView({ block: 'center' });
    }
  }

  ruler.append(...markers);
  meta.append(counter, copy);
  before.append(meta, ruler);
  after.append(previous, next);
  list.before(before);
  list.after(after);
  previous.addEventListener('click', () => choose(current - 1, true));
  next.addEventListener('click', () => choose(current + 1, true));
  let restoreCopyLabel;
  copy.addEventListener('click', async () => {
    clearTimeout(restoreCopyLabel);
    const destination = new URL(location.href);
    destination.hash = steps[current].id;
    try {
      await navigator.clipboard.writeText(destination.href);
      copy.textContent = 'Link copied';
      status.textContent = 'Step link copied.';
    } catch {
      if (location.hash !== destination.hash) location.hash = destination.hash;
      copy.textContent = 'Link in address bar';
      status.textContent = 'The step link is in the address bar.';
    }
    restoreCopyLabel = setTimeout(() => { copy.textContent = 'Copy step link'; }, 2400);
  });
  title.tabIndex = -1;
  draw();
  return guided => {
    guide = guided;
    draw();
  };
}

const setChapterMode = chapterSections.map(mountSteps);
let guided = true;
document.body.dataset.tourMode = 'guided';
modeSwitch.hidden = false;
modeSwitch.addEventListener('click', () => {
  const heading = currentChapter && document.getElementById(currentChapter).querySelector('h2');
  const top = heading?.getBoundingClientRect().top;
  guided = !guided;
  document.body.dataset.tourMode = guided ? 'guided' : 'all';
  setChapterMode.forEach(set => set(guided));
  modeSwitch.textContent = guided ? 'Show all steps' : 'Show one step at a time';
  status.textContent = guided ? 'Showing one step at a time.' : 'Showing every step in each chapter.';
  if (heading) scrollTo({ top: scrollY + heading.getBoundingClientRect().top - top, behavior: 'instant' });
  if (phoneLayout.matches) {
    indexPanel.open = false;
    indexPrompt.focus({ preventScroll: true });
  }
});

function addNextChapter(section, next) {
  const heading = chapterLinks.get(next.id).textContent.trim().replace(/^\d+\s*/u, '');
  const nav = makeElement('div', 'tour-chapter-next');
  const link = makeElement('a', '', `Next chapter · ${heading}`);
  const arrow = makeElement('span', 'arrow');
  arrow.setAttribute('aria-hidden', 'true');
  link.href = `#${next.id}`;
  link.append(arrow);
  nav.append(link);
  section.append(nav);
}

for (let i = 0; i < chapterSections.length - 1; i += 1) {
  addNextChapter(chapterSections[i], chapterSections[i + 1]);
}

function syncIndexLayout() {
  indexPanel.open = !phoneLayout.matches;
}
phoneLayout.addEventListener('change', syncIndexLayout);
syncIndexLayout();

document.addEventListener('click', event => {
  if (phoneLayout.matches && indexPanel.open && !indexPanel.contains(event.target)) indexPanel.open = false;
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  const section = chapterSections.find(candidate => candidate.id === link.hash.slice(1));
  if (!section) return;
  if (index.contains(link) && searchInput.value) {
    searchInput.value = '';
    searchChapters();
  }
  if (phoneLayout.matches) indexPanel.open = false;
  requestAnimationFrame(() => section.querySelector('h2').focus({ preventScroll: true }));
});
indexPanel.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !indexPanel.open || !phoneLayout.matches) return;
  indexPanel.open = false;
  indexPrompt.focus();
});

const dialogTitle = imageDialog.querySelector('h2');
const dialogImage = imageDialog.querySelector('img');
const dialogOriginal = imageDialog.querySelector('a');
const dialogClose = imageDialog.querySelector('[data-close-tour-image]');
let openedFrom;
dialogClose.addEventListener('click', () => imageDialog.close());
imageDialog.addEventListener('click', event => {
  if (event.target !== imageDialog) return;
  const bounds = imageDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
    imageDialog.close();
  }
});
imageDialog.addEventListener('close', () => {
  const focused = document.activeElement;
  if (focused === document.body || imageDialog.contains(focused)) openedFrom?.focus({ preventScroll: true });
  openedFrom = undefined;
});
if (typeof imageDialog.showModal === 'function') {
  for (const link of document.querySelectorAll('a[data-tour-image]')) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      openedFrom = link;
      dialogTitle.textContent = link.closest('section').querySelector('h2').textContent;
      dialogImage.alt = link.querySelector('img').alt;
      dialogImage.src = dialogOriginal.href = link.href;
      imageDialog.showModal();
    });
  }
}

let currentChapter;
let pendingFrame;
function syncCurrentChapter() {
  pendingFrame = undefined;
  const scrolled = scrollY > 10;
  const line = header.getBoundingClientRect().bottom + indexPrompt.getBoundingClientRect().height + 36;
  let nearest;
  for (const section of chapterSections) {
    if (section.getBoundingClientRect().top > line) break;
    nearest = section.id;
  }
  header.toggleAttribute('data-scrolled', scrolled);
  if (currentChapter === nearest) return;
  chapterLinks.get(currentChapter)?.removeAttribute('aria-current');
  const selected = chapterLinks.get(nearest);
  selected?.setAttribute('aria-current', 'location');
  mobileLabel.hidden = !selected;
  mobileLabel.textContent = selected?.textContent.trim().replace(/^\d+\s*/u, '') ?? '';
  currentChapter = nearest;
}

function queueChapterUpdate() {
  pendingFrame ??= requestAnimationFrame(syncCurrentChapter);
}

function openDeepLink() {
  const anchor = location.hash.slice(1);
  const show = deepLinks.get(anchor);
  if (show) requestAnimationFrame(show);
  else if (chapterLinks.has(anchor)) {
    requestAnimationFrame(() => document.getElementById(anchor).scrollIntoView({ block: 'start' }));
  }
  queueChapterUpdate();
}
addEventListener('hashchange', openDeepLink);
addEventListener('scroll', queueChapterUpdate, { passive: true });
addEventListener('resize', queueChapterUpdate);
addEventListener('pageshow', queueChapterUpdate);
openDeepLink();
