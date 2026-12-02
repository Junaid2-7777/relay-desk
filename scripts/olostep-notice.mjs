import { createPublicNoticeReader } from '../src/olostep.mjs';

const args = process.argv.slice(2);
const live = args.includes('--live');
const requested = args.filter(value => value !== '--live');
try {
  if (args.length !== requested.length + Number(live) || requested.length > 1 || requested[0]?.startsWith('-')) {
    throw new Error('Use node scripts/olostep-notice.mjs [--live] [pib-2317657|pib-2330936].');
  }
  if (live && !process.env.OLOSTEP_API_KEY) throw new Error('Set OLOSTEP_API_KEY to check a live notice.');
  const reader = createPublicNoticeReader({ apiKey: live ? process.env.OLOSTEP_API_KEY : '' });
  const result = await reader.check(requested[0] ?? 'pib-2330936');
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== 'found') process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
