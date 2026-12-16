const TEXT_FIELD = 'input:not([type]), input[type=text], input[type=search], input[type=email], input[type=url], input[type=tel], input[type=password], textarea, [contenteditable="true"], [contenteditable=""]';

Object.assign(ui, {
    cursor: {
        el: null,
        shape: null,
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
        selecting: false,
        prose: null,
        lineHeight: 20,
        pressed: false,
        glideUntil: 0,
        glideFor: 180,
        scrolling: 0,
        settleFor: 120,
        movedAt: 0,
        rect: null,
        fontSize: 14,
        last: 0,
        frame: 0,
        masked: false,
        drawn: (() => { try { return localStorage.getItem('pwage.pointer') !== 'native'; } catch { return true; } })(),
        fine: matchMedia('(pointer: fine) and (hover: hover)'),
        calm: matchMedia('(prefers-reduced-motion: reduce)'),
        hiddenCls: ['cursor-none!', '[&_*]:cursor-none!'],
        targets: `[data-cursor], ${TEXT_FIELD}, button, a[href], [data-action], summary, [role="button"], [role="radio"], [role="checkbox"], [role="switch"], [role="option"], [role="menuitem"], [role="tab"], [data-tip]:has(> :disabled), [data-thumb], [data-ui="grip"], [role="separator"]`,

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
                <span class="absolute top-0 left-0 size-6 -translate-x-1/2 -translate-y-1/2 opacity-0 transition-opacity duration-200 group-data-[state=busy]:opacity-100"><span class="block size-full group-data-[on=true]:group-data-[state=busy]:animate-spin rounded-full border-2 border-transparent border-t-mauve"></span></span>
                <span data-badge class="absolute top-0 left-0"><span class="absolute top-2 left-2 grid size-4 scale-50 place-items-center rounded-full bg-crust opacity-0 ring-1 ring-surface1 transition duration-200 group-data-[badge=progress]:scale-100 group-data-[badge=progress]:opacity-100 group-data-[badge=external]:scale-100 group-data-[badge=external]:opacity-100 group-data-[state=busy]:opacity-0!"><span class="absolute size-2.5 group-data-[on=true]:group-data-[badge=progress]:animate-spin rounded-full border-[1.5px] border-mauve/25 border-t-mauve opacity-0 group-data-[badge=progress]:opacity-100"></span><svg viewBox="0 0 16 16" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="absolute size-2.5 stroke-text opacity-0 group-data-[badge=external]:opacity-100"><path d="M5 11 11 5M6 5h5v5"/></svg></span></span>`;
            ui.layer().appendChild(el);
            ui.cursor.el = el;
            ui.cursor.shape = el.querySelector('[data-shape]');
            ui.cursor.pin = el.querySelector('[data-pin]');
            ui.cursor.badgeEl = el.querySelector('[data-badge]');

            document.addEventListener('pointermove', (e) => {
                const c = ui.cursor;
                if (e.pointerType !== 'mouse' || !c.drawn || !document.hasFocus()) return c.show(false);
                c.mask(true);
                const moved = e.clientX !== c.x || e.clientY !== c.y;
                c.x = e.clientX;
                c.y = e.clientY;
                if (moved) {
                    c.movedAt = performance.now();
                    c.settle(e.target);
                }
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
                if (e.pointerType === 'mouse' && ui.cursor.drawn) ui.cursor.resolve(e.target);
            });
            document.addEventListener('pointerout', (e) => {
                if (!e.relatedTarget) ui.cursor.leave();
            });
            document.addEventListener('pointerdown', (e) => {
                if (e.pointerType !== 'mouse' || !ui.cursor.drawn) return;
                ui.cursor.settle(e.target);
                ui.cursor.pressed = true;
                ui.cursor.el.dataset.pressed = 'true';
                if (ui.cursor.state === 'grab') ui.cursor.held = ui.cursor.target;
                ui.cursor.selecting = ui.cursor.state === 'text';
                ui.cursor.request();
            }, true);
            const release = () => {
                ui.cursor.pressed = false;
                ui.cursor.el.dataset.pressed = 'false';
                ui.cursor.held = null;
                ui.cursor.selecting = false;
                requestAnimationFrame(() => ui.cursor.resolveAt());
            };
            document.addEventListener('pointerup', release, true);
            document.addEventListener('pointercancel', release, true);
            document.addEventListener('scroll', (e) => ui.cursor.scrolled(e.target), { capture: true, passive: true });
            document.addEventListener('keydown', (e) => {
                if (!ui.cursor.on) return;
                const typing = e.target.matches?.(TEXT_FIELD);
                if (typing && !e.metaKey && !e.ctrlKey && e.key.length === 1) ui.cursor.show(false);
                else if (e.key === 'Tab' || (!typing && ui.caret.moves.has(e.key))) ui.cursor.show(false);
            }, true);
            document.addEventListener('fullscreenchange', () => ui.layer().appendChild(el));
            window.addEventListener('blur', () => ui.cursor.leave());
            window.addEventListener('resize', () => ui.cursor.resolveAt());
            ui.cursor.fine.addEventListener('change', () => {
                if (!ui.cursor.fine.matches) ui.cursor.leave();
            });
        },

        show(on) {
            const c = ui.cursor;
            on = on && c.fine.matches;
            if (on === c.on) return;
            c.on = on;
            c.el.dataset.on = String(on);
        },

        mask(on) {
            const c = ui.cursor;
            on = on && c.fine.matches;
            if (on === c.masked) return;
            c.masked = on;
            c.hiddenCls.forEach((k) => document.body.classList.toggle(k, on));
        },

        leave() {
            ui.cursor.show(false);
            ui.cursor.mask(false);
        },

        set(drawn) {
            const c = ui.cursor;
            c.drawn = drawn;
            try { localStorage.setItem('pwage.pointer', drawn ? 'drawn' : 'native'); } catch {}
            if (!drawn) c.leave();
            ui.caret.attach(document.activeElement);
        },

        busy(on) {
            const c = ui.cursor;
            c.busyCount = Math.max(0, c.busyCount + (on ? 1 : -1));
            document.documentElement.toggleAttribute('data-busy', c.busyCount > 0);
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

        scrolled(box) {
            const c = ui.cursor;
            if (!c.on) return;
            if (c.pressed || performance.now() - c.movedAt < c.settleFor) return c.resolveAt();
            if (box !== document) {
                const r = box.getBoundingClientRect();
                if (c.x < r.left || c.x > r.right || c.y < r.top || c.y > r.bottom) return;
            }
            if (!c.scrolling && (c.state === 'snap' || c.state === 'grab')) c.enter('dot', null);
            clearTimeout(c.scrolling);
            c.scrolling = setTimeout(() => {
                c.scrolling = 0;
                c.resolveAt();
            }, c.settleFor);
        },

        settle(node) {
            const c = ui.cursor;
            if (!c.scrolling) return;
            clearTimeout(c.scrolling);
            c.scrolling = 0;
            c.resolve(node);
        },

        resolve(node) {
            const c = ui.cursor;
            if (c.selecting || c.scrolling) return;
            let state = 'dot';
            let target = null;
            c.prose = null;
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
            } else if (node?.nodeType === Node.ELEMENT_NODE && c.selectable(node)) {
                const cs = getComputedStyle(node);
                c.prose = node;
                c.lineHeight = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
                target = c.textAt();
                if (target) state = 'text';
            }
            const external = Boolean(el?.matches('a[href]') && (el.target === '_blank' || el.origin !== location.origin));
            if (external !== c.external) {
                c.external = external;
                c.badge();
            }
            c.enter(state, target);
        },

        selectable(node) {
            for (let n = node; n && n !== document.documentElement; n = n.parentElement) {
                const cs = getComputedStyle(n);
                const v = cs.userSelect || cs.webkitUserSelect;
                if (v === 'none') return false;
                if (v === 'text' || v === 'all') return true;
            }
            return true;
        },

        textAt() {
            const c = ui.cursor;
            const p = document.caretPositionFromPoint?.(c.x, c.y);
            const r = p ? null : document.caretRangeFromPoint?.(c.x, c.y);
            const node = p ? p.offsetNode : r?.startContainer;
            const at = p ? p.offset : r?.startOffset;
            if (node?.nodeType !== Node.TEXT_NODE || !c.prose.contains(node)) return null;
            const range = document.createRange();
            for (const i of [at - 1, at]) {
                if (i < 0 || i >= node.length) continue;
                range.setStart(node, i);
                range.setEnd(node, i + 1);
                const b = range.getBoundingClientRect();
                if (b.width && c.x >= b.left && c.x <= b.right && Math.abs(c.y - (b.top + b.bottom) / 2) <= c.lineHeight - b.height / 2) return node.parentElement;
            }
            return null;
        },

        enter(state, target) {
            const c = ui.cursor;
            if (state === c.state && target === c.target) return;
            const hug = (s) => s === 'snap' || s === 'grab';
            if (hug(state)) c.radius = parseFloat(getComputedStyle(target).borderTopLeftRadius) || 8;
            if (state === 'snap') c.rect = target.getBoundingClientRect();
            if (state === 'text') c.fontSize = parseFloat(getComputedStyle(target.dataset.cursor === 'text' ? target.querySelector(ui.caret.drawable) ?? target : target).fontSize) || 14;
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
                const d = { point: 20, crosshair: 3, disabled: 22, busy: 24, 'resize-x': 0, 'resize-y': 0 }[c.state] ?? 10;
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
            if (c.prose && !c.selecting && !c.scrolling) {
                const t = c.textAt();
                c.enter(t ? 'text' : 'dot', t);
            }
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
        jump: false,
        follow: false,
        frame: 0,
        at: { x: 0, y: 0 },
        watch: null,
        drawable: 'input:not([type]), input[type=text], input[type=password], input[type=search], input[type=email], input[type=url], input[type=tel], textarea:not(.xterm-helper-textarea)',
        moves: new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']),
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
            k.watch = new ResizeObserver(q);
            document.addEventListener('selectionchange', q);
            document.addEventListener('input', (e) => {
                if (e.target === k.field) k.follow = true;
                k.request();
            }, true);
            document.addEventListener('keydown', (e) => {
                if (e.target === k.field && k.moves.has(e.key)) k.follow = true;
                k.request();
            }, true);
            document.addEventListener('pointerup', q, true);
            document.addEventListener('scroll', (e) => {
                if (e.target === document || e.target.contains(k.field)) k.request();
            }, { capture: true, passive: true });
            const moving = (e) => {
                if (e.target.contains(k.field)) k.request();
            };
            document.addEventListener('animationstart', moving, true);
            document.addEventListener('transitionrun', moving, true);
            window.addEventListener('resize', q);
            k.attach(document.activeElement);
        },

        attach(f) {
            const k = ui.caret;
            if (k.field) k.field.style.caretColor = '';
            k.watch.disconnect();
            k.field = ui.cursor.drawn && f?.matches?.(k.drawable) && !f.readOnly && !f.disabled ? f : null;
            if (k.field) {
                k.field.style.caretColor = 'transparent';
                k.jump = true;
                for (let n = k.field.parentElement; n && n !== document.body; n = n.parentElement) k.watch.observe(n);
            }
            k.request();
        },

        request() {
            const k = ui.caret;
            if (!k.field && k.el.style.opacity !== '1') return;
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
            const text = f.type === 'password' ? '\u2022'.repeat(f.value.length) : f.value;
            k.before.nodeValue = text.slice(0, f.selectionEnd);
            k.after.nodeValue = text.slice(f.selectionEnd);
            const mr = m.getBoundingClientRect();
            const kr = k.mark.getBoundingClientRect();
            return {
                x: kr.left - mr.left - f.scrollLeft,
                y: area ? kr.top - mr.top - f.scrollTop : (f.offsetHeight - kr.height) / 2,
                h: kr.height,
            };
        },

        reveal(f, p) {
            const cs = getComputedStyle(f);
            const line = parseFloat(cs.lineHeight) || p.h;
            const y = p.y - f.clientTop;
            const top = y - (line - p.h) / 2 - parseFloat(cs.paddingTop);
            const bottom = y + (line + p.h) / 2 + parseFloat(cs.paddingBottom) - f.clientHeight;
            const from = f.scrollTop;
            if (bottom > 0) f.scrollTop += Math.ceil(bottom);
            else if (top < 0) f.scrollTop += Math.floor(top);
            return { ...p, y: p.y - (f.scrollTop - from) };
        },

        place() {
            const k = ui.caret;
            const f = k.field;
            const follow = k.follow;
            k.follow = false;
            if (!f || !f.isConnected || f.selectionStart !== f.selectionEnd) {
                k.el.style.opacity = '0';
                return;
            }
            const r = f.getBoundingClientRect();
            const moved = r.left !== k.at.x || r.top !== k.at.y;
            k.at = { x: r.left, y: r.top };
            const p = follow && f.tagName === 'TEXTAREA' ? k.reveal(f, k.measure(f)) : k.measure(f);
            const dpr = devicePixelRatio || 1;
            const x = Math.round((r.left + p.x - 1.25) * dpr) / dpr;
            const y = Math.round((r.top + p.y) * dpr) / dpr;
            const hit = document.elementFromPoint(x + 1.25, y + p.h / 2);
            const seen = x >= r.left && x <= r.right - 2 && y >= r.top && y + p.h <= r.bottom + 1 && (hit === f || f.contains(hit));
            const calm = ui.cursor.calm.matches;
            k.el.style.transition = k.jump || moved || calm ? 'none' : 'transform 120ms cubic-bezier(0.25, 1, 0.4, 1), height 120ms cubic-bezier(0.25, 1, 0.4, 1)';
            k.el.style.height = `${p.h}px`;
            k.el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
            k.el.style.opacity = seen ? '1' : '0';
            k.jump = false;
            if (document.getAnimations().some((a) => a.playState === 'running' && a.effect?.target?.contains(f) && a.effect.getComputedTiming().endTime !== Infinity)) k.request();
        },
    },
});
