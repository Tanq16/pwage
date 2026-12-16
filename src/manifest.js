const { session } = require('electron');

const TIMEOUT_MS = 15000;

const fetcher = () => session.fromPartition('pwage-fetch');

function request(url) {
  return fetcher().fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: 'no-store' });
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
  const withScheme = trimmed.includes('://') ? trimmed : `${prefersHTTP(trimmed) ? 'http' : 'https'}://${trimmed}`;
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
    return new URL(href, base).href;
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
  const title = match && decodeEntities(match[1]).trim();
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
    return response.ok ? await response.json() : null;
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
    html = await response.text();
  } catch (err) {
    throw new Error(`Could not load ${input}: ${err.message}`);
  }
  const resolved = response.url || input;

  const meta = { name: extractTitle(html) ?? defaultName(input), startURL: resolved, scopeURL: origin(resolved), iconURLs: [] };

  const manifestHref = linkHref(html, 'manifest');
  const manifestURL = manifestHref && resolve(manifestHref, resolved);
  const manifest = manifestURL ? await readManifest(manifestURL) : null;
  if (manifest && typeof manifest === 'object') {
    const name = String(manifest.short_name ?? manifest.name ?? '').trim();
    if (name) meta.name = name;
    if (typeof manifest.start_url === 'string') meta.startURL = resolve(manifest.start_url, manifestURL) ?? meta.startURL;
    meta.scopeURL = (typeof manifest.scope === 'string' && resolve(manifest.scope, manifestURL)) || origin(meta.startURL);
    if (Array.isArray(manifest.icons)) {
      const icons = manifest.icons.filter((icon) => typeof icon?.src === 'string').sort((a, b) => iconScore(b) - iconScore(a));
      for (const icon of icons) {
        const url = resolve(icon.src, manifestURL);
        if (url) meta.iconURLs.push(url);
      }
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

async function fetchImages(urls) {
  const images = [];
  for (const url of urls) {
    try {
      const response = await request(url);
      if (!response.ok) continue;
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!bytes.length) continue;
      const declared = (response.headers.get('content-type') ?? '').split(';')[0].trim();
      const svg = declared.includes('svg') || bytes.subarray(0, 256).toString('utf8').trimStart().startsWith('<');
      images.push(`data:${svg ? 'image/svg+xml' : declared || 'application/octet-stream'};base64,${bytes.toString('base64')}`);
    } catch {}
  }
  return images;
}

module.exports = { normalizeInputURL, fetchMetadata, fetchImages };
