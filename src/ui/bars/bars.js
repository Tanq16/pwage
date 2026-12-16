const outside = document.getElementById('outside');
const find = document.getElementById('find');
const input = document.getElementById('find-input');
const count = document.getElementById('find-count');

outside.innerHTML = `
    ${ui.iconButton('chevron-left', { tip: 'Back', size: 'sm', action: 'back', attrs: 'data-back' })}
    <span data-url class="min-w-0 flex-1 truncate font-mono text-xs text-overlay1 select-text"></span>
    ${ui.button('Open in Browser', { size: 'sm', icon: 'external-link', action: 'browser' })}
    ${ui.iconButton('x', { tip: 'Return to app', size: 'sm', action: 'return' })}`;
outside.querySelectorAll('[data-tip]').forEach((el) => {
    el.title = el.dataset.tip;
    delete el.dataset.tip;
});
ui.icons(document.body);

ui.on('back', () => pwage.back());
ui.on('browser', () => pwage.openInBrowser());
ui.on('return', () => pwage.returnToApp());

pwage.on('bars:state', (state) => {
    outside.hidden = !state.outside;
    find.hidden = !state.find;
});

pwage.on('outside:url', ({ url, canGoBack }) => {
    const label = outside.querySelector('[data-url]');
    label.textContent = url;
    label.title = url;
    outside.querySelector('[data-back]').disabled = !canGoBack;
});

pwage.on('find:focus', () => {
    input.focus();
    input.select();
});

pwage.on('find:result', ({ active, matches }) => {
    if (!input.value) return;
    count.textContent = matches === 0 ? 'No results' : `${active} of ${matches}`;
});

input.addEventListener('input', () => {
    if (!input.value) count.textContent = '';
    pwage.find(input.value);
});

input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        pwage.step(input.value, e.shiftKey);
    } else if (e.key === 'Escape') {
        e.preventDefault();
        input.value = '';
        count.textContent = '';
        pwage.closeFind();
    }
});

ui.initDelegation();
