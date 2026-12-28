const fs = require('node:fs');
const path = require('node:path');
const { app, BaseWindow, WebContentsView, clipboard, screen, session, shell, systemPreferences } = require('electron');
const { isInScope, parse } = require('./scope');
const contextMenu = require('./context-menu');
const windowState = require('./window-state');

const FIND_WIDTH = 320;
const FIND_HEIGHT = 40;
const FIND_INSET = 12;
const OUTSIDE_HEIGHT = 40;
const ZOOM_STEP = 0.1;
const CLICK_WINDOW_MS = 3000;
const GROUND = '#11111b';
const ALLOWED_PERMISSIONS = new Set(['fullscreen', 'clipboard-read', 'clipboard-sanitized-write']);
const PASSTHROUGH_SCHEMES = new Set(['about:', 'blob:', 'data:']);
const BLOCKED_EXTERNAL_SCHEMES = new Set(['about:', 'blob:', 'data:', 'file:', 'javascript:']);

const ui = (...parts) => path.join(__dirname, 'ui', ...parts);
const preload = (name) => path.join(__dirname, 'preload', `${name}.js`);

function openExternal(raw, chosen = false) {
  const url = parse(raw);
  if (!url) return;
  const web = url.protocol === 'http:' || url.protocol === 'https:';
  if (web || (chosen && !BLOCKED_EXTERNAL_SCHEMES.has(url.protocol))) shell.openExternal(url.href);
}

function downloadPath(suggested) {
  const dir = app.getPath('downloads');
  const base = path.basename(suggested || '');
  const name = !base || base === '.' || base === '..' ? 'download' : base;
  const ext = path.extname(name);
  const stem = ext ? name.slice(0, -ext.length) : name;
  let candidate = path.join(dir, name);
  for (let n = 1; fs.existsSync(candidate); n++) candidate = path.join(dir, `${stem} (${n})${ext}`);
  return candidate;
}

function configureSession(ses, record) {
  const allowsMicrophone = (permission, types, url) =>
    permission === 'media' && types?.length === 1 && types[0] === 'audio' && isInScope(record, url);

  ses.setPermissionRequestHandler((_wc, permission, callback, details) => {
    if (allowsMicrophone(permission, details.mediaTypes, details.requestingUrl)) {
      systemPreferences.askForMediaAccess('microphone').then(callback, () => callback(false));
      return;
    }
    callback(ALLOWED_PERMISSIONS.has(permission));
  });
  ses.setPermissionCheckHandler((_wc, permission, _origin, details) =>
    ALLOWED_PERMISSIONS.has(permission) || allowsMicrophone(permission, [details.mediaType], details.requestingUrl));
  ses.on('will-download', (_event, item) => item.setSavePath(downloadPath(item.getFilename())));
}

