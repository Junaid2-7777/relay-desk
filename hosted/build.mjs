import assert from 'node:assert/strict';
import { once } from 'node:events';
import { copyFile, mkdir, mkdtemp, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBillFixture } from '../src/bill-fixture.mjs';
import { districtProof, districtSource } from '../src/notice-evidence.mjs';
import { openReceiptFixture } from '../src/receipt-fixture.mjs';
import { mondayRefund, openRefundFixture } from '../src/refund-fixture.mjs';
import { createDeskServer } from '../src/server.mjs';

const args = process.argv.slice(2);
assert.ok(args.length === 0 || (args.length === 2 && args[0] === '--output' && args[1]),
  'Usage: node hosted/build.mjs [--output directory]');
const output = args.length ? resolve(args[1]) : fileURLToPath(new URL('./dist/', import.meta.url));

const time = '2026-11-23T03:30:00.000Z';
const clock = () => new Date(time);
const tmp = await realpath(tmpdir());
const captureDir = await mkdtemp(join(tmp, 'relay-hosted-'));
const staticFiles = ['index.html', 'demo.css', 'demo.mjs', 'vercel.json'];
const outputFiles = [...staticFiles, 'demo.json', 'mark.svg', 'wordmark-reversed.svg'];

async function replay(name, capture) {
  const dataDir = join(captureDir, name);
  const server = createDeskServer({ dataDir, clock, householdMode: true, reset: true, warm: true });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const origin = `http://127.0.0.1:${server.address().port}`;
    let context;
    async function request(path, body, status = 200) {
      const response = await fetch(origin + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { 'Content-Type': 'application/json', ...(context && { 'X-Relay-Desk': context }) },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(5_000)
      });
      assert.equal(response.status, status, path);
      return response.json();
    }
    context = (await request('/api/desk')).deskContext;
    return await capture({ dataDir, request, check: () => request('/api/checkpoint', {}) });
  } finally {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  }
}

function errand(brief, id) {
  const result = brief.errands.find(record => record.id === id);
  assert.ok(result, `Missing practice errand ${id}`);
  return result;
}

function fixture(open, dataDir, apply) {
  const provider = open({ dataDir, clock });
  try {
    apply(provider);
  } finally {
    provider.close();
  }
}

const refundReport = () => replay('refund', async ({ dataDir, request, check }) => {
  const initial = errand(await check(), 'demo-refund');
  assert.equal(initial.status, 'open');
  assert.equal(initial.merchantEvent.type, 'promise');
  const { amountMinor, currency, account, reference } = mondayRefund;
  const row = { amountMinor, currency, account, status: 'posted', direction: 'incoming', postedAt: time };
  fixture(openRefundFixture, dataDir, provider => {
    provider.putCredit({ ...row, id: 'demo-posted-other-return', returnReference: 'another-practice-return' });
  });
  const unrelated = errand(await check(), initial.id);
  const first = await request('/api/fixture/refund');
  assert.equal(unrelated.status, 'open');
  assert.deepEqual(unrelated.evidence, []);
  const wrong = first.credits.find(credit => credit.id === 'demo-posted-other-return');
  assert.notEqual(wrong.returnReference, reference);
  fixture(openRefundFixture, dataDir, provider => {
    provider.putCredit({ ...row, id: 'demo-posted-refund', returnReference: reference });
  });
  const matched = errand(await check(), initial.id);
  const native = await request('/api/fixture/refund');
  const proof = native.credits.find(credit => credit.id === matched.evidence[0]?.reference);
  assert.equal(matched.status, 'verified');
  assert.equal(proof.returnReference, reference);
  assert.equal(proof.amountMinor, amountMinor);
  return {
    checkDate: initial.checkDate, amountMinor, currency, reference,
    wrong: { id: wrong.id, reference: wrong.returnReference },
    evidence: { id: proof.id, postedAt: proof.postedAt }
  };
});

