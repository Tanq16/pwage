const BEHAVIORS = [
    { value: 'bar', label: 'Show bar in app', icon: 'panel-top' },
    { value: 'browser', label: 'Open in default browser', icon: 'external-link' },
];

const state = { apps: [], reinstalling: false };
const view = document.getElementById('view');

view.innerHTML = `<section class="${ui.cls.panel} flex h-full min-h-0 flex-col">
    <form data-install novalidate class="flex shrink-0 items-center gap-2 p-3 sm:p-4">
        <div class="min-w-0 flex-1">${ui.input({ name: 'url', placeholder: 'https://example.com', icon: 'globe', mono: true, attrs: 'aria-label="Site URL" autofocus' })}</div>
        <span data-install-button></span>
    </form>
    <div data-list class="flex min-h-0 flex-1 flex-col"></div>
</section>`;

const form = view.querySelector('[data-install]');
const urlInput = form.querySelector('input');
const list = view.querySelector('[data-list]');

const find = (id) => state.apps.find((a) => a.id === id);
const idOf = (el) => el.closest('[data-id]').dataset.id;

function renderInstallButton(busy) {
    const host = form.querySelector('[data-install-button]');
    host.innerHTML = ui.button(busy ? 'Installing' : 'Install', { icon: busy ? 'loader-circle' : 'download', spin: busy, variant: 'primary', type: 'submit', disabled: busy });
    urlInput.disabled = busy;
    ui.icons(host);
    ui.cursor.resolveAt();
}

function row(app) {
    const behavior = BEHAVIORS.find((b) => b.value === app.outOfScopeBehavior) ?? BEHAVIORS[0];
    const icon = app.icon ? `<img src="${ui.esc(app.icon)}" alt="" draggable="false" class="size-10 shrink-0">` : ui.avatar(app.name, 'mauve', 'size-10 text-[16px]');
    return `<li data-id="${ui.esc(app.id)}" class="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-surface0/50">
        ${icon}
        <div class="min-w-0 flex-1">
            <p data-tip="${ui.esc(app.name)}" data-tip-truncate class="${ui.cls.rowText} text-sm font-medium text-text">${ui.esc(app.name)}</p>
            <p data-tip="${ui.esc(app.startURL)}" data-tip-truncate class="truncate font-mono text-xs text-overlay1">${ui.esc(app.startURL)}</p>
        </div>
        <span class="max-md:hidden">${ui.chip(behavior.label, { icon: behavior.icon })}</span>
        <span class="flex shrink-0 items-center gap-0.5">
            ${ui.iconButton('pencil', { tip: 'Edit', size: 'sm', action: 'edit' })}
            ${ui.iconButton('refresh-cw', { tip: 'Reinstall with this version of PWAge', size: 'sm', action: 'reinstall' })}
            ${ui.iconButton('trash-2', { tip: 'Uninstall', size: 'sm', variant: 'danger', action: 'uninstall' })}
        </span>
        ${ui.button('Open', { size: 'sm', action: 'open' })}
    </li>`;
}

const reinstallAllHost = document.getElementById('reinstall-all');

function renderReinstallAll() {
    reinstallAllHost.innerHTML = ui.iconButton('refresh-cw', { tip: 'Reinstall all apps with this version of PWAge', action: 'reinstall-all', spin: state.reinstalling, disabled: state.reinstalling || !state.apps.length, attrs: 'data-tip-side="bottom"' });
    ui.icons(reinstallAllHost);
    ui.cursor.resolveAt();
}

function renderList() {
    renderReinstallAll();
    list.innerHTML = state.apps.length
        ? `<ul data-scroll="lane" class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-2">${state.apps.map(row).join('')}</ul>`
        : ui.empty({ icon: 'app-window', title: 'No apps installed', hint: 'Paste a site URL above and press Install.' });
    ui.icons(list);
    ui.cursor.resolveAt();
}

function report(result) {
    if (result.ok && result.message) ui.toast(result.message, { tone: 'green', icon: 'circle-check' });
    if (!result.ok) ui.toast(result.message, { tone: 'red', icon: 'circle-alert', timeout: 6000 });
    return result;
}

async function refresh() {
    const result = await pwage.list();
    if (!result.ok) return report(result);
    state.apps = result.apps;
    renderList();
}

async function busy(task) {
    ui.cursor.busy(true);
    try {
        return await task;
    } finally {
        ui.cursor.busy(false);
    }
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = urlInput.value.trim();
    if (!url) return;
    renderInstallButton(true);
    const result = report(await pwage.install(url));
    renderInstallButton(false);
    if (result.ok) urlInput.value = '';
    await refresh();
    urlInput.focus();
});

