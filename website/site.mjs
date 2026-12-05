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
    label: 'Try the refund case',
    alt: 'Layers of ivory and violet paper curl into a continuous ribbon.'
  },
  bill: {
    title: 'A change in terms',
    label: 'Try the bill case',
    alt: 'Two pleated paper fans overlap in ivory, lilac and peach.'
  },
  scholarship: {
    title: 'The next checkpoint',
    label: 'Try the scholarship case',
    alt: 'A strip of ivory paper rises over three steps of lilac carbon paper.'
  }
};
const studyIndex = document.querySelector('.study-index');
const studyButtons = [...studyIndex.querySelectorAll('[data-study]')];
const art = document.querySelector('.hero-art img');
const mobileArt = document.querySelector('.hero-art source');
const caseLink = document.querySelector('#study-case-link');
const caseLabel = caseLink.querySelector('[data-case-label]');
const studyTitle = document.querySelector('[data-study-title]');
const studyCount = document.querySelector('[data-study-count]');

for (const [index, button] of studyButtons.entries()) {
  button.addEventListener('click', () => {
    const key = button.dataset.study;
    if (key === caseLink.dataset.openCase) return;
    const study = studies[key];
    for (const other of studyButtons) other.setAttribute('aria-pressed', String(other === button));
    caseLink.dataset.openCase = key;
    caseLabel.textContent = study.label;
    studyTitle.textContent = study.title;
    studyCount.textContent = `Fig. ${String(index + 1).padStart(2, '0')}`;
    art.alt = study.alt;
    mobileArt.srcset = `./assets/case-${key}-small.webp`;
    art.src = `./assets/case-${key}.webp`;
  });
}
art.addEventListener('load', () => {
  if (!motion.matches || !studyIndex.contains(document.activeElement)) return;
  art.animate([{ opacity: .7, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }],
    { duration: 400, easing: 'ease-out' });
});
studyIndex.hidden = false;

function syncHeaderOffset() {
  document.documentElement.style.setProperty('--header-offset', `${header.getBoundingClientRect().height}px`);
  queueNavigationUpdate();
}

const sectionLinks = [...header.querySelectorAll('[data-section-link]')]
  .map(link => ({ link, section: document.getElementById(link.hash.slice(1)) }))
  .filter(({ section }) => section);
let currentLink;
let navigationFrame = 0;

function updateNavigation() {
  navigationFrame = 0;
  const headerBottom = header.getBoundingClientRect().bottom;
  const scrolled = window.scrollY > 12;
  const distance = document.documentElement.scrollHeight - window.innerHeight;
  const amount = distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0;
  progress.style.setProperty('--reading-progress', amount.toFixed(4));
  let nextLink;
  for (const { link, section } of sectionLinks) {
    const gap = Number.parseFloat(getComputedStyle(section).scrollMarginBlockStart) || 0;
    if (section.getBoundingClientRect().top <= headerBottom + gap + 2) nextLink = link;
  }
  if (scrolled && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1) {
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
window.addEventListener('resize', queueNavigationUpdate);
window.addEventListener('pageshow', queueNavigationUpdate);
window.addEventListener('hashchange', queueNavigationUpdate);
if ('ResizeObserver' in window) {
  new ResizeObserver(syncHeaderOffset).observe(header);
  new ResizeObserver(queueNavigationUpdate).observe(document.body);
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

const initialNavigation = performance.getEntriesByType('navigation')[0];
if (motion.matches && window.scrollY < 24 && !window.location.hash && initialNavigation?.type !== 'back_forward') {
  document.documentElement.setAttribute('data-hero-arrival', '');
}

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