async function billBranch(choice) {
  return replay(`bill-${choice}`, async ({ dataDir, request, check }) => {
    const initial = errand(await check(), 'demo-bill');
    assert.equal(initial.issue, 'bill-review');
    assert.deepEqual((await request('/api/fixture/bill')).attempts, []);
    const terms = {
      amountMinor: initial.invoice.amountMinor, currency: initial.invoice.currency, payee: initial.invoice.payeeLabel,
      invoiceId: initial.invoice.invoiceId, revision: initial.invoice.revision,
      previousAmountMinor: initial.previousInvoice.amountMinor, capMinor: initial.capMinor
    };
    const decision = await request(`/api/errands/${initial.id}/bill-choice`, { choice, revision: initial.revision });
    if (choice === 'defer') {
      const held = errand(await check(), initial.id);
      assert.equal(held.status, 'open');
      assert.equal(held.deferred.revision, terms.revision);
      const native = await request('/api/fixture/bill');
      assert.deepEqual(native.attempts, []);
      assert.deepEqual(native.payments, []);
      return { attempts: native.attempts.length, payments: native.payments.length };
    }
    assert.equal(decision.approval.amountMinor, terms.amountMinor);
    assert.equal(decision.approval.revision, terms.revision);
    assert.equal(decision.approval.payee, initial.invoice.payee);
    assert.equal(decision.capMinor, terms.capMinor);
    const accepted = errand(await check(), initial.id);
    const native = await request('/api/fixture/bill');
    assert.equal(accepted.status, 'accepted');
    assert.equal(native.payments.length, 1);
    assert.deepEqual(native.settlements, []);
    const { paymentRef, invoiceId, revision, payee, amountMinor, currency, acceptedAt } = native.payments[0];
    assert.equal(paymentRef, accepted.payment.paymentRef);
    fixture(openBillFixture, dataDir, provider => {
      provider.putSettlement({ paymentRef, invoiceId, revision, payee, amountMinor, currency, status: 'settled', settledAt: time });
    });
    const settled = errand(await check(), initial.id);
    assert.equal(settled.status, 'verified');
    assert.equal(settled.settlement.paymentRef, paymentRef);
    assert.equal(settled.capMinor, terms.capMinor);
    return { terms, approval: { expiresAt: decision.approval.expiresAt }, paymentRef, acceptedAt, settledAt: settled.settlement.settledAt };
  });
}

const scholarshipReport = () => replay('scholarship', async ({ dataDir, request }) => {
  const notices = [];
  let latest;
  for (const sourceId of ['pib-2317657', 'pib-2330936']) {
    latest = await request('/api/practice/public-notice', { sourceId, mode: 'replay' });
    assert.equal(latest.mode, 'replay');
    assert.equal(latest.status, 'found');
    assert.equal(latest.institute.status, 'found');
    notices.push({ url: latest.url, publishedOn: latest.publishedOn, district: { deadline: latest.deadline, quote: latest.quote },
      institute: { deadline: latest.institute.deadline, quote: latest.institute.quote } });
  }
  assert.equal(notices[0].district.deadline, notices[1].institute.deadline);
  assert.ok(notices[1].district.deadline > notices[0].district.deadline);
  const subject = 'nmmss-204';
  const saved = await request('/api/practice/scholarship-followup', {
    noticeId: latest.id, subject, checkDate: '2026-12-11', requestId: 'f03bf88e-9f22-42bc-8472-ed6b8bc1320f'
  }, 201);
  assert.equal(saved.status, 'open');
  assert.deepEqual(saved.grants, {});
  const allowed = await request(`/api/errands/${saved.id}/household-access`, {
    operation: 'receipt', choice: 'allowed', revision: saved.revision
  });
  const checkReceipt = record => request(`/api/errands/${record.id}/check-receipt`, {
    checkpointId: crypto.randomUUID(), revision: record.revision
  });
  const row = { issuer: districtSource.issuer, ...districtProof, occurredAt: time };
  fixture(openReceiptFixture, dataDir, provider => {
    provider.putReceipt({ ...row, subject: 'nmmss-999', id: 'district-999' });
  });
  const pending = await checkReceipt(allowed);
  assert.equal(pending.status, 'open');
  fixture(openReceiptFixture, dataDir, provider => {
    provider.putReceipt({ ...row, subject, id: 'district-204' });
  });
  const verified = await checkReceipt(pending);
  assert.equal(verified.status, 'verified');
  assert.equal(verified.receiptProof.id, 'district-204');
  assert.equal(verified.publicNotice.id, latest.id);
  return { notices, subject, checkDate: verified.checkDate, wrong: 'nmmss-999', receipt: verified.receiptProof.id };
});

try {
  const refund = await refundReport();
  const bill = await billBranch('approve');
  bill.deferred = await billBranch('defer');
  const scholarship = await scholarshipReport();
  await mkdir(output, { recursive: true });
  assert.ok((await readdir(output, { withFileTypes: true })).every(file => file.isFile() && outputFiles.includes(file.name)),
    'The hosted output contains files outside the demo. Use a clean hosted/dist directory for deployment.');
  await Promise.all([
    ...staticFiles.map(file => copyFile(new URL(`./${file}`, import.meta.url), join(output, file))),
    copyFile(new URL('../docs/brand/wordmark-reversed.svg', import.meta.url), join(output, 'wordmark-reversed.svg')),
    copyFile(new URL('../docs/brand/mark.svg', import.meta.url), join(output, 'mark.svg')),
    writeFile(join(output, 'demo.json'), `${JSON.stringify({ refund, bill, scholarship })}\n`)
  ]);
  console.log(`Built the hosted demo from verified refund, bill and scholarship replays. Output: ${output}`);
} finally {
  const path = await realpath(captureDir);
  const child = relative(tmp, path);
  assert.ok(child.startsWith('relay-hosted-') && !child.includes(sep));
  await rm(path, { recursive: true });
}
