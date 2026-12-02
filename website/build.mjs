import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const site = await realpath(fileURLToPath(new URL('./', import.meta.url)));
const output = join(site, 'dist');
const landingFiles = ['index.html', 'site.css', 'site.mjs', 'lab.mjs', 'vercel.json'];
const practiceFiles = ['demo.css', 'demo.mjs', 'demo.json', 'mark.svg', 'wordmark-reversed.svg'];
const practiceNavigationMarker = '<!-- product-site-navigation -->';
const practiceNavigation = '<div class="wrap"><a class="product-return" href="../">Back to product site</a></div>';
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
  const assets = join(staged, 'assets');
  try {
    await Promise.all([mkdir(assets, { recursive: true }), mkdir(practice, { recursive: true })]);
    await run(process.execPath, [fileURLToPath(new URL('../hosted/build.mjs', import.meta.url)), '--output', replay]);
    const practicePage = await readFile(join(replay, 'index.html'), 'utf8');
    const practicePageParts = practicePage.split(practiceNavigationMarker);
    assert.equal(practicePageParts.length, 2, 'The practice page must have one product navigation marker.');
    await Promise.all([
      ...landingFiles.map(file => copyFile(join(site, file), join(staged, file))),
      ...practiceFiles.map(file => copyFile(join(replay, file), join(practice, file))),
      writeFile(join(practice, 'index.html'), practicePageParts.join(practiceNavigation)),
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
console.log('Built the product site and its practice replay in website/dist');
