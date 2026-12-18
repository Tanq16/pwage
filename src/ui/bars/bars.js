const outside = document.getElementById('outside');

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

pwage.onURL(({ url, canGoBack }) => {
    const label = outside.querySelector('[data-url]');
    label.textContent = url;
    label.title = url;
    outside.querySelector('[data-back]').disabled = !canGoBack;
});

ui.initDelegation();
