import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('.', import.meta.url));
const publicDir = path.resolve(root, 'public');
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3196);

const MIME_TYPES = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  woff2: 'font/woff2'
};

function resolvePublicFile(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const rel = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const fullPath = path.resolve(publicDir, rel);
  if (fullPath !== publicDir && !fullPath.startsWith(publicDir + path.sep)) {
    return null;
  }
  return fullPath;
}

const server = http.createServer(async (req, res) => {
  try {
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Method Not Allowed');
    }

    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || `${host}:${port}`}`);
    const filePath = resolvePublicFile(reqUrl.pathname);
    if (!filePath) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Forbidden');
    }

    const info = await stat(filePath);
    if (!info.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }

    const ext = path.extname(filePath).slice(1).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const noCache = ['html', 'css', 'js', 'mjs', 'json'].includes(ext);
    const size = info.size;

    const rangeMatch = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    const start = rangeMatch ? Number(rangeMatch[1]) : 0;
    const end = rangeMatch?.[2] ? Math.min(size - 1, Number(rangeMatch[2])) : size - 1;

    if (start > end || start >= size) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` });
      return res.end();
    }

    const headers = {
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      ...(noCache ? { 'Cache-Control': 'no-cache' } : {}),
      ...(rangeMatch ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {})
    };

    res.writeHead(rangeMatch ? 206 : 200, headers);
    if (req.method === 'HEAD') {
      return res.end();
    }
    createReadStream(filePath, { start, end })
      .on('error', () => res.destroy())
      .pipe(res);
  } catch (err) {
    if (!res.headersSent) {
      const code = err?.code === 'ENOENT' ? 404 : 500;
      res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(code === 404 ? 'Not Found' : 'Internal Server Error');
    }
  }
});

server.listen(port, host, () => {
  console.log(`杭州版 GTA6 已启动 -> http://${host}:${port}/`);
});
