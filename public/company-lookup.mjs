import { addText } from './household.mjs';

function appendWebsite(container, { domain, website }) {
  const link = addText(container, 'a', domain);
  link.href = website;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
}

export function bindCompanyLookup(request, config, startFollowup) {
  if (!config?.options?.length) return;
  const element = id => document.getElementById(id);
  const search = element('company-search');
  const option = element('company-option');
  const check = element('check-company');
  const status = element('company-status');
  const results = element('company-results');
  const list = element('company-options');
  const confirm = element('confirm-company');
  const lead = element('company-lead');
  const nextStatus = element('company-next-status');
  let candidates = [];
  let selected;
  let lookupVersion = 0;
  let checking = false;

  for (const { id, label } of config.options) addText(option, 'option', label).value = id;
  element('company-scope').textContent = config.mode === 'crustdata'
    ? 'Live via Crustdata. Relay sends the registered public domain for the example you choose.'
    : 'Offline replay of Crustdata company records for these practice examples.';
  element('company-lookup').hidden = false;

  function clearLead() {
    selected = undefined;
    lead.hidden = true;
    nextStatus.textContent = '';
  }

  function clearResults() {
    candidates = [];
    list.replaceChildren();
    results.hidden = true;
    confirm.disabled = true;
    clearLead();
  }

  function setChecking(value) {
    checking = value;
    if (value) check.setAttribute('aria-disabled', 'true');
    else check.removeAttribute('aria-disabled');
  }

  option.addEventListener('change', () => {
    lookupVersion++;
    setChecking(false);
    clearResults();
    status.textContent = '';
  });

  search.addEventListener('submit', async event => {
    event.preventDefault();
    if (!option.value || checking) return;
    const version = ++lookupVersion;
    const optionId = option.value;
    setChecking(true);
    clearResults();
    status.textContent = 'Looking up the company…';
    try {
      const result = await request('/api/practice/company-lookup', { method: 'POST', body: { optionId } });
      if (version !== lookupVersion) return;
      if (result.status === 'no-match') {
        status.textContent = 'No company matched the registered domain. Choose another example.';
        return;
      }
      if (result.status !== 'matched' || result.optionId !== optionId || !result.candidates.length) {
        status.textContent = 'The company lookup is unavailable. Try again.';
        return;
      }
      candidates = result.candidates;
      candidates.forEach((candidate, index) => {
        const item = addText(list, 'li', '');
        const label = addText(item, 'label', candidate.name);
        label.className = 'company-option-label';
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'company-candidate';
        radio.value = String(index);
        label.prepend(radio);
        appendWebsite(item, candidate);
      });
      results.hidden = false;
      status.textContent = candidates.length === 1 ? 'One company record found.' : `${candidates.length} company records found.`;
    } catch (error) {
      if (version === lookupVersion) status.textContent = error.code === 'desk-context-changed'
        ? error.message : 'The company lookup is unavailable. Try again.';
    } finally {
      if (version === lookupVersion) setChecking(false);
    }
  });

  results.addEventListener('change', () => {
    clearLead();
    confirm.disabled = false;
  });

  results.addEventListener('submit', event => {
    event.preventDefault();
    const choice = list.querySelector('input:checked');
    selected = choice && candidates[choice.value];
    if (!selected) return;
    const details = element('company-lead-details');
    details.replaceChildren();
    addText(details, 'strong', selected.name);
    details.append(' · ');
    appendWebsite(details, selected);
    lead.hidden = false;
    element('company-lead-heading').focus();
  });

  element('company-next').addEventListener('click', () => {
    if (!selected) return;
    nextStatus.textContent = '';
    if (!startFollowup(selected)) nextStatus.textContent = 'Finish or clear your current errand before starting this one.';
  });
}
