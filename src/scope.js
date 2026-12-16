const port = (url) => url.port || (url.protocol === 'https:' ? '443' : '80');
const scopePath = (p) => (!p || p === '/' ? '/' : p.endsWith('/') ? p : `${p}/`);

function parse(raw) {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

function isInScope(app, raw) {
  const url = parse(raw);
  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname) return false;
  const host = url.hostname.toLowerCase();

  const scope = parse(app.scopeURL);
  if (scope && url.protocol === scope.protocol && host === scope.hostname.toLowerCase() && port(url) === port(scope)) {
    const base = scopePath(scope.pathname);
    if (base === '/' || scopePath(url.pathname).startsWith(base)) return true;
  }

  return app.allowedHosts.some((allowed) => {
    const entry = allowed.trim().toLowerCase();
    if (!entry) return false;
    if (entry.startsWith('.')) return host === entry.slice(1) || host.endsWith(entry);
    return host === entry;
  });
}

module.exports = { isInScope, parse };
