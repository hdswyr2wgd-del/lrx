'use strict';

// 仅供自动化测试使用的临时静态服务。样本模式把同一份 docs 同时挂在
// /lrx/ 与 /lrx/preview/yong-e/，这样嵌套路径出现根站资源请求时会真实失败。
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const docsRoot = path.resolve(__dirname, '..', 'docs');
const mode = process.env.POEM_TEST_MODE === 'release' ? 'release' : 'sample';
const port = Number(process.env.POEM_TEST_PORT || 4173);

const mounts =
  mode === 'sample'
    ? [
        { prefix: '/lrx/preview/yong-e/', root: docsRoot },
        { prefix: '/lrx/', root: docsRoot },
      ]
    : [{ prefix: '/lrx/', root: docsRoot }];

const mime = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

function fail(res, status, text) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(text);
}

function safePath(root, relative) {
  if (relative.includes('\0') || relative.includes('\\')) return null;
  const segments = relative.split('/');
  if (segments.some((part) => part === '..')) return null;
  const candidate = path.resolve(root, relative);
  if (candidate !== root && !candidate.startsWith(root + path.sep)) return null;
  return candidate;
}

function lookup(pathname) {
  for (const mount of mounts) {
    const bare = mount.prefix.slice(0, -1);
    if (pathname === bare) return { redirect: mount.prefix };
    if (!pathname.startsWith(mount.prefix)) continue;
    let relative;
    try {
      relative = decodeURIComponent(pathname.slice(mount.prefix.length));
    } catch {
      return { invalid: true };
    }
    let candidate = safePath(mount.root, relative || 'index.html');
    if (!candidate) return { invalid: true };
    try {
      if (fs.statSync(candidate).isDirectory()) candidate = path.join(candidate, 'index.html');
      if (!fs.statSync(candidate).isFile()) return { invalid: true };
    } catch {
      return { missing: true };
    }
    return { file: candidate };
  }
  return { missing: true };
}

const server = http.createServer((req, res) => {
  if (!['GET', 'HEAD'].includes(req.method || '')) {
    fail(res, 405, 'Method Not Allowed');
    return;
  }
  let pathname;
  try {
    pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;
  } catch {
    fail(res, 400, 'Bad Request');
    return;
  }
  if (pathname === '/__health') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(mode);
    return;
  }
  const found = lookup(pathname);
  if (found.redirect) {
    res.writeHead(308, { Location: found.redirect + (req.url?.includes('?') ? '?' + req.url.split('?')[1] : '') });
    res.end();
    return;
  }
  if (found.invalid) {
    fail(res, 400, 'Bad path');
    return;
  }
  if (!found.file) {
    fail(res, 404, 'Not Found');
    return;
  }

  const total = fs.statSync(found.file).size;
  const headers = {
    'Content-Type': mime[path.extname(found.file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': path.extname(found.file).toLowerCase() === '.mp3' ? 'private, max-age=3600' : 'no-store',
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
  };
  let start = 0;
  let end = total - 1;
  let status = 200;
  const range = req.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (match[1] === '' && match[2] === '')) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    if (match[1] === '') {
      start = Math.max(0, total - Number(match[2]));
    } else {
      start = Number(match[1]);
      end = match[2] === '' ? end : Math.min(Number(match[2]), end);
    }
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= total) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${total}`;
  }
  headers['Content-Length'] = total === 0 ? 0 : end - start + 1;
  res.writeHead(status, headers);
  if (req.method === 'HEAD' || total === 0) {
    res.end();
    return;
  }
  fs.createReadStream(found.file, { start, end }).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  process.stdout.write(`静态测试服务：http://127.0.0.1:${port}/lrx/（${mode}）\n`);
});
