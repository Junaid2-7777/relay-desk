import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { zonedInstant } from '../shared/evidence-time.mjs';
import { maximumPrivateBackupBytes } from '../shared/private-backup.mjs';
import { runBill } from './bill.mjs';
import { openBillFixture } from './bill-fixture.mjs';
import { createCompanyLookup } from './crustdata.mjs';
import { createCyberwaveReaderFromEnv } from './cyberwave.mjs';
import { DeskError, openDesk } from './desk.mjs';
import { openEquipmentEvidence } from './equipment-evidence.mjs';
import { createN8nPlannerFromEnv } from './n8n-planner.mjs';
import { openNoticeEvidence } from './notice-evidence.mjs';
import { createPublicNoticeReader } from './olostep.mjs';
import { openOutboxFixture } from './outbox-fixture.mjs';
import { PrivateRestoreFormatError, validatePrivateSnapshot } from './private-restore-format.mjs';
import { checkReceipt, ReceiptPlanError } from './receipt.mjs';
import { openReceiptFixture, receiptIdentifier } from './receipt-fixture.mjs';
import { createRecordedPlanner } from './recorded-planner.mjs';
import { openRefundFixture } from './refund-fixture.mjs';
import { runVisit } from './visit.mjs';
import { openVisitFixture } from './visit-fixture.mjs';

const assets = new Map([
  ['/', ['../public/index.html', 'text/html']],
  ['/desk.css', ['../public/desk.css', 'text/css']],
  ['/desk.mjs', ['../public/desk.mjs', 'text/javascript']],
  ['/shared/brief-order.mjs', ['../shared/brief-order.mjs', 'text/javascript']],
  ['/shared/bill-terms.mjs', ['../shared/bill-terms.mjs', 'text/javascript']],
  ['/shared/evidence-time.mjs', ['../shared/evidence-time.mjs', 'text/javascript']],
  ['/shared/grant-time.mjs', ['../shared/grant-time.mjs', 'text/javascript']],
  ['/shared/private-portfolio.mjs', ['../shared/private-portfolio.mjs', 'text/javascript']],
  ['/shared/private-backup.mjs', ['../shared/private-backup.mjs', 'text/javascript']],
  ['/private-workspace.mjs', ['../public/private-workspace.mjs', 'text/javascript']],
  ['/household.mjs', ['../public/household.mjs', 'text/javascript']],
  ['/source-checks.mjs', ['../public/source-checks.mjs', 'text/javascript']],
  ['/company-lookup.mjs', ['../public/company-lookup.mjs', 'text/javascript']],
  ['/private-clock.mjs', ['../public/private-clock.mjs', 'text/javascript']],
  ['/private-restore.mjs', ['../public/private-restore.mjs', 'text/javascript']],
  ['/private-delete.mjs', ['../public/private-delete.mjs', 'text/javascript']],
  ['/private-refund.mjs', ['../public/private-refund.mjs', 'text/javascript']],
  ['/shared/private-refund.mjs', ['../shared/private-refund.mjs', 'text/javascript']],
  ['/wordmark.svg', ['../docs/brand/wordmark.svg', 'image/svg+xml']],
  ['/mark.svg', ['../docs/brand/mark.svg', 'image/svg+xml']]
]);
const practiceDirectories = new Map([
  ['recorded-response', '.relay/demo-recorded'],
  ['n8n', '.relay/demo-n8n']
]);
const restorePath = '/api/private/restore';

function send(response, status, content, type = 'application/json') {
  response.writeHead(status, {
    'Content-Type': `${type}; charset=utf-8`,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
  });
  response.end(type === 'application/json' ? JSON.stringify(content) : content);
}

async function jsonBody(request, maximumBytes = 65536) {
  if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw new DeskError('Use a JSON request.', 415);
  }
  const tooLarge = () => new DeskError('This request is too large.', 413);
  if (Number(request.headers['content-length']) > maximumBytes) throw tooLarge();
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maximumBytes) throw tooLarge();
    chunks.push(chunk);
  }
  let value;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, size)));
  } catch {
    throw new DeskError('This request is not valid JSON.');
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new DeskError('Send a JSON object.');
  }
  return value;
}

