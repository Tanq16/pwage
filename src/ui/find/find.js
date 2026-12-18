const input = document.getElementById('find-input');
const count = document.getElementById('find-count');

ui.icons(document.body);

pwage.onFocus(() => {
    input.focus();
    input.select();
});

pwage.onResult(({ active, matches }) => {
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
        pwage.close();
    }
});

ui.initDelegation();
