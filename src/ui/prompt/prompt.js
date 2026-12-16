ui.initDelegation();
ui.tooltip.init();
ui.initScrollObserver();

pwage.onShow(({ title, message, value }) => {
    let answered = false;
    const finish = (answer) => {
        if (answered) return;
        answered = true;
        pwage.done(answer);
    };
    const m = ui.modal.open({
        title,
        size: 'sm',
        body: `<form id="prompt-form" novalidate class="flex flex-col gap-3 pt-1">
            ${message ? `<p class="text-sm leading-relaxed whitespace-pre-wrap text-subtext0">${ui.esc(message)}</p>` : ''}
            ${ui.input({ name: 'answer', value, attrs: 'aria-label="Answer" autofocus' })}
        </form>`,
        footer: `${ui.button('Cancel', { variant: 'ghost', attrs: 'data-cancel' })}${ui.button('OK', { variant: 'primary', type: 'submit', attrs: 'form="prompt-form"' })}`,
        onClose: () => finish(null),
    });
    const input = m.el.querySelector('input');
    input.select();
    m.el.querySelector('[data-cancel]').addEventListener('click', () => m.close());
    m.el.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        finish(input.value);
        m.close();
    });
});
