// Static file server for local preview.
//   node tools/serve.mjs [port]                    the working folder, as you edit it (npm run serve)
//   node tools/serve.mjs [port] --dir dist         the built site (npm run preview), served as the host does:
//                                                  with the headers of dist/_headers (the CSP included),
//                                                  the redirects of dist/_redirects and dist/404.html
// Bound to 127.0.0.1. Paths that leave the folder, and dot files (.env, .git), are refused.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const top = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const dirAt = args.indexOf('--dir');
const root = dirAt >= 0 ? resolve(top, args[dirAt + 1]) : top;
const port = Number(args.find((a, i) => /^\d+$/.test(a) && (dirAt < 0 || i !== dirAt + 1)) || 4173);
const built = dirAt >= 0;
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ktx2': 'image/ktx2', '.hdr': 'application/octet-stream', '.pdf': 'application/pdf',
  '.exr': 'application/octet-stream', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.bin': 'application/octet-stream', '.wasm': 'application/wasm', '.mp4': 'video/mp4',
  '.webm': 'video/webm', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

// _headers: blocks of "<path pattern>" followed by indented "Name: value" lines (Cloudflare Pages format)
const rules = [];
const redirects = new Map();
if (built) {
  try {
    let cur = null;
    for (const line of (await readFile(join(root, '_headers'), 'utf8')).split('\n')) {
      if (!line.trim() || line.trim().startsWith('#')) continue;
      if (!/^\s/.test(line)) { cur = { re: new RegExp('^' + line.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'), headers: {} }; rules.push(cur); }
      else if (cur) { const i = line.indexOf(':'); cur.headers[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
    }
  } catch { /* no headers file */ }
  try {
    for (const line of (await readFile(join(root, '_redirects'), 'utf8')).split('\n')) {
      const [from, to, code] = line.trim().split(/\s+/);
      if (from && !from.startsWith('#') && to) redirects.set(from, [to, Number(code) || 302]);
    }
  } catch { /* no redirects file */ }
}
const headersFor = path => Object.assign({}, ...rules.filter(r => r.re.test(path)).map(r => r.headers));

createServer(async (req, res) => {
  let path = '/';
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  const extra = headersFor(path);
  if (redirects.has(path)) { const [to, code] = redirects.get(path); res.writeHead(code, { location: to, ...extra }).end(); return; }
  try {
    if (path.split('/').some(s => s.startsWith('.'))) throw new Error('dot file');
    let file = normalize(join(root, path));
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    if ((await stat(file)).isDirectory()) {
      if (!path.endsWith('/')) { res.writeHead(308, { location: path + '/', ...extra }).end(); return; }
      file = join(file, 'index.html');
    }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store', ...extra }).end(body);
  } catch {
    const page = built ? await readFile(join(root, '404.html')).catch(() => null) : null;
    if (page) res.writeHead(404, { 'content-type': 'text/html; charset=utf-8', ...extra }).end(page);
    else res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/` + (built ? `  (${args[dirAt + 1]}, with its headers)` : '')));
