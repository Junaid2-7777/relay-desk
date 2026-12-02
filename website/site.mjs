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
followSectionLink();

const revealTargets = document.querySelectorAll('[data-reveal]');
if (revealTargets.length && 'IntersectionObserver' in window) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const observer = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      target.setAttribute('data-revealed', '');
      observer.unobserve(target);
    }
  }, { rootMargin: '0px 0px -5% 0px' });

  function updateMotionPreference() {
    observer.disconnect();
    if (reducedMotion.matches) {
      document.documentElement.removeAttribute('data-motion');
      return;
    }

    for (const target of revealTargets) {
      if (target.hasAttribute('data-revealed')) continue;
      if (target.getBoundingClientRect().top < window.innerHeight) {
        target.setAttribute('data-revealed', '');
      } else {
        observer.observe(target);
      }
    }
    document.documentElement.setAttribute('data-motion', '');
  }

  reducedMotion.addEventListener('change', updateMotionPreference);
  updateMotionPreference();
}