function openHost(record) {
  configureSession(session.defaultSession, record);

  const bounds = windowState.load({ width: 1200, height: 800 });
  const win = new BaseWindow({
    ...bounds,
    center: bounds.x === undefined,
    minWidth: 480,
    minHeight: 360,
    frame: false,
    title: record.name,
    backgroundColor: GROUND,
  });
  windowState.track(win);

  const page = new WebContentsView({
    webPreferences: {
      preload: preload('page'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInSubFrames: true,
    },
  });
  const bars = new WebContentsView({
    webPreferences: { preload: preload('bars'), sandbox: true, contextIsolation: true },
  });
  const find = new WebContentsView({
    webPreferences: { preload: preload('find'), sandbox: true, contextIsolation: true },
  });
  bars.setBackgroundColor(GROUND);
  find.setBackgroundColor('#00000000');
  win.contentView.addChildView(page);
  win.contentView.addChildView(bars);
  win.contentView.addChildView(find);

  const wc = page.webContents;
  const state = { find: false, outside: false, fullscreen: false, lastInScope: record.startURL, click: null, clicked: false, prompt: null };

  function layout() {
    const { width, height } = win.getContentBounds();
    const top = !state.fullscreen && state.outside ? OUTSIDE_HEIGHT : 0;
    bars.setVisible(top > 0);
    bars.setBounds({ x: 0, y: 0, width, height: top });
    page.setBounds({ x: 0, y: top, width, height: Math.max(0, height - top) });
    find.setVisible(state.find && !state.fullscreen);
    find.setBounds({ x: width - FIND_WIDTH - FIND_INSET, y: top + FIND_INSET, width: FIND_WIDTH, height: FIND_HEIGHT });
    state.prompt?.setBounds({ x: 0, y: 0, width, height });
  }

  function updateOutside(raw) {
    const url = parse(raw);
    if (!url || PASSTHROUGH_SCHEMES.has(url.protocol)) return;
    const outside = !isInScope(record, raw);
    if (!outside) state.lastInScope = raw;
    else bars.webContents.send('outside:url', { url: raw, canGoBack: wc.navigationHistory.canGoBack() });
    if (outside !== state.outside) {
      state.outside = outside;
      layout();
    }
  }

  function returnToApp() {
    const history = wc.navigationHistory;
    const entries = history.getAllEntries();
    for (let i = history.getActiveIndex() - 1; i >= 0; i--) {
      if (isInScope(record, entries[i].url)) return history.goToIndex(i);
    }
    wc.loadURL(state.lastInScope);
  }

  const wasClicked = (url) => state.click?.url === url && Date.now() - state.click.at < CLICK_WINDOW_MS;

  function guardNavigation(event, redirect) {
    if (!event.isMainFrame) return;
    if (!redirect) {
      state.clicked = wasClicked(event.url);
      state.click = null;
    }
    const { clicked } = state;
    const url = parse(event.url);
    if (!url || PASSTHROUGH_SCHEMES.has(url.protocol)) return;
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      event.preventDefault();
      openExternal(event.url, clicked);
      return;
    }
    if (isInScope(record, event.url)) return;
    if (!redirect && clicked && record.outOfScopeBehavior === 'browser') {
      event.preventDefault();
      openExternal(event.url);
    }
  }

  function closeFind() {
    wc.stopFindInPage('clearSelection');
    state.find = false;
    layout();
    wc.focus();
  }

  function showPrompt(title, message, value) {
    return new Promise((resolve) => {
      const view = new WebContentsView({
        webPreferences: { preload: preload('prompt'), sandbox: true, contextIsolation: true },
      });
      view.setBackgroundColor('#00000000');
      state.prompt = view;
      win.contentView.addChildView(view);
      layout();
      view.webContents.ipc.once('prompt:done', (_event, answer) => {
        state.prompt = null;
        win.contentView.removeChildView(view);
        view.webContents.close();
        wc.focus();
        resolve(typeof answer === 'string' ? answer : null);
      });
      view.webContents.once('did-finish-load', () => {
        view.webContents.send('prompt:show', { title, message, value });
        view.webContents.focus();
      });
      view.webContents.loadFile(ui('prompt', 'index.html'));
    });
  }

  wc.setWindowOpenHandler(({ url }) => {
    if (url !== 'about:blank') openExternal(url, wasClicked(url));
    return { action: 'deny' };
  });
  wc.on('will-navigate', (event) => guardNavigation(event, false));
  wc.on('will-redirect', (event) => guardNavigation(event, true));
  wc.on('did-navigate', (_event, url) => updateOutside(url));
  wc.on('did-navigate-in-page', (_event, url, isMainFrame) => isMainFrame && updateOutside(url));
  wc.on('will-prevent-unload', (event) => event.preventDefault());
  wc.on('before-mouse-event', (event, mouse) => {
    if (mouse.button === 'back' || mouse.button === 'forward') event.preventDefault();
  });
  wc.on('found-in-page', (_event, result) => {
    find.webContents.send('find:result', { active: result.activeMatchOrdinal, matches: result.matches });
  });
  wc.on('enter-html-full-screen', () => {
    state.fullscreen = true;
    layout();
    wc.focus();
  });
  wc.on('leave-html-full-screen', () => {
    state.fullscreen = false;
    layout();
  });
  wc.ipc.on('page:click', (_event, url) => {
    state.click = { url, at: Date.now() };
  });
  wc.ipc.on('page:prompt', (event, message, value) => {
    const frame = event.senderFrame;
    const own = frame?.parent === null && isInScope(record, frame.url);
    showPrompt(own ? record.name : frame?.origin || 'This page', message, value).then((answer) => {
      event.returnValue = answer;
    });
  });
  contextMenu.attach(wc, { openExternal: (url) => openExternal(url, true) });
  contextMenu.attach(bars.webContents);
  contextMenu.attach(find.webContents);

  const findIpc = find.webContents.ipc;
  findIpc.on('find:query', (_event, query) => {
    if (query) wc.findInPage(query, { findNext: true });
    else wc.stopFindInPage('clearSelection');
  });
  findIpc.on('find:step', (_event, query, backwards) => {
    if (query) wc.findInPage(query, { forward: !backwards, findNext: false });
  });
  findIpc.on('find:close', closeFind);

  const barsIpc = bars.webContents.ipc;
  barsIpc.on('outside:back', () => wc.navigationHistory.canGoBack() && wc.navigationHistory.goBack());
  barsIpc.on('outside:browser', () => {
    openExternal(wc.getURL());
    returnToApp();
  });
  barsIpc.on('outside:return', returnToApp);

  win.on('resize', layout);
  win.on('enter-full-screen', layout);
  win.on('leave-full-screen', layout);
  win.on('closed', () => {
    wc.close();
    bars.webContents.close();
    find.webContents.close();
  });

  bars.webContents.loadFile(ui('bars', 'index.html'));
  find.webContents.loadFile(ui('find', 'index.html'));
  wc.loadURL(record.startURL);
  layout();
  wc.focus();

  return {
    window: win,
    showFind() {
      if (state.fullscreen) return;
      state.find = true;
      layout();
      find.webContents.focus();
      find.webContents.send('find:focus');
    },
    back: () => wc.navigationHistory.canGoBack() && wc.navigationHistory.goBack(),
    forward: () => wc.navigationHistory.canGoForward() && wc.navigationHistory.goForward(),
    home: () => wc.loadURL(record.startURL),
    reload: () => wc.reload(),
    hardReload: () => wc.reloadIgnoringCache(),
    copyURL: () => wc.getURL() && clipboard.writeText(wc.getURL()),
    openInBrowser: () => openExternal(wc.getURL()),
    zoom(direction) {
      const factor = direction === 0 ? 1 : wc.getZoomFactor() + direction * ZOOM_STEP;
      wc.setZoomFactor(Math.min(3, Math.max(0.5, Math.round(factor * 10) / 10)));
    },
    toggleDevTools: () => wc.toggleDevTools(),
    fill: () => win.setBounds(screen.getDisplayMatching(win.getBounds()).workArea, true),
    center: () => win.center(),
  };
}

module.exports = { openHost };
