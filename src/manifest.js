const { session } = require('electron');
const { isInScope } = require('./scope');

const TIMEOUT_MS = 15000;
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_MANIFEST_ICONS = 5;

const fetcher = () => session.fromPartition('pwage-fetch');

function request(url) {
  return fetcher().fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' });
}

async function readBody(response) {
  if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error('response is too large');
  if (!response.body) return Buffer.alloc(0);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > MAX_BYTES) throw new Error('response is too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function prefersHTTP(raw) {
  const authority = raw.split('/', 1)[0];
  if (authority.startsWith('[')) return true;
  const host = authority.split(':', 1)[0].toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.localhost')) return true;
  const octets = host.split('.');
  return octets.length === 4 && octets.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

function normalizeInputURL(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return null;
  const withScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `${prefersHTTP(trimmed) ? 'http' : 'https'}://${trimmed}`;
  try {
    const url = new URL(withScheme);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname ? url.href : null;
  } catch {
    return null;
  }
}

const origin = (raw) => `${new URL(raw).origin}/`;

function resolve(href, base) {
  try {
    const url = new URL(href, base);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function decodeEntities(text) {
  return text.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

function defaultName(raw) {
  const host = new URL(raw).hostname.replace(/^www\./, '');
  const base = host.split('.')[0] || host;
  return base ? base[0].toUpperCase() + base.slice(1) : 'Web App';
}

function extractTitle(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = match && decodeEntities(match[1]).replace(/\s+/g, ' ').trim();
  return title || null;
}

function attribute(name, tag) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return match ? (match[1] ?? match[2] ?? match[3]) : null;
}

function linkHref(html, needle) {
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    const rel = attribute('rel', tag)?.toLowerCase();
    const href = attribute('href', tag);
    if (rel?.includes(needle) && href) return decodeEntities(href);
  }
  return null;
}

function iconScore(icon) {
  let score = 0;
  if (String(icon.type ?? '').toLowerCase().includes('png') || String(icon.src ?? '').toLowerCase().endsWith('.png')) score += 1000;
  const dims = String(icon.sizes ?? '')
    .split(' ')
    .map((part) => Number.parseInt(part.toLowerCase().split('x')[0], 10))
    .filter(Number.isFinite);
  return score + Math.min(Math.max(0, ...dims), 1024);
}

async function readManifest(href) {
  try {
    const response = await request(href);
    return response.ok ? JSON.parse((await readBody(response)).toString('utf8')) : null;
  } catch {
    return null;
  }
}

async function fetchMetadata(raw) {
  const input = normalizeInputURL(raw);
  if (!input) throw new Error('Enter a valid http or https URL.');

  let response;
  let html;
  try {
    response = await request(input);
    html = (await readBody(response)).toString('utf8');
  } catch (err) {
    throw new Error(`Could not load ${input}: ${err.message}`);
  }
  const resolved = response.url || input;

  const meta = { name: (response.ok && extractTitle(html)) || defaultName(input), startURL: resolved, scopeURL: origin(resolved), iconURLs: [] };

  const manifestHref = linkHref(html, 'manifest');
  const manifestURL = manifestHref && resolve(manifestHref, resolved);
  const manifest = manifestURL ? await readManifest(manifestURL) : null;
  if (manifest && typeof manifest === 'object') {
    const name = String(manifest.short_name ?? manifest.name ?? '').replace(/\s+/g, ' ').trim();
    if (name) meta.name = name;
    const start = typeof manifest.start_url === 'string' && resolve(manifest.start_url, manifestURL);
    if (start && new URL(start).origin === new URL(resolved).origin) meta.startURL = start;
    const scope = typeof manifest.scope === 'string' && resolve(manifest.scope, manifestURL);
    meta.scopeURL = scope && isInScope({ scopeURL: scope, allowedHosts: [] }, meta.startURL) ? scope : origin(meta.startURL);
    if (Array.isArray(manifest.icons)) {
      const icons = manifest.icons.filter((icon) => typeof icon?.src === 'string').sort((a, b) => iconScore(b) - iconScore(a));
      meta.iconURLs.push(...icons.map((icon) => resolve(icon.src, manifestURL)).filter(Boolean).slice(0, MAX_MANIFEST_ICONS));
    }
  }

  for (const rel of ['apple-touch-icon', 'icon']) {
    const href = linkHref(html, rel);
    const url = href && resolve(href, resolved);
    if (url) meta.iconURLs.push(url);
  }
  meta.iconURLs.push(`${new URL(resolved).origin}/favicon.ico`);
  meta.iconURLs = [...new Set(meta.iconURLs)];
  return meta;
}

async function fetchImage(url) {
  try {
    const response = await request(url);
    if (!response.ok) return null;
    const bytes = await readBody(response);
    if (!bytes.length) return null;
    const declared = (response.headers.get('content-type') ?? '').split(';')[0].trim();
    const svg = declared.includes('svg') || bytes.subarray(0, 256).toString('utf8').trimStart().startsWith('<');
    return `data:${svg ? 'image/svg+xml' : declared || 'application/octet-stream'};base64,${bytes.toString('base64')}`;
  } catch {
    return null;
  }
}

async function fetchImages(urls) {
  return (await Promise.all(urls.map(fetchImage))).filter(Boolean);
}

module.exports = { normalizeInputURL, fetchMetadata, fetchImages };