ui.on('open', async (b) => report(await busy(pwage.open(idOf(b)))));

ui.on('reinstall', async (b) => {
    report(await busy(pwage.reinstall(idOf(b))));
    await refresh();
});

ui.on('reinstall-all', async () => {
    state.reinstalling = true;
    renderReinstallAll();
    report(await busy(pwage.reinstallAll()));
    state.reinstalling = false;
    renderReinstallAll();
    await refresh();
});

ui.on('uninstall', async (b) => {
    const app = find(idOf(b));
    const ok = await ui.confirm({ title: `Uninstall ${app.name}?`, message: 'The app, its cookies, and its site data are removed.', confirmLabel: 'Uninstall', danger: true, icon: 'trash-2' });
    if (!ok) return;
    report(await busy(pwage.uninstall(app.id)));
    await refresh();
});

ui.on('edit', (b) => {
    const app = find(idOf(b));
    const m = ui.modal.open({
        title: `Edit ${app.name}`,
        icon: 'pencil',
        body: `<form id="edit-form" novalidate class="grid gap-4 pt-1 sm:grid-cols-2">
            <div class="sm:col-span-2">${ui.field('Name', ui.input({ name: 'name', value: app.name, attrs: 'autofocus' }))}</div>
            ${ui.field('Start URL', ui.input({ name: 'startURL', value: app.startURL, mono: true }))}
            ${ui.field('Scope URL', ui.input({ name: 'scopeURL', value: app.scopeURL, mono: true }))}
            <div class="sm:col-span-2">${ui.field('Allowed Hosts', ui.input({ name: 'allowedHosts', value: app.allowedHosts.join(', '), placeholder: 'auth.example.com, .cdn.example.com', mono: true }), { hint: 'Comma-separated. A leading dot also matches subdomains.' })}</div>
            <div class="sm:col-span-2">${ui.field('Out-of-scope Links', ui.segmented({ name: 'outOfScopeBehavior', value: app.outOfScopeBehavior, full: true, options: BEHAVIORS }), { group: true })}</div>
        </form>`,
        footer: `${ui.button('Cancel', { variant: 'ghost', attrs: 'data-close' })}${ui.button('Save', { icon: 'check', variant: 'primary', type: 'submit', attrs: 'form="edit-form"' })}`,
    });
    const editForm = m.el.querySelector('form');
    const field = (name) => editForm.querySelector(`[data-name="${name}"]`);
    m.el.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) m.close(); });
    m.el.addEventListener('input', (e) => { if (e.target.getAttribute('aria-invalid') === 'true') ui.invalid(e.target); });
    editForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fields = Object.fromEntries(['name', 'startURL', 'scopeURL', 'allowedHosts'].map((n) => [n, field(n).value]));
        fields.outOfScopeBehavior = field('outOfScopeBehavior').dataset.value;
        const result = await busy(pwage.save(app.id, fields));
        if (result.ok && result.invalid) return ui.invalid(field(result.invalid.field), result.invalid.message);
        report(result);
        if (!result.ok) return;
        m.close();
        await refresh();
    });
});

list.addEventListener('dblclick', (e) => {
    const item = e.target.closest('[data-id]');
    if (item && !e.target.closest('button')) ui.actions.open(item);
});

const folder = document.getElementById('folder');
folder.innerHTML = ui.iconButton('folder-open', { tip: 'Open PWAgeApps folder', action: 'folder', attrs: 'data-tip-side="bottom"' });
ui.on('folder', () => pwage.openFolder());

const prefsHost = document.getElementById('pointer-prefs');
prefsHost.innerHTML = ui.iconButton('mouse-pointer-2', { tip: 'Pointer', action: 'pointer-prefs', attrs: 'data-tip-side="bottom"' });
ui.icons(document.querySelector('header'));

ui.on('pointer-prefs', (b) => {
    const pop = ui.popover.open(b, ui.switch({ name: 'drawn-pointer', label: 'Custom cursor and caret', checked: ui.cursor.drawn }), { align: 'end', width: 320 });
    pop.addEventListener('ui-change', (e) => { if (e.detail.name === 'drawn-pointer') ui.cursor.set(e.detail.value); });
});

ui.initDelegation();
ui.tooltip.init();
ui.initScrollObserver();
ui.cursor.init();
ui.caret.init();
renderInstallButton(false);
ui.icons(view);
urlInput.focus();
let stale = false;
window.addEventListener('focus', () => {
    if (ui.modal.stack.length) stale = true;
    else refresh();
});
document.addEventListener('ui-overlay-close', () => {
    if (!stale || ui.modal.stack.length) return;
    stale = false;
    refresh();
});
refresh();
