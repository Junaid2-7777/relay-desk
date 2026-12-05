// This small bootstrap runs in the head, before the landing page can paint.
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const navigation = performance.getEntriesByType('navigation')[0];
  let seen = false;
  try {
    seen = sessionStorage.getItem('relay-opening-seen') === '1';
    sessionStorage.setItem('relay-opening-seen', '1');
  } catch {
    // History navigation still works when browser storage is unavailable.
  }
  const returning = navigation?.type === 'back_forward' ||
    (navigation?.type !== 'reload' && (seen || (document.referrer && new URL(document.referrer).origin === location.origin)));
  if (location.hash || returning || reduce.matches) return;

  const started = performance.now();
  root.dataset.opening = 'loading';
  let revealTimer;
  let exitTimer;
  const deadline = setTimeout(reveal, 5000);

  function clearCover() {
    const cover = document.getElementById('desk-opening');
    const hadFocus = cover?.contains(document.activeElement);
    clearTimeout(deadline);
    clearTimeout(revealTimer);
    clearTimeout(exitTimer);
    delete root.dataset.opening;
    if (hadFocus) document.getElementById('main')?.focus({ preventScroll: true });
    document.removeEventListener('click', skip);
    document.removeEventListener('keydown', escape);
    document.removeEventListener('desk-ready', ready);
    reduce.removeEventListener('change', clearCover);
    window.removeEventListener('pagehide', clearCover);
    window.removeEventListener('hashchange', clearCover);
  }

  function reveal() {
    if (root.dataset.opening !== 'loading') return;
    if (location.hash || reduce.matches || document.hidden) {
      clearCover();
      return;
    }
    clearTimeout(deadline);
    root.dataset.opening = 'leaving';
    root.setAttribute('data-hero-arrival', '');
    exitTimer = setTimeout(clearCover, 650);
  }

  function ready() {
    // Let a cached visit show one clean title frame before turning the cover.
    revealTimer = setTimeout(reveal, Math.max(0, 680 - (performance.now() - started)));
  }
  function skip(event) {
    if (event.target.closest('[data-opening-skip]')) clearCover();
  }
  function escape(event) {
    if (event.key === 'Escape') clearCover();
  }
  document.addEventListener('desk-ready', ready, { once: true });
  document.addEventListener('click', skip);
  document.addEventListener('keydown', escape);
  reduce.addEventListener('change', clearCover);
  window.addEventListener('pagehide', clearCover);
  window.addEventListener('hashchange', clearCover);
})();
