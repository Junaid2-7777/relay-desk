import { once } from 'node:events';
import { readFile, realpath } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./dist/', import.meta.url));
const directoryPages = new Set(['/practice', '/sample', '/walkthrough']);
const mimeTypes = new Map([
  ['.avif', 'image/avif'],
  ['.css', 'text/css; charset=utf-8'],
  ['.gif', 'image/gif'],
  ['.html', 'text/html; charset=utf-8'],
  ['.ico', 'image/x-icon'],
  ['.jpeg', 'image/jpeg'],
  ['.jpg', 'image/jpeg'],
  ['.json', 'application/json; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.webp', 'image/webp'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2']
]);

export async function createPreviewServer() {
  let built;
  try {
    built = await realpath(root);
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error('Run node website/build.mjs before previewing the site.', { cause: error });
    throw error;
  }
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const headers = Object.fromEntries(config.headers[0].headers.map(({ key, value }) => [key, value]));
  return createServer(async (request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { ...headers, Allow: 'GET, HEAD' }).end();
      return;
    }
    let url;
    try {
      url = new URL(request.url, 'http://127.0.0.1');
    } catch {
      response.writeHead(400, headers).end();
      return;
    }
    const { pathname, search } = url;
    if (directoryPages.has(pathname)) {
      response.writeHead(308, { ...headers, Location: `${pathname}/${search}` }).end();
      return;
    }
    const directoryPage = pathname.endsWith('/') && directoryPages.has(pathname.slice(0, -1));
    const path = pathname === '/' || directoryPage ? `${pathname}index.html` : pathname;
    const type = mimeTypes.get(extname(path));
    if (!type || !/^\/(?:[a-z0-9][a-z0-9._-]*\/)*[a-z0-9][a-z0-9._-]*$/i.test(path)) {
      response.writeHead(404, headers).end();
      return;
    }
    try {
      const actual = await realpath(resolve(built, `.${path}`));
      if (!actual.startsWith(`${built}${sep}`)) {
        response.writeHead(404, headers).end();
        return;
      }
      const body = await readFile(actual);
      response.writeHead(200, { ...headers, 'Cache-Control': 'no-store', 'Content-Type': type, 'Content-Length': body.length });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch (error) {
      const missing = ['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code);
      response.writeHead(missing ? 404 : 500, headers).end();
    }
  });
}

const path = process.argv[1];
if (path && fileURLToPath(import.meta.url) === await realpath(path)) {
  const args = process.argv.slice(2);
  const port = args.length === 0 ? 4175 : Number(args[1]);
  if (args.length !== 0 && (args.length !== 2 || args[0] !== '--port' || !/^\d+$/.test(args[1]) ||
    !Number.isInteger(port) || port > 65535)) {
    throw new Error('Usage: node website/preview.mjs [--port number]');
  }
  const server = await createPreviewServer();
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  console.log(`Preview Relay Desk at http://127.0.0.1:${server.address().port}/`);
}
