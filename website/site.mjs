import { practiceReady } from './lab.mjs';

const setupCopy = document.querySelector('[data-copy-setup]');
const commands = document.querySelector('[data-setup-commands]');
const copyLabel = document.querySelector('[data-copy-label]');
const copyStatus = document.querySelector('[data-copy-status]');
let restoreCopyLabel;

setupCopy.hidden = false;
setupCopy.addEventListener('click', async () => {
  window.clearTimeout(restoreCopyLabel);
  try {
    await navigator.clipboard.writeText(commands.textContent.trim());
    copyLabel.textContent = 'Copied';
    copyStatus.textContent = 'Setup commands copied.';
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(commands);
    selection.removeAllRanges();
    selection.addRange(range);
    copyLabel.textContent = 'Selected';
    copyStatus.textContent = 'Setup commands selected. Use your usual copy shortcut.';
  }
  restoreCopyLabel = window.setTimeout(() => {
    copyLabel.textContent = 'Copy commands';
    copyStatus.textContent = '';
  }, 2700);
});

for (const link of document.querySelectorAll('[data-open-case]')) {
  link.addEventListener('click', () => {
    document.querySelector(`[data-lab-tab="${link.dataset.openCase}"]`)?.click();
  });
}

const header = document.querySelector('.site-header');
const progress = header.querySelector('.reading-progress');
const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
const hasScrollTimeline = CSS.supports('animation-timeline: scroll(root block)');
const menuToggle = header.querySelector('.menu-toggle');
const menu = header.querySelector('#site-menu');
const compactHeader = window.matchMedia('(max-width: 700px)');

function setMenu(open) {
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  header.toggleAttribute('data-menu-open', open);
  // Fragment links use the collapsed header height during their default click action.
  syncHeaderOffset();
}

menuToggle.hidden = false;
header.setAttribute('data-menu-ready', '');
menuToggle.addEventListener('click', () => {
  const opening = !header.hasAttribute('data-menu-open');
  setMenu(opening);
  if (opening) menu.querySelector('a').focus();
});
menu.addEventListener('click', event => {
  if (event.target.closest('a')) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !header.hasAttribute('data-menu-open')) return;
  setMenu(false);
  menuToggle.focus();
});
header.addEventListener('focusout', event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});
document.addEventListener('pointerdown', event => {
  if (header.hasAttribute('data-menu-open') && !header.contains(event.target)) setMenu(false);
});
compactHeader.addEventListener('change', () => setMenu(false));

const studies = {
  refund: {
    title: 'The paper trail',
    label: 'Try the refund case'
  },
  bill: {
    title: 'A change in terms',
    label: 'Try the bill case'
  },
  scholarship: {
    title: 'The next checkpoint',
    label: 'Try the scholarship case'
  }
};
const studyIndex = document.querySelector('.study-index');
const studyButtons = [...studyIndex.querySelectorAll('[data-study]')];
const plates = [...document.querySelectorAll('[data-plate]')];
const caseLink = document.querySelector('#study-case-link');
const caseLabel = caseLink.querySelector('[data-case-label]');
const studyTitle = document.querySelector('[data-study-title]');
const studyCount = document.querySelector('[data-study-count]');

for (const [index, button] of studyButtons.entries()) {
  button.addEventListener('click', async () => {
    const key = button.dataset.study;
    if (key === caseLink.dataset.openCase) return;
    const study = studies[key];
    for (const other of studyButtons) other.setAttribute('aria-pressed', String(other === button));
    caseLink.dataset.openCase = key;
    caseLabel.textContent = study.label;
    const picture = plates.find(plate => plate.dataset.plate === key);
    const image = picture.querySelector('img');
    try {
      await image.decode();
    } catch {
      if (caseLink.dataset.openCase === key) studyTitle.textContent = 'Artwork unavailable';
      return;
    }
    if (caseLink.dataset.openCase !== key) return;
    for (const plate of plates) plate.setAttribute('aria-hidden', String(plate !== picture));
    studyTitle.textContent = study.title;
    studyCount.textContent = `Fig. ${String(index + 1).padStart(2, '0')}`;
  });
}
studyIndex.hidden = false;

function syncHeaderOffset() {
  const offset = header.getBoundingClientRect().height;
  document.documentElement.style.setProperty('--header-offset', `${offset}px`);
  const y = window.scrollY;
  for (const entry of sectionLinks) {
    const gap = Number.parseFloat(getComputedStyle(entry.section).scrollMarginBlockStart) || 0;
    entry.start = y + entry.section.getBoundingClientRect().top - offset - gap - 2;
  }
  scrollDistance = document.documentElement.scrollHeight - window.innerHeight;
  queueNavigationUpdate();
}

const sectionLinks = [...header.querySelectorAll('[data-section-link]')]
  .map(link => ({ link, section: document.getElementById(link.hash.slice(1)) }))
  .filter(({ section }) => section);
let currentLink;
let navigationFrame = 0;
let scrollDistance = 0;

