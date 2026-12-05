import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const site = await realpath(fileURLToPath(new URL('./', import.meta.url)));
const output = join(site, 'dist');
const landingFiles = ['site.mjs', 'lab.mjs'];
const landingStyles = ['site.css', 'evidence.css', 'journey.css', 'lab-motion.css', 'stage.css'];
const practiceFiles = ['demo.mjs', 'demo.json', 'mark.svg', 'wordmark-reversed.svg'];
const walkthroughFiles = ['tour.css', 'tour.mjs'];
const practiceHome = 'href="https://relay-desk-site.vercel.app/"';
const practiceNavigationMarker = '<!-- product-site-navigation -->';
const navigationMarker = '<!-- page-transition-opt-in -->';
// The document can opt in before its external styles finish loading. vercel.json allows this exact style.
const navigationOptIn = '<style>@view-transition{navigation:auto}@media(prefers-reduced-motion:reduce){@view-transition{navigation:none}}</style>';
const practiceNavigation = `<nav class="wrap practice-navigation" aria-label="Product navigation">
      <a class="product-return" href="../">Back to product site</a>
      <a href="../walkthrough/">Walkthrough</a>
    </nav>`;
const tourChaptersMarker = '<!-- tour-chapters -->';
const brandFiles = ['mark.svg', 'wordmark-reversed.svg'];
const assetTypes = new Set(['.avif', '.gif', '.ico', '.jpeg', '.jpg', '.png', '.svg', '.txt', '.webp', '.woff', '.woff2']);
const run = promisify(execFile);

async function entries(path) {
  try {
    return await readdir(path, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function copyAssets(from, to) {
  for (const entry of await entries(from)) {
    assert.match(entry.name, /^[a-z0-9][a-z0-9._-]*$/i, 'Use an ordinary file name for public assets.');
    if (entry.isDirectory()) {
      await copyAssets(join(from, entry.name), join(to, entry.name));
    } else {
      assert.ok(entry.isFile() && assetTypes.has(extname(entry.name).toLowerCase()),
        `Unsupported public asset: ${entry.name}`);
      await mkdir(to, { recursive: true });
      await copyFile(join(from, entry.name), join(to, entry.name));
    }
  }
}

function insertMarkup(template, marker, markup) {
  const parts = template.split(marker);
  assert.equal(parts.length, 2, `Expected one ${marker} marker in the page template.`);
  return parts.join(markup);
}

// Pin the two first-paint blocks in the existing CSP. Normalize checkouts on Windows.
async function openingMarkup() {
  const [stylesheet, script, cover, config] = await Promise.all([
    readFile(join(site, 'opening.css'), 'utf8'), readFile(join(site, 'opening.js'), 'utf8'),
    readFile(join(site, 'opening.html'), 'utf8'), readFile(join(site, '../vercel.json'), 'utf8')
  ]);
  const policy = JSON.parse(config).headers[0].headers.find(entry => entry.key === 'Content-Security-Policy').value;
  const blocks = [stylesheet, script].map(source => source.replaceAll('\r\n', '\n').trim());
  for (const block of blocks) {
    const hash = createHash('sha256').update(block).digest('base64');
    assert.ok(policy.includes(`'sha256-${hash}'`), `Pin the opening block in vercel.json with 'sha256-${hash}'.`);
  }
  return { head: `<style>${blocks[0]}</style>\n  <script>${blocks[1]}</script>`, cover };
}

async function publish(staged, workspace) {
  const previous = join(workspace, 'previous');
  let hasPrevious = false;
  try {
    const actual = await lstat(output);
    assert.ok(actual.isDirectory() && await realpath(output) === output,
      'The site output must be an ordinary directory inside website.');
    await rename(output, previous);
    hasPrevious = true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  try {
    await rename(staged, output);
  } catch (error) {
    if (hasPrevious) await rename(previous, output);
    throw error;
  }
}

async function buildWebsite() {
  const workspace = await mkdtemp(join(site, '.build-'));
  const staged = join(workspace, 'site');
  const replay = join(workspace, 'replay');
  const practice = join(staged, 'practice');
  const sample = join(staged, 'sample');
  const walkthrough = join(staged, 'walkthrough');
  const walkthroughSource = join(site, 'walkthrough');
  const assets = join(staged, 'assets');
  try {
    await Promise.all([assets, practice, sample, walkthrough].map(directory => mkdir(directory, { recursive: true })));
    await run(process.execPath, [fileURLToPath(new URL('../hosted/build.mjs', import.meta.url)), '--output', replay]);
    const [landingTemplate, practicePage, walkthroughTemplate, tourChapters, styles, practiceStyles, navigationStyles] = await Promise.all([
      readFile(join(site, 'index.html'), 'utf8'),
      readFile(join(replay, 'index.html'), 'utf8'),
      readFile(join(walkthroughSource, 'index.html'), 'utf8'),
      readFile(join(walkthroughSource, 'chapters.html'), 'utf8'),
      Promise.all(landingStyles.map(file => readFile(join(site, file), 'utf8'))),
      readFile(join(replay, 'demo.css'), 'utf8'),
      readFile(join(site, 'navigation.css'), 'utf8')
    ]);
    const includeOptIn = (page, heading) => insertMarkup(page, navigationMarker, `${navigationOptIn}
  <link rel="expect" href="#${heading}" blocking="render" media="(prefers-reduced-motion: no-preference)">`);
    const opening = await openingMarkup();
    const landingHead = insertMarkup(landingTemplate, '<!-- opening-bootstrap -->', opening.head);
    const landingPage = includeOptIn(insertMarkup(landingHead, '<!-- opening-cover -->', opening.cover), 'desk-opening');
    const linkedPractice = insertMarkup(includeOptIn(practicePage, 'title'), practiceHome, 'href="../"');
    const walkthroughPage = insertMarkup(includeOptIn(walkthroughTemplate, 'tour-title'), tourChaptersMarker, tourChapters);
    const samplePage = includeOptIn(await readFile(join(site, 'sample', 'index.html'), 'utf8'), 'sample-title');
    await Promise.all([
      ...landingFiles.map(file => copyFile(join(site, file), join(staged, file))),
      writeFile(join(staged, 'index.html'), landingPage),
      writeFile(join(staged, 'site.css'), [...styles, navigationStyles].join('\n')),
      writeFile(join(practice, 'demo.css'), [practiceStyles, navigationStyles].join('\n')),
      ...practiceFiles.map(file => copyFile(join(replay, file), join(practice, file))),
      writeFile(join(sample, 'index.html'), samplePage),
      ...['sample.css', 'sample.mjs'].map(file => copyFile(join(site, 'sample', file), join(sample, file))),
      ...walkthroughFiles.map(file => copyFile(join(walkthroughSource, file), join(walkthrough, file))),
      writeFile(join(practice, 'index.html'), insertMarkup(linkedPractice, practiceNavigationMarker, practiceNavigation)),
      writeFile(join(walkthrough, 'index.html'), walkthroughPage),
      copyAssets(join(site, 'fonts'), join(staged, 'fonts')),
      copyAssets(join(site, 'assets'), assets)
    ]);
    for (const file of brandFiles) {
      await copyFile(new URL(`../docs/brand/${file}`, import.meta.url), join(assets, file));
    }
    await publish(staged, workspace);
  } finally {
    const path = await realpath(workspace);
    const child = relative(site, path);
    assert.ok(child.startsWith('.build-') && !child.includes(sep));
    await rm(path, { recursive: true, force: true });
  }
}

await buildWebsite();
console.log('Built the product site, walkthrough and practice replay in website/dist');
