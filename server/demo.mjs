import { createServer } from 'node:http';
import { createReadStream, readFileSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const samples = JSON.parse(readFileSync(new URL('../data/mock_reviews.json', import.meta.url), 'utf8'));

const output = resolve(process.argv[2] || 'public');
const port = Number(process.env.PATCHWORK_PORT || 8000);
const localHosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`]);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf', '.woff2': 'font/woff2',
  '.zip': 'application/zip', '.md': 'text/plain; charset=utf-8',
  '.py': 'text/plain; charset=utf-8'
};

function json(response, status, payload) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(payload));
}

async function review(request, response) {
  if (request.method !== 'POST') return json(response, 405, { error: 'Use POST for a review.' });
  if (request.headers['content-type']?.split(';')[0] !== 'application/json' ||
      (request.headers.origin && request.headers.origin !== `http://${request.headers.host}`)) {
    return json(response, 415, { error: 'Send JSON from this demo site.' });
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1024) {
      json(response, 413, { error: 'Send a scenario identifier to open a mock review.' });
      return;
    }
    chunks.push(chunk);
  }
  let input;
  try {
    input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return json(response, 400, { error: 'The request is not valid JSON.' });
  }
  if (typeof input?.scenario !== 'string' || !Object.hasOwn(samples, input.scenario)) {
    return json(response, 404, { error: 'No mock review for this scenario.' });
  }
  return json(response, 200, { review: samples[input.scenario] });
}

createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (!localHosts.has(request.headers.host)) return json(response, 400, { error: 'Use the local preview URL.' });
  try {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (path === '/api/review') return await review(request, response);
    if (!['GET', 'HEAD'].includes(request.method)) return json(response, 405, { error: 'Method not allowed.' });
    let file = resolve(output, `.${path}`);
    if (!file.startsWith(output + sep) && file !== output) return json(response, 404, { error: 'File not found.' });
    let info = await stat(file);
    if (info.isDirectory()) {
      if (!path.endsWith('/')) {
        response.writeHead(308, { Location: encodeURI(path + '/') });
        return response.end();
      }
      file = resolve(file, 'index.html');
      info = await stat(file);
    }
    if (!info.isFile()) return json(response, 404, { error: 'File not found.' });
    response.writeHead(200, {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-store'
    });
    if (request.method === 'HEAD') return response.end();
    createReadStream(file).on('error', () => response.destroy()).pipe(response);
  } catch {
    if (!response.headersSent) json(response, 404, { error: 'File not found.' });
    else response.destroy();
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Patchwork with demo grader at http://localhost:${port}/`);
});