function updateNavigation() {
  navigationFrame = 0;
  const y = window.scrollY;
  const scrolled = y > 12;
  if (!hasScrollTimeline || !motion.matches) {
    const amount = scrollDistance > 0 ? Math.min(1, Math.max(0, y / scrollDistance)) : 0;
    progress.style.setProperty('--reading-progress', amount.toFixed(4));
  }
  let nextLink;
  for (const { link, start } of sectionLinks) {
    if (y >= start) nextLink = link;
  }
  if (scrolled && y >= scrollDistance - 1) {
    nextLink = sectionLinks.at(-1)?.link;
  }

  header.toggleAttribute('data-scrolled', scrolled);
  if (nextLink === currentLink) return;
  currentLink?.removeAttribute('aria-current');
  nextLink?.setAttribute('aria-current', 'location');
  currentLink = nextLink;
}

function queueNavigationUpdate() {
  if (!navigationFrame) navigationFrame = window.requestAnimationFrame(updateNavigation);
}

window.addEventListener('scroll', queueNavigationUpdate, { passive: true });
window.addEventListener('resize', syncHeaderOffset);
window.addEventListener('pageshow', syncHeaderOffset);
window.addEventListener('hashchange', queueNavigationUpdate);
motion.addEventListener('change', queueNavigationUpdate);
if ('ResizeObserver' in window) {
  const layout = new ResizeObserver(syncHeaderOffset);
  layout.observe(header);
  layout.observe(document.body);
  for (const section of document.querySelectorAll('main > section')) layout.observe(section);
}
syncHeaderOffset();

const enterTargets = [...document.querySelectorAll('[data-reveal], [data-enter]')];
if (enterTargets.length && 'IntersectionObserver' in window) {
  function reveal(target) {
    if (target.hasAttribute('data-reveal')) target.setAttribute('data-revealed', '');
    if (target.hasAttribute('data-enter')) target.setAttribute('data-entered', '');
  }

  const observer = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      reveal(target);
      observer.unobserve(target);
    }
  }, { rootMargin: '0px 0px -5% 0px' });

  function updateMotionPreference() {
    observer.disconnect();
    if (!motion.matches) {
      document.documentElement.removeAttribute('data-motion');
      return;
    }

    for (const target of enterTargets) {
      if (target.hasAttribute('data-revealed') || target.hasAttribute('data-entered')) continue;
      if (target.getBoundingClientRect().top < window.innerHeight) reveal(target);
      else observer.observe(target);
    }
    document.documentElement.setAttribute('data-motion', '');
  }

  motion.addEventListener('change', updateMotionPreference);
  updateMotionPreference();
}

async function prepareOpening() {
  const root = document.documentElement;
  if (root.dataset.opening !== 'loading') return;
  const count = document.querySelector('[data-opening-count]');
  const jacket = new Image();
  jacket.src = matchMedia('(max-width: 550px)').matches ? './assets/carbon-cover-small.webp' : './assets/carbon-cover.webp';
  const fonts = ['1em "Instrument Serif"', 'italic 1em "Instrument Serif"',
    '1em "Atkinson Hyperlegible Next"', '700 1em "Barlow Semi Condensed"'];
  const pageLoaded = document.readyState === 'complete' ? Promise.resolve() :
    new Promise(resolve => window.addEventListener('load', resolve, { once: true }));
  const work = [
    ...Array.from(document.images, image => image.decode()), jacket.decode(),
    ...fonts.map(font => document.fonts.load(font)), practiceReady, pageLoaded
  ];
  let settled = 0;
  function advance() {
    if (root.dataset.opening !== 'loading') return;
    const fraction = ++settled / work.length;
    root.style.setProperty('--opening-progress', String(fraction));
    count.textContent = String(Math.round(fraction * 100));
  }
  await Promise.all(work.map(task => task.then(advance, advance)));
  if (root.dataset.opening === 'loading') document.dispatchEvent(new Event('desk-ready'));
}
prepareOpening();

const stage = document.querySelector('.demo-stage');
const precisePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
let lightingFrame = 0;
let pointerX;
let pointerY;

function lightStage() {
  lightingFrame = 0;
  const bounds = stage.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const x = Math.min(1, Math.max(0, (pointerX - bounds.left) / bounds.width));
  const y = Math.min(1, Math.max(0, (pointerY - bounds.top) / bounds.height));
  stage.style.setProperty('--light-x', `${(x * 100).toFixed(1)}%`);
  stage.style.setProperty('--light-y', `${(y * 100).toFixed(1)}%`);
  stage.style.setProperty('--photo-x', `${((.5 - x) * 10).toFixed(1)}px`);
  stage.style.setProperty('--photo-y', `${((.5 - y) * 8).toFixed(1)}px`);
  stage.setAttribute('data-lit', '');
}

function resetStageLight() {
  cancelAnimationFrame(lightingFrame);
  lightingFrame = 0;
  stage.removeAttribute('data-lit');
}

stage.addEventListener('pointermove', event => {
  if (!motion.matches || !precisePointer.matches || event.pointerType !== 'mouse') return;
  pointerX = event.clientX;
  pointerY = event.clientY;
  if (!lightingFrame) lightingFrame = requestAnimationFrame(lightStage);
}, { passive: true });
stage.addEventListener('pointerleave', resetStageLight);
motion.addEventListener('change', resetStageLight);
precisePointer.addEventListener('change', resetStageLight);