export function createDeskServer({
  dataDir, clock, fixtureMode = false, householdMode = false, reset = false, warm = true, planner,
  notices, siteReadiness, companyLookup
} = {}) {
  if (planner && !householdMode) throw new TypeError('Use planner proposals in the practice household.');
  if (householdMode) fixtureMode = true;
  const plannerMode = planner?.mode ?? 'fixed-rule';
  function checkPlannerMode(expected, preview) {
    if ((expected !== undefined || (preview && plannerMode === 'n8n')) && expected !== plannerMode) {
      throw new DeskError('The planner changed. Reload the desk to review where your note will go.', 409);
    }
  }
  dataDir ??= resolve(fixtureMode ? (practiceDirectories.get(planner?.mode) ?? '.relay/demo') : '.relay');
  const refundFixture = fixtureMode ? openRefundFixture({ dataDir, clock }) : undefined;
  const household = householdMode ? {
    bill: { fixture: openBillFixture({ dataDir, clock }), run: runBill },
    visit: { fixture: openVisitFixture({ dataDir, clock }), run: runVisit },
    receipt: { fixture: openReceiptFixture({ dataDir, clock }), run: checkReceipt },
    outbox: { fixture: openOutboxFixture({ dataDir, clock }) }
  } : undefined;
  const desk = openDesk({ dataDir, clock, refundFixture, household, planner });
  const noticeEvidence = household ? openNoticeEvidence(dataDir) : undefined;
  const equipmentEvidence = household ? openEquipmentEvidence(dataDir) : undefined;
  const pendingSources = new Map();
  if (household) {
    notices ??= createPublicNoticeReader({ apiKey: '', clock });
    siteReadiness ??= createCyberwaveReaderFromEnv({});
    companyLookup ??= createCompanyLookup({ apiKey: '', clock });
  }
  const equipmentScope = siteReadiness && JSON.stringify([siteReadiness.mode, siteReadiness.cacheScope ?? null]);
  function sourceSession(request) {
    if (!request.headers['x-relay-desk']) throw new DeskError('Open the practice desk before checking sources.', 409);
  }
  async function checkSource(key, read) {
    if (pendingSources.has(key)) return pendingSources.get(key);
    const pending = read().finally(() => pendingSources.delete(key));
    pendingSources.set(key, pending);
    return pending;
  }
  async function checkedBody(request, maximumBytes) {
    const body = await jsonBody(request, maximumBytes);
    desk.checkDeskContext();
    return body;
  }
  function sendPracticeCase(response, record) {
    response.setHeader('X-Relay-Desk-Time', (clock?.() ?? new Date()).toISOString());
    return send(response, 200, record);
  }
  async function serve(request, response) {
    try {
      const { host, origin } = request.headers;
      if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host ?? '') || (origin && origin !== `http://${host}`)) {
        throw new DeskError('Open Relay Desk on this computer.', 403);
      }
      const { pathname } = new URL(request.url, `http://${host}`);
      const { method } = request;
      if (pathname.startsWith('/api/')) desk.checkDeskContext();
      if (method === 'GET' && assets.has(pathname)) {
        const [file, type] = assets.get(pathname);
        return send(response, 200, await readFile(new URL(file, import.meta.url)), type);
      }
      if (method === 'GET' && pathname === '/api/desk') return send(response, 200, desk.readWithContext(desk.brief));
      if (!fixtureMode && method === 'POST' && pathname === '/api/private/search-updates') {
        if (!request.headers['x-relay-desk']) throw new DeskError('Open the private desk before searching your updates.', 409);
        const { query } = await checkedBody(request, 2048);
        return send(response, 200, desk.readWithContext(() => desk.searchPrivateUpdates(query)));
      }
      if (!fixtureMode && method === 'GET' && pathname === '/api/private/clock') {
        if (!request.headers['x-relay-desk']) throw new DeskError('Open the private desk before checking its date.', 409);
        return send(response, 200, desk.readWithContext(desk.clockReading));
      }
      if (!fixtureMode && method === 'POST' && pathname === '/api/private/time-zone') {
        if (!request.headers['x-relay-desk']) throw new DeskError('Open the private desk before changing its time zone.', 409);
        return send(response, 200, desk.setPrivateTimeZone(await checkedBody(request, 1024)));
      }
      if (!fixtureMode && method === 'GET' && pathname === '/api/private/export') {
        if (!request.headers['x-relay-desk']) throw new DeskError('Open the private desk before downloading your errands.', 409);
        const snapshot = desk.privateExport();
        const filename = `relay-desk-private-${snapshot.exportedAt.slice(0, 10)}.json`;
        response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        return send(response, 200, snapshot);
      }
      if (!fixtureMode && method === 'POST' && (pathname === restorePath || pathname === `${restorePath}/preview`)) {
        if (!request.headers['x-relay-desk']) throw new DeskError('Open the private desk before restoring a backup.', 409);
        const applying = pathname === restorePath;
        const token = request.headers['x-relay-restore'];
        if (applying && !/^[a-f0-9]{64}$/u.test(token ?? '')) {
          throw new DeskError('Preview this backup before restoring it.', 409, 'private-restore-conflict');
        }
        const snapshot = validatePrivateSnapshot(await checkedBody(request, maximumPrivateBackupBytes));
        return send(response, 200, applying ? desk.applyPrivateRestore(snapshot, token) : desk.previewPrivateRestore(snapshot));
      }
      if (method === 'GET' && pathname === '/api/inspect') return send(response, 200, desk.readWithContext(desk.inspect));
      if (household && pathname === '/api/practice/sources' && method === 'GET') {
        sourceSession(request);
        return send(response, 200, {
          notices: { mode: notices.mode, sources: notices.sources,
            ...desk.readWithContext(() => noticeEvidence.history(desk.deskContext(), notices.mode, notices.sources)) },
          siteReadiness: { mode: siteReadiness.mode,
            ...desk.readWithContext(() => equipmentEvidence.current(desk.deskContext(), equipmentScope)) },
          companyLookup: { mode: companyLookup.mode, options: companyLookup.options }
        });
      }
      if (household && pathname === '/api/practice/company-lookup' && method === 'POST') {
        sourceSession(request);
        const body = await checkedBody(request, 1024);
        if (Object.keys(body).length !== 1 || !companyLookup.options.some(option => option.id === body.optionId)) {
          throw new DeskError('Choose one of the listed practice companies.', 400);
        }
        const context = desk.deskContext();
        const result = await checkSource(`company-lookup:${context}:${body.optionId}`, () => companyLookup.check(body.optionId));
        return send(response, 200, desk.readWithContext(() => result));
      }
      if (household && pathname === '/api/practice/public-notice' && method === 'POST') {
        sourceSession(request);
        const { sourceId, mode, ...unexpected } = await checkedBody(request);
        const source = notices.sources.find(edition => edition.id === sourceId);
        if (Object.keys(unexpected).length || !source) {
          throw new DeskError('Choose one of the registered Ministry notices.', 400);
        }
        if (mode !== undefined && mode !== 'replay' && mode !== 'olostep') {
          throw new DeskError('Choose a supported public notice mode.', 400);
        }
        if (mode !== notices.mode) {
          throw new DeskError('The public notice mode changed. Reload the desk before checking the notices.',
            409, 'notice-mode-changed');
        }
        const context = desk.deskContext();
        const snapshot = await checkSource(`public-notice:${context}:${source.id}`, async () => {
          let result;
          try {
            result = await notices.check(source.id);
          } catch (error) {
            const status = error?.status;
            if (notices.mode !== 'olostep' || (status !== 502 && status !== 504)) throw error;
            const { id: sourceId, title, issuer, publishedOn, url } = source;
            desk.readWithContext(() => noticeEvidence.record(context, {
              sourceId, title, issuer, publishedOn, url, mode: notices.mode,
              checkedAt: (clock?.() ?? new Date()).toISOString(),
              stage: 'district', status: 'unavailable', deadline: null, quote: null
            }));
            throw new DeskError(status === 504 ? 'Olostep timed out.' : 'Olostep could not retrieve this notice.',
              status, 'public-notice-unavailable');
          }
          return desk.readWithContext(() => noticeEvidence.record(context, result));
        });
        desk.checkDeskContext();
        return send(response, 200, snapshot);
      }
      if (household && pathname === '/api/practice/scholarship-followup' && method === 'POST') {
        sourceSession(request);
        const { noticeId, subject, checkDate, requestId, ...unexpected } = await checkedBody(request);
        if (Object.keys(unexpected).length || typeof noticeId !== 'string' || !/^[\da-f]{64}$/u.test(noticeId) ||
            !checkDate || !requestId) throw new DeskError('Choose a checked notice, an application reference and your next check date.');
        const latestEdition = notices.sources.reduce((a, b) => a.publishedOn > b.publishedOn ? a : b);
        const context = desk.deskContext();
        const evidence = noticeEvidence.find(context, notices.mode, noticeId);
        if (evidence?.sourceId !== latestEdition.id || evidence.status !== 'found') {
          throw new DeskError('Check the newer Ministry notice before saving this follow-up.', 409);
        }
        const districtSubject = receiptIdentifier(subject, 'a practice application reference');
        function confirmNotice() {
          const current = noticeEvidence.latest(context, notices.mode, latestEdition.id);
          if (current?.status !== 'found' || current.deadline !== evidence.deadline || current.quote !== evidence.quote) {
            throw new DeskError('A newer check changed the evidence. Compare the notices again before saving.',
              409, 'notice-evidence-changed');
          }
        }
        return send(response, 201, desk.save({
          requestId, checkDate,
          note: `Practice NMMSS application ${districtSubject}`,
          goal: 'Check whether the district verified my scholarship application'
        }, { publicNotice: evidence, confirmNotice, districtSubject }));
      }
      if (household && pathname === '/api/errands/demo-visit/equipment-connection' && method === 'POST') {
        sourceSession(request);
        const body = await checkedBody(request);
        if (Object.keys(body).length) throw new DeskError('Only the practice equipment can be checked.');
        const visit = () => desk.brief().errands.find(errand => errand.id === 'demo-visit');
        const context = desk.deskContext();
        const record = desk.readWithContext(visit);
        if (!record || record.status === 'stopped') throw new DeskError('Resume the practice visit before checking the site.', 409);
        const result = await checkSource(`equipment-connection:${context}`, () => siteReadiness.check());
        return send(response, 200, desk.readWithContext(() => {
          const currentVisit = visit();
          if (!currentVisit || currentVisit.status === 'stopped') {
            throw new DeskError('The practice visit was stopped during the check.', 409);
          }
          const { latest, ...history } = equipmentEvidence.record(context, equipmentScope, result);
          return { ...latest, ...history };
        }));
      }
      if (method === 'GET' && pathname === '/api/fixture/refund' && refundFixture) {
        return send(response, 200, desk.readWithContext(refundFixture.inspect));
      }
      if (household && method === 'GET') {
        const provider = /^\/api\/fixture\/(visit|bill|receipt|outbox)$/.exec(pathname);
        if (provider) return send(response, 200, desk.readWithContext(household[provider[1]].fixture.inspect));
      }
      if (household && method === 'POST' && pathname === '/api/checkpoint') {
        const { checkpointId } = await checkedBody(request);
        return send(response, 200, desk.checkpoint(checkpointId));
      }
      if (method === 'POST' && pathname === '/api/errands/preview') {
        const { note, plannerMode: expected } = await checkedBody(request);
        checkPlannerMode(expected, true);
        const preview = await desk.preview(note);
        desk.checkDeskContext();
        return send(response, 200, preview);
      }
      if (method === 'POST' && pathname === '/api/errands') {
        const body = await checkedBody(request);
        checkPlannerMode(body.plannerMode, false);
        return send(response, 201, desk.save(body));
      }
      const errand = /^\/api\/errands\/([\w-]+)(?:\/(draft|local-draft|updates|resolution|delete-preview|reported-credit))?$/.exec(pathname);
      if (!fixtureMode && errand?.[2] === 'reported-credit' && method === 'POST') {
        if (!request.headers['x-relay-desk']) throw new DeskError('Open the private desk before recording a credit.', 409);
        return send(response, 200, desk.recordPrivateCredit(errand[1], await checkedBody(request)));
      }
      if (!fixtureMode && errand && ((method === 'GET' && errand[2] === 'delete-preview') || (method === 'DELETE' && !errand[2]))) {
        if (!request.headers['x-relay-desk']) throw new DeskError('Open the private desk before deleting an errand.', 409);
        const result = method === 'GET' ? desk.previewDeletion(errand[1]) : desk.deleteErrand(errand[1], (await checkedBody(request)).token);
        return send(response, 200, result);
      }
      if (errand && method === 'PUT' && !errand[2]) return send(response, 200, desk.edit(errand[1], await checkedBody(request)));
      if (errand && method === 'POST' && errand[2] === 'draft') return send(response, 200, desk.readWithContext(() => desk.draft(errand[1])));
      if (!fixtureMode && errand?.[2] === 'resolution' && method === 'POST') {
        return send(response, 200, desk.resolution(errand[1], await checkedBody(request)));
      }
      if (errand && method === 'PUT' && errand[2] === 'local-draft') {
        return send(response, 200, desk.saveLocalDraft(errand[1], await checkedBody(request)));
      }
      if (!fixtureMode && errand?.[2] === 'local-draft' && method === 'DELETE') {
        if (!request.headers['x-relay-desk']) throw new DeskError('Open the private desk before removing its draft.', 409);
        return send(response, 200, desk.removeLocalDraft(errand[1], await checkedBody(request)));
      }
      if (!fixtureMode && errand?.[2] === 'updates') {
        if (method === 'GET') return send(response, 200, desk.readWithContext(() => desk.updates(errand[1])));
        if (method === 'POST') return send(response, 201, desk.addUpdate(errand[1], await checkedBody(request)));
      }
      const followup = /^\/api\/errands\/([\w-]+)\/queue-followup$/.exec(pathname);
      if (household && followup && method === 'POST') {
        return send(response, 200, desk.queueFollowup(followup[1], await checkedBody(request)));
      }
      const tracking = /^\/api\/errands\/([\w-]+)\/tracking$/.exec(pathname);
      if (tracking && method === 'POST') return send(response, 200, desk.tracking(tracking[1], await checkedBody(request)));
      const refund = /^\/api\/errands\/([\w-]+)\/(refund-access|check-refund)$/.exec(pathname);
      if (refundFixture && refund && method === 'POST') {
        const [, id, action] = refund;
        const body = await checkedBody(request);
        return sendPracticeCase(response, action === 'refund-access' ? desk.refundAccess(id, body) : desk.checkRefund(id, body.checkpointId));
      }
      const receipt = /^\/api\/errands\/([\w-]+)\/check-receipt$/.exec(pathname);
      if (household && receipt && method === 'POST') {
        const { checkpointId, revision, ...unexpected } = await checkedBody(request);
        if (Object.keys(unexpected).length) throw new DeskError('Check one saved issuer record.');
        return sendPracticeCase(response, desk.checkReceipt(receipt[1], checkpointId, revision));
      }
      const decision = /^\/api\/errands\/([\w-]+)\/(household-access|bill-choice|check-bill|visit-choice|setup)$/.exec(pathname);
      if (household && decision && method === 'POST') {
        const [, id, action] = decision;
        const body = await checkedBody(request);
        if (action === 'check-bill') return sendPracticeCase(response, desk.checkBill(id, body.revision));
        if (action === 'setup') return sendPracticeCase(response, desk.setup(id, body));
        if (action === 'visit-choice') return sendPracticeCase(response, desk.visitChoice(id, body));
        return sendPracticeCase(response, action === 'bill-choice' ? desk.billChoice(id, body) : desk.householdAccess(id, body));
      }
      throw new DeskError('This page could not be found.', 404);
    } catch (error) {
      const status = error instanceof ReceiptPlanError ? 400 : error.status;
      if (!status) console.error(error);
      if (status === 413) response.setHeader('Connection', 'close');
      send(response, status ?? 500, {
        error: status ? error.message : 'Relay Desk could not finish this request.',
        ...((error instanceof DeskError || error instanceof PrivateRestoreFormatError) && error.code ? { code: error.code } : {})
      });
    }
  }
  const server = createServer((request, response) =>
    desk.withDeskContext(request.headers['x-relay-desk'], () => serve(request, response)));
  if (reset && refundFixture) {
    server.once('listening', () => {
      try {
        desk.resetPractice(warm, () => {
          refundFixture.reset();
          if (household) {
            household.bill.fixture.reset();
            household.visit.fixture.reset();
            household.receipt.fixture.reset();
            household.outbox.fixture.reset();
          }
        });
      } catch (error) {
        server.close();
        server.emit('error', error);
      }
    });
  }
  server.once('close', () => {
    desk.close();
    noticeEvidence?.close();
    equipmentEvidence?.close();
    refundFixture?.close();
    household?.bill.fixture.close();
    household?.visit.fixture.close();
    household?.receipt.fixture.close();
    household?.outbox.fixture.close();
  });
  return server;
}

