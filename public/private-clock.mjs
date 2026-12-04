import { normalizeTimeZone, practiceTimeZone } from '../shared/evidence-time.mjs';

export function bindPrivateZone(request, onChange) {
  const details = document.getElementById('private-zone');
  const select = document.getElementById('zone-choice');
  const status = document.getElementById('zone-status');
  let savedRevision = -1;
  let selectedRevision = -1;
  let savedZone;

  function show({ timeZone, timeZoneRevision }) {
    if (timeZoneRevision < savedRevision || !timeZone) return;
    details.hidden = false;
    document.getElementById('zone-name').textContent = timeZone.replaceAll('_', ' ');
    if (!select.options.length) {
      const zones = new Set([...(Intl.supportedValuesOf?.('timeZone') ?? []), practiceTimeZone, 'UTC', timeZone]);
      zones.delete('Asia/Calcutta');
      for (const zone of [...zones].sort()) select.add(new Option(zone.replaceAll('_', ' '), zone));
    }
    if (![...select.options].some(option => option.value === timeZone)) select.add(new Option(timeZone, timeZone));
    if (!details.open || savedRevision < 0 || selectedRevision < 0) {
      select.value = timeZone;
      selectedRevision = timeZoneRevision;
    }
    savedRevision = timeZoneRevision;
    savedZone = timeZone;
  }
  details.addEventListener('toggle', () => {
    if (!details.open) {
      select.value = savedZone;
      selectedRevision = savedRevision;
      status.textContent = '';
    }
  });
  document.getElementById('zone-form').addEventListener('submit', async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('button');
    button.disabled = true;
    try {
      const reading = await request('/api/private/time-zone', {
        method: 'POST', body: { timeZone: select.value, previousRevision: selectedRevision }
      });
      selectedRevision = -1;
      onChange(reading);
      details.open = false;
      details.querySelector('summary').focus();
    } catch (error) {
      status.textContent = error.message;
      if (error.status === 409) {
        const current = await request('/api/private/clock').catch(() => null);
        if (current) { selectedRevision = -1; onChange(current); }
      }
    } finally {
      button.disabled = false;
    }
  });
  return {
    show,
    async initialize(brief) {
      if (brief.timeZoneRevision !== 0) return brief;
      const timeZone = normalizeTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone) ?? practiceTimeZone;
      const reading = await request('/api/private/time-zone', { method: 'POST', body: { timeZone, initialize: true } });
      return { ...brief, ...reading };
    }
  };
}

export function bindPrivateClock(request, onDay, onReturn) {
  let started = false;
  let checking = false;
  let pendingReturn = false;
  let day, zoneRevision;

  async function check(event) {
    if (document.hidden) return;
    const returning = Boolean(event && onReturn);
    if (checking) {
      if (returning && checking === 'clock') pendingReturn = true;
      return;
    }
    checking = returning ? 'return' : 'clock';
    let reading;
    try {
      if (returning) {
        await onReturn();
        return;
      }
      reading = await request('/api/private/clock');
    } catch {
      // Keep the last desk date while offline. A later foreground check retries.
      return;
    } finally {
      checking = false;
      if (pendingReturn) { pendingReturn = false; void check(true); }
    }
    if (!document.hidden && (reading.today !== day || reading.timeZoneRevision !== zoneRevision)) {
      day = reading.today;
      zoneRevision = reading.timeZoneRevision;
      onDay(reading);
    }
  }

  return function start(initial) {
    if (initial) { day = initial.today; zoneRevision = initial.timeZoneRevision; }
    if (started) return;
    started = true;
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', check);
    window.setInterval(check, 60_000);
    if (!initial) void check();
  };
}
