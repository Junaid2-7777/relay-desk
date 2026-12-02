export function bindPrivateClock(request, onDay) {
  let started = false;
  let checking = false;
  let day;

  async function check() {
    if (document.hidden || checking) return;
    checking = true;
    let reading;
    try {
      reading = await request('/api/private/clock');
    } catch {
      // Keep the last desk date while offline. A later foreground check retries.
      return;
    } finally {
      checking = false;
    }
    if (!document.hidden && reading.today !== day) {
      day = reading.today;
      onDay(reading);
    }
  }

  return function start(initial) {
    if (initial) day = initial.today;
    if (started) return;
    started = true;
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', check);
    window.setInterval(check, 60_000);
    if (!initial) void check();
  };
}
