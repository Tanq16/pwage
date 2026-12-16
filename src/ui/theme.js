document.head.insertAdjacentHTML('beforeend', `
<style>
  :root, .dark {
    color-scheme: dark;
    --ctp-rosewater: #f5e0dc; --ctp-flamingo: #f2cdcd; --ctp-pink: #f5c2e7;
    --ctp-mauve: #cba6f7;     --ctp-red: #f38ba8;      --ctp-maroon: #eba0ac;
    --ctp-peach: #fab387;     --ctp-yellow: #f9e2af;   --ctp-green: #a6e3a1;
    --ctp-teal: #94e2d5;      --ctp-sky: #89dceb;      --ctp-sapphire: #74c7ec;
    --ctp-blue: #89b4fa;      --ctp-lavender: #b4befe; --ctp-text: #cdd6f4;
    --ctp-subtext1: #bac2de;  --ctp-subtext0: #a6adc8; --ctp-overlay2: #9399b2;
    --ctp-overlay1: #7f849c;  --ctp-overlay0: #6c7086; --ctp-surface2: #585b70;
    --ctp-surface1: #45475a;  --ctp-surface0: #313244; --ctp-base: #1e1e2e;
    --ctp-mantle: #181825;    --ctp-crust: #11111b;
  }
  * { scrollbar-width: none; }
  *::-webkit-scrollbar { display: none; }
  ::selection { background: color-mix(in oklab, var(--ctp-mauve) 35%, transparent); color: var(--ctp-text); }
  input:-webkit-autofill { -webkit-text-fill-color: var(--ctp-text); box-shadow: 0 0 0 100px var(--ctp-surface0) inset; caret-color: var(--ctp-text); }

  @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
  @keyframes pop-in { from { opacity: 0; transform: translateY(6px) scale(0.98); } to { opacity: 1; transform: none; } }
  @keyframes sheet-in { from { transform: translateY(100%); } to { transform: none; } }
  @keyframes toast-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
  @keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
</style>
<style type="text/tailwindcss">
  @theme inline {
    --color-rosewater: var(--ctp-rosewater); --color-flamingo: var(--ctp-flamingo);
    --color-pink: var(--ctp-pink);           --color-mauve: var(--ctp-mauve);
    --color-red: var(--ctp-red);             --color-maroon: var(--ctp-maroon);
    --color-peach: var(--ctp-peach);         --color-yellow: var(--ctp-yellow);
    --color-green: var(--ctp-green);         --color-teal: var(--ctp-teal);
    --color-sky: var(--ctp-sky);             --color-sapphire: var(--ctp-sapphire);
    --color-blue: var(--ctp-blue);           --color-lavender: var(--ctp-lavender);
    --color-text: var(--ctp-text);           --color-subtext1: var(--ctp-subtext1);
    --color-subtext0: var(--ctp-subtext0);   --color-overlay2: var(--ctp-overlay2);
    --color-overlay1: var(--ctp-overlay1);   --color-overlay0: var(--ctp-overlay0);
    --color-surface2: var(--ctp-surface2);   --color-surface1: var(--ctp-surface1);
    --color-surface0: var(--ctp-surface0);   --color-base: var(--ctp-base);
    --color-mantle: var(--ctp-mantle);       --color-crust: var(--ctp-crust);
  }
  @theme {
    --font-sans: 'Inter', sans-serif;
    --font-display: 'Google Sans', sans-serif;
    --font-mono: 'JetBrains Mono', monospace;
    --font-mono--font-feature-settings: "calt" 0;
  }
  @layer base {
    button:not(:disabled), [role="button"], [role="option"], a[href], summary { cursor: pointer; }
    button, [role="button"], [role="radio"], [role="checkbox"], [role="switch"], [role="slider"], [role="tab"], summary { user-select: none; -webkit-user-select: none; }
    [data-scroll] { overscroll-behavior: contain; }
  }
</style>`);
