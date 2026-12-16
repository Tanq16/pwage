const TEXT_FIELD = 'input:not([type]), input[type=text], input[type=search], input[type=email], input[type=url], input[type=tel], input[type=password], textarea, [contenteditable="true"], [contenteditable=""]';

Object.assign(ui, {
    cursor: {
        el: null,
        shape: null,
        enabled: true,
        on: false,
        x: 0,
        y: 0,
        cur: { x: 0, y: 0, w: 10, h: 10, r: 5 },
        goal: { x: 0, y: 0, w: 10, h: 10, r: 5 },
        state: 'dot',
        target: null,
        radius: 0,
        busyCount: 0,
        progressCount: 0,
        held: null,
        pressed: false,
        glideUntil: 0,
        glideFor: 180,
        rect: null,
        fontSize: 14,
        last: 0,
        frame: 0,
        fine: matchMedia('(pointer: fine) and (hover: hover)'),
        calm: matchMedia('(prefers-reduced-motion: reduce)'),
        hiddenCls: ['cursor-none!', '[&_*]:cursor-none!'],
        targets: `[data-cursor], ${TEXT_FIELD}, button, a[href], summary, [role="button"], [role="radio"], [role="checkbox"], [role="switch"], [role="option"], [role="menuitem"], [role="tab"], [data-tip]:has(> :disabled), [data-thumb], [data-ui="grip"], [role="separator"]`,

        init() {
            const el = document.createElement('div');
            el.setAttribute('aria-hidden', 'true');
            el.dataset.state = 'dot';
            el.className = 'group pointer-events-none fixed top-0 left-0 z-[100] opacity-0 will-change-transform transition-opacity duration-150 data-[on=true]:opacity-100';
            el.innerHTML = `
                <span data-cross class="absolute top-0 left-0 scale-50 opacity-0 transition duration-200 group-data-[state=crosshair]:scale-100 group-data-[state=crosshair]:opacity-100">
                    <span class="absolute -top-[0.75px] -left-[11px] h-[1.5px] w-[22px] rounded-full bg-text ring-1 ring-crust"></span>
                    <span class="absolute -top-[11px] -left-[0.75px] h-[22px] w-[1.5px] rounded-full bg-text ring-1 ring-crust"></span>
                </span>
                <svg viewBox="-12 -12 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" class="absolute top-0 left-0 size-6 -translate-x-1/2 -translate-y-1/2 scale-50 opacity-0 transition duration-200 group-data-[state=resize-x]:rotate-90 group-data-[state=resize-x]:scale-100 group-data-[state=resize-x]:opacity-100 group-data-[state=resize-y]:scale-100 group-data-[state=resize-y]:opacity-100"><path d="M0 -8.5v17M-4 -4.5l4-4 4 4M-4 4.5l4 4 4-4" class="stroke-crust" stroke-width="4.5"/><path d="M0 -8.5v17M-4 -4.5l4-4 4 4M-4 4.5l4 4 4-4" class="stroke-text" stroke-width="2"/></svg>
                <span data-shape class="absolute top-0 left-0 block -translate-x-1/2 -translate-y-1/2 bg-text ring-[1.5px] ring-crust transition-[background-color,border-color,border-width,box-shadow] duration-200 group-data-[state=point]:border-2 group-data-[state=point]:border-text group-data-[state=point]:bg-text/10 group-data-[state=snap]:bg-text/15 group-data-[state=snap]:ring-text/40 group-data-[state=grab]:bg-text/25 group-data-[state=grab]:group-data-[pressed=true]:bg-text/45 group-data-[state=text]:ring-1 group-data-[state=disabled]:border-2 group-data-[state=disabled]:border-overlay1 group-data-[state=disabled]:bg-crust/60 group-data-[state=busy]:border-2 group-data-[state=busy]:border-text/25 group-data-[state=busy]:bg-crust/60"></span>
                <span data-pin class="absolute top-0 left-0 size-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-text ring-1 ring-crust opacity-0 transition-opacity duration-200 group-data-[state=snap]:opacity-100 group-data-[state=grab]:opacity-100"></span>
                <span class="absolute top-0 left-0 h-[2px] w-[14px] -translate-x-1/2 -translate-y-1/2 -rotate-45 rounded-full bg-overlay1 opacity-0 transition-opacity duration-200 group-data-[state=disabled]:opacity-100"></span>
                <span class="absolute top-0 left-0 size-6 -translate-x-1/2 -translate-y-1/2 opacity-0 transition-opacity duration-200 group-data-[state=busy]:opacity-100"><span class="block size-full animate-spin rounded-full border-2 border-transparent border-t-mauve"></span></span>
                <span data-badge class="absolute top-0 left-0"><span class="absolute top-2 left-2 grid size-4 scale-50 place-items-center rounded-full bg-crust opacity-0 ring-1 ring-surface1 transition duration-200 group-data-[badge=progress]:scale-100 group-data-[badge=progress]:opacity-100 group-data-[badge=external]:scale-100 group-data-[badge=external]:opacity-100 group-data-[state=busy]:opacity-0!"><span class="absolute size-2.5 animate-spin rounded-full border-[1.5px] border-mauve/25 border-t-mauve opacity-0 group-data-[badge=progress]:opacity-100"></span><svg viewBox="0 0 16 16" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="absolute size-2.5 stroke-text opacity-0 group-data-[badge=external]:opacity-100"><path d="M5 11 11 5M6 5h5v5"/></svg></span></span>`;
            ui.layer().appendChild(el);
            ui.cursor.el = el;
            ui.cursor.shape = el.querySelector('[data-shape]');
            ui.cursor.pin = el.querySelector('[data-pin]');
            ui.cursor.badgeEl = el.querySelector('[data-badge]');

            document.addEventListener('pointermove', (e) => {
                const c = ui.cursor;
                if (e.pointerType !== 'mouse') return c.show(false);
                c.x = e.clientX;
                c.y = e.clientY;
                if (!c.on) {
                    c.resolve(e.target);
                    c.aim();
                    Object.assign(c.cur, c.goal);
                    c.paint();
                }
                c.show(true);
                c.request();
            }, { passive: true });
            document.addEventListener('pointerover', (e) => {
                if (e.pointerType === 'mouse') ui.cursor.resolve(e.target);
            });
            document.addEventListener('pointerout', (e) => {
                if (!e.relatedTarget) ui.cursor.show(false);
            });
            document.addEventListener('pointerdown', (e) => {
                if (e.pointerType !== 'mouse') return;
                ui.cursor.pressed = true;
                ui.cursor.el.dataset.pressed = 'true';
                if (ui.cursor.state === 'grab') ui.cursor.held = ui.cursor.target;
                ui.cursor.request();
            }, true);
            document.addEventListener('pointerup', () => {
                ui.cursor.pressed = false;
                ui.cursor.el.dataset.pressed = 'false';
                ui.cursor.held = null;
                requestAnimationFrame(() => ui.cursor.resolveAt());
            }, true);
            document.addEventListener('scroll', () => ui.cursor.resolveAt(), { capture: true, passive: true });
            document.addEventListener('keydown', (e) => {
                const typing = e.target.matches?.(TEXT_FIELD);
                if (typing && !e.metaKey && !e.ctrlKey && e.key.length === 1) ui.cursor.show(false);
                else if (e.key === 'Tab' || (!typing && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key))) ui.cursor.show(false);
            }, true);
            document.addEventListener('fullscreenchange', () => ui.layer().appendChild(el));
            window.addEventListener('blur', () => ui.cursor.show(false));
            window.addEventListener('resize', () => ui.cursor.resolveAt());
            ui.cursor.fine.addEventListener('change', () => ui.cursor.set(ui.cursor.enabled));
        },

        set(enabled) {
            const c = ui.cursor;
            c.enabled = enabled;
            const live = enabled && c.fine.matches;
            c.hiddenCls.forEach((k) => document.body.classList.toggle(k, live));
            if (!live) c.show(false);
        },

        show(on) {
            const c = ui.cursor;
            on = on && c.enabled && c.fine.matches;
            if (on === c.on) return;
            c.on = on;
            c.el.dataset.on = String(on);
        },

        busy(on) {
            const c = ui.cursor;
            c.busyCount = Math.max(0, c.busyCount + (on ? 1 : -1));
            c.resolveAt();
        },

        progress(on) {
            const c = ui.cursor;
            c.progressCount = Math.max(0, c.progressCount + (on ? 1 : -1));
            c.badge();
        },

        badge() {
            const c = ui.cursor;
            c.el.dataset.badge = c.external ? 'external' : c.progressCount ? 'progress' : '';
        },

        hold(el) {
            const c = ui.cursor;
            c.held = el;
            c.resolve(el);
            c.request();
        },

        resolveAt() {
            const c = ui.cursor;
            if (!c.on) return;
            c.resolve(document.elementFromPoint(c.x, c.y));
            if (c.state === 'snap') c.rect = c.target.getBoundingClientRect();
            c.request();
        },

        resolve(node) {
            const c = ui.cursor;
            let state = 'dot';
            let target = null;
            const el = node?.closest?.(c.targets);
            if (c.busyCount) state = 'busy';
            else if (c.held?.isConnected) {
                state = 'grab';
                target = c.held;
            } else if (el?.matches(':disabled, [aria-disabled="true"], :has(> :disabled)')) state = 'disabled';
            else if (el?.matches('[data-thumb]')) {
                state = 'grab';
                target = el;
            } else if (el?.matches('[data-ui="grip"]')) state = 'resize-y';
            else if (el?.matches('[role="separator"]')) state = el.getAttribute('aria-orientation') === 'horizontal' ? 'resize-y' : 'resize-x';
            else if (el?.dataset.cursor) {
                state = el.dataset.cursor;
                target = el;
            } else if (el?.matches(TEXT_FIELD)) {
                state = el.readOnly ? 'dot' : 'text';
                target = el;
            } else if (el) {
                const r = el.getBoundingClientRect();
                state = r.width <= 240 && r.height <= 64 ? 'snap' : 'point';
                target = el;
            }
            const external = Boolean(el?.matches('a[href]') && (el.target === '_blank' || el.origin !== location.origin));
            if (external !== c.external) {
                c.external = external;
                c.badge();
            }
            if (state === c.state && target === c.target) return;
            const hug = (s) => s === 'snap' || s === 'grab';
            if (hug(state)) c.radius = parseFloat(getComputedStyle(target).borderTopLeftRadius) || 8;
            if (state === 'snap') c.rect = target.getBoundingClientRect();
            if (state === 'text') c.fontSize = parseFloat(getComputedStyle(target).fontSize) || 14;
            if (hug(c.state) && !hug(state)) c.glideUntil = performance.now() + c.glideFor;
            c.state = state;
            c.target = target;
            c.el.dataset.state = state;
            c.request();
        },

        aim() {
            const c = ui.cursor;
            const g = c.goal;
            const k = c.pressed ? 0.8 : 1;
            g.x = c.x;
            g.y = c.y;
            if (c.held && c.target === c.held) {
                const r = c.held.getBoundingClientRect();
                g.x = r.left + r.width / 2;
                g.y = r.top + r.height / 2;
                g.w = r.width + 6;
                g.h = r.height + 6;
                g.r = Math.min(g.h / 2, c.radius + 3);
            } else if ((c.state === 'snap' || c.state === 'grab') && c.target?.isConnected) {
                const snap = c.state === 'snap';
                const r = snap ? c.rect : c.target.getBoundingClientRect();
                const pad = snap ? 4 : 3;
                const press = c.pressed && snap ? 0.96 : 1;
                const pull = snap ? 0.12 : 0;
                const cx = r.left + r.width / 2;
                const cy = r.top + r.height / 2;
                g.x = cx + (c.x - cx) * pull;
                g.y = cy + (c.y - cy) * pull;
                g.w = (r.width + pad * 2) * press;
                g.h = (r.height + pad * 2) * press;
                g.r = Math.min(g.h / 2, c.radius + pad);
            } else if (c.state === 'text') {
                g.w = 3;
                g.h = Math.round(c.fontSize * 1.4) * (c.pressed ? 0.9 : 1);
                g.r = 1.5;
            } else {
                const d = { point: 26, crosshair: 3, disabled: 22, busy: 24, 'resize-x': 0, 'resize-y': 0 }[c.state] ?? 10;
                g.w = g.h = d * (c.state === 'point' || c.state === 'dot' ? k : 1);
                g.r = g.w / 2;
            }
        },

        request() {
            const c = ui.cursor;
            if (!c.frame) c.frame = requestAnimationFrame((t) => c.tick(t));
        },

        tick(now) {
            const c = ui.cursor;
            c.frame = 0;
            const dt = c.last ? Math.min(64, now - c.last) : 16;
            c.last = now;
            c.aim();
            const ease = (tau) => (tau <= 0 || c.calm.matches ? 1 : 1 - Math.exp(-dt / tau));
            const left = c.glideUntil - now;
            const kp = c.held ? 1 : c.state === 'snap' || c.state === 'grab' ? ease(45) : left > 0 ? ease((45 * left) / c.glideFor) : 1;
            const ks = ease(40);
            const a = c.cur;
            const g = c.goal;
            a.x += (g.x - a.x) * kp;
            a.y += (g.y - a.y) * kp;
            a.w += (g.w - a.w) * ks;
            a.h += (g.h - a.h) * ks;
            a.r += (g.r - a.r) * ks;
            c.paint();
            const rest = Math.abs(g.x - a.x) + Math.abs(g.y - a.y) + Math.abs(g.w - a.w) + Math.abs(g.h - a.h) + Math.abs(g.r - a.r);
            if (rest > 0.2 || now < c.glideUntil) c.request();
            else c.last = 0;
        },

        paint() {
            const c = ui.cursor;
            const a = c.cur;
            c.el.style.transform = `translate3d(${a.x}px, ${a.y}px, 0)`;
            c.shape.style.width = `${a.w}px`;
            c.shape.style.height = `${a.h}px`;
            c.shape.style.borderRadius = `${a.r}px`;
            c.pin.style.transform = `translate(${c.x - a.x}px, ${c.y - a.y}px)`;
            c.badgeEl.style.transform = `translate(${c.x - a.x}px, ${c.y - a.y}px)`;
        },
    },

    caret: {
        el: null,
        mirror: null,
        before: null,
        mark: null,
        after: null,
        field: null,
        enabled: true,
        jump: false,
        frame: 0,
        drawable: 'input:not([type]), input[type=text], input[type=search], input[type=email], input[type=url], input[type=tel], textarea:not(.xterm-helper-textarea)',
        copied: ['boxSizing', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderStyle', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontStretch', 'fontVariantNumeric', 'fontFeatureSettings', 'fontKerning', 'letterSpacing', 'wordSpacing', 'lineHeight', 'textTransform', 'textIndent', 'textAlign', 'tabSize'],

        init() {
            const k = ui.caret;
            k.el = document.createElement('div');
            k.el.setAttribute('aria-hidden', 'true');
            k.el.className = 'pointer-events-none fixed top-0 left-0 z-[95] w-[2.5px] rounded-full bg-mauve opacity-0';
            k.mirror = document.createElement('div');
            k.mirror.setAttribute('aria-hidden', 'true');
            k.mirror.className = 'pointer-events-none invisible fixed top-0 -left-[9999px] overflow-hidden';
            k.before = document.createTextNode('');
            k.mark = document.createElement('span');
            k.mark.textContent = '\u200b';
            k.after = document.createTextNode('');
            k.mirror.append(k.before, k.mark, k.after);
            ui.layer().append(k.el, k.mirror);

            document.addEventListener('focusin', (e) => k.attach(e.target));
            document.addEventListener('focusout', () => k.attach(null));
            document.addEventListener('fullscreenchange', () => ui.layer().append(k.el, k.mirror));
            const q = () => k.request();
            document.addEventListener('selectionchange', q);
            document.addEventListener('input', q, true);
            document.addEventListener('keydown', q, true);
            document.addEventListener('pointerup', q, true);
            document.addEventListener('scroll', q, { capture: true, passive: true });
            window.addEventListener('resize', q);
        },

        set(enabled) {
            const k = ui.caret;
            k.enabled = enabled;
            k.attach(document.activeElement);
        },

        attach(f) {
            const k = ui.caret;
            if (k.field) k.field.style.caretColor = '';
            k.field = k.enabled && f?.matches?.(k.drawable) && !f.readOnly && !f.disabled ? f : null;
            if (k.field) {
                k.field.style.caretColor = 'transparent';
                k.jump = true;
            }
            k.request();
        },

        request() {
            const k = ui.caret;
            if (!k.frame) k.frame = requestAnimationFrame(() => {
                k.frame = 0;
                k.place();
            });
        },

        measure(f) {
            const k = ui.caret;
            const cs = getComputedStyle(f);
            const m = k.mirror;
            for (const p of k.copied) m.style[p] = cs[p];
            const area = f.tagName === 'TEXTAREA';
            m.style.width = `${f.offsetWidth}px`;
            m.style.whiteSpace = area ? 'pre-wrap' : 'pre';
            m.style.overflowWrap = area ? 'break-word' : 'normal';
            k.before.nodeValue = f.value.slice(0, f.selectionEnd);
            k.after.nodeValue = f.value.slice(f.selectionEnd);
            const mr = m.getBoundingClientRect();
            const kr = k.mark.getBoundingClientRect();
            return {
                x: kr.left - mr.left - f.scrollLeft,
                y: area ? kr.top - mr.top - f.scrollTop : (f.offsetHeight - kr.height) / 2,
                h: kr.height,
            };
        },

        place() {
            const k = ui.caret;
            const f = k.field;
            if (!f || !f.isConnected || f.selectionStart !== f.selectionEnd) {
                k.el.style.opacity = '0';
                return;
            }
            const r = f.getBoundingClientRect();
            const p = k.measure(f);
            const dpr = devicePixelRatio || 1;
            const x = Math.round((r.left + p.x - 1.25) * dpr) / dpr;
            const y = Math.round((r.top + p.y) * dpr) / dpr;
            const hit = document.elementFromPoint(x + 1.25, y + p.h / 2);
            const seen = x >= r.left && x <= r.right - 2 && y >= r.top && y + p.h <= r.bottom + 1 && (hit === f || f.contains(hit));
            const calm = ui.cursor.calm.matches;
            k.el.style.transition = k.jump || calm ? 'none' : 'transform 50ms cubic-bezier(0.16, 1, 0.3, 1), height 50ms cubic-bezier(0.16, 1, 0.3, 1)';
            k.el.style.height = `${p.h}px`;
            k.el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
            k.el.style.opacity = seen ? '1' : '0';
            k.jump = false;
        },
    },
});
