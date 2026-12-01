import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, dirname, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
const port = Number(process.argv[2] || 4173);
const prefix = process.argv[3] || '/';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (!pathname.startsWith(prefix)) { response.writeHead(404).end(); return }
    const relative = pathname.slice(prefix.length) || 'index.html';
    let target = resolve(root, relative);
    if (target !== root && !target.startsWith(root + sep)) { response.writeHead(403).end(); return }
    if ((await stat(target)).isDirectory()) target = resolve(target, 'index.html');
    const content = await readFile(target);
    response.writeHead(200, { 'Content-Type': types[extname(target)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    response.end(content);
  } catch { response.writeHead(404).end('Not found') }
});
server.on('error', error => { console.error(error.message); process.exitCode = 1 });
server.listen(port, '127.0.0.1', () => console.log(`物理实验室：http://127.0.0.1:${port}${prefix}\n按 Ctrl+C 停止预览。`));