async function startCli(args) {
  if (args.includes('--help') || args.includes('-h')) {
    console.log('Use npm start for the private desk, npm run demo to reopen practice, or npm run reset to start a fresh practice household.');
    console.log('Add -- --cold to reset with no grants. Choose --recorded or --n8n for an alternate practice planner.');
    console.log('Use npm run demo:sources to load the optional source settings from .env.');
    return;
  }
  const known = ['--fixture', '--reset', '--cold', '--recorded', '--n8n', '--sources'];
  if (args.some(arg => !known.includes(arg))) throw new Error('Unknown desk option. Use npm start -- --help to see the available modes.');
  const fixtureMode = args.includes('--fixture');
  const reset = args.includes('--reset');
  const cold = args.includes('--cold');
  const recorded = args.includes('--recorded');
  const n8n = args.includes('--n8n');
  const sources = args.includes('--sources');
  if (cold && (!reset || !fixtureMode)) throw new Error('Use npm run reset -- --cold to start a practice household with no grants.');
  if (reset && !fixtureMode) throw new Error('Use npm run reset to reset the practice household.');
  if ((recorded || n8n || sources) && !fixtureMode) throw new Error('Use --recorded, --n8n or --sources with the practice household.');
  if (recorded && n8n) throw new Error('Choose one practice planner mode.');
  const portValue = process.env.RELAY_PORT ?? '4173';
  if (!/^\d+$/u.test(portValue) || Number(portValue) > 65535) throw new Error('Set RELAY_PORT to a whole number from 0 to 65535.');
  const dataDir = process.env.RELAY_DATA_DIR;
  const fixedTime = process.env.RELAY_CLOCK ?? (fixtureMode ? '2026-11-23T09:00:00+05:30' : undefined);
  let clock;
  if (fixedTime !== undefined) {
    const instant = zonedInstant(fixedTime);
    if (!Number.isFinite(instant)) throw new Error('Set RELAY_CLOCK to a valid ISO timestamp with an explicit offset.');
    clock = () => new Date(instant);
  }
  let planner;
  if (recorded) {
    const { cases } = JSON.parse(await readFile(new URL('../fixtures/planner-rehearsal.json', import.meta.url), 'utf8'));
    planner = createRecordedPlanner(cases.map(({ note, recordedProposal }) => ({ note, recordedProposal })));
  } else if (n8n) {
    planner = createN8nPlannerFromEnv();
  }
  const server = createDeskServer({
    dataDir, clock, fixtureMode, householdMode: fixtureMode, reset, warm: !cold, planner,
    ...(sources && {
      notices: createPublicNoticeReader(),
      siteReadiness: createCyberwaveReaderFromEnv(),
      companyLookup: createCompanyLookup()
    })
  });
  server.listen(Number(portValue), '127.0.0.1', () => {
    console.log(`Relay Desk is open at http://127.0.0.1:${server.address().port}`);
  });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await startCli(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
