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
function syncHeaderOffset() {
  document.documentElement.style.setProperty('--header-offset', `${header.getBoundingClientRect().height}px`);
}
syncHeaderOffset();
if ('ResizeObserver' in window) new ResizeObserver(syncHeaderOffset).observe(header);

const sectionLinks = [...header.querySelectorAll('[data-section-link]')]
  .map(link => ({ link, section: document.getElementById(link.hash.slice(1)) }))
  .filter(({ section }) => section);
let currentLink;
let navigationFrame = 0;

function updateNavigation() {
  navigationFrame = 0;
  const marker = header.getBoundingClientRect().bottom + 28;
  const scrolled = window.scrollY > 12;
  const distance = document.documentElement.scrollHeight - window.innerHeight;
  const amount = distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0;
  progress.style.setProperty('--reading-progress', amount.toFixed(4));
  let nextLink;
  for (const { link, section } of sectionLinks) {
    if (section.getBoundingClientRect().top <= marker) nextLink = link;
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

function followSectionLink() {
  const destination = document.getElementById(window.location.hash.slice(1));
  if (destination) {
    window.requestAnimationFrame(() => {
      if (destination === document.body) window.scrollTo({ top: 0 });
      else destination.scrollIntoView({ block: 'start' });
    });
  }
  queueNavigationUpdate();
}

window.addEventListener('scroll', queueNavigationUpdate, { passive: true });
window.addEventListener('resize', queueNavigationUpdate);
window.addEventListener('pageshow', queueNavigationUpdate);
window.addEventListener('hashchange', followSectionLink);
if ('ResizeObserver' in window) new ResizeObserver(queueNavigationUpdate).observe(document.body);
followSectionLink();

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
