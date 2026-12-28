<div align="center">
  <img src="src/ui/logo.svg" alt="PWAge Logo" width="200">
  <h1>PWAge</h1>

  <a href="https://github.com/tanq16/pwage/actions/workflows/release.yaml"><img alt="Build Workflow" src="https://github.com/tanq16/pwage/actions/workflows/release.yaml/badge.svg"></a><br><br>
  <a href="#features">Features</a> &bull; <a href="#install">Install</a> &bull; <a href="#usage">Usage</a> &bull; <a href="#notes">Notes</a>
</div>

---

PWAge is a minimal macOS host for web apps. It shows only the app's content, so a web app runs like a native, near full-screen app with nothing around it to distract.

It is not a browser: installed apps have no extensions, tabs, address bar, title bar, or traffic lights.

## Features

- **No accidental navigation**: Backspace, Cmd+Left, a two-finger swipe, and the mouse back button never leave the page.
- **Standalone apps**: every install is a real `.app` bundle in `~/Applications/PWAgeApps/` with its own bundle ID and icon, so it shows up in the Dock, Cmd+Tab, and Spotlight.
- **Chromium engine**: each app runs on its own copy of Chromium through Electron.
- **Isolated storage**: each app keeps its own cookies, logins, and site data.
- **Find in page**: Cmd+F opens a find box that floats over the page's top-right corner. Return and Shift+Return step through matches, and Escape closes it.
- **macOS text input**: text replacements, spelling suggestions, and the clipboard work in page text fields.
- **Link routing**: new-tab links, `window.open`, and Cmd+click open in the default browser.
- **Out-of-scope links**: same-tab links that leave the app either show an in-app bar or open in the default browser, chosen per app.
- **Background audio**: apps keep running and playing media when they are hidden or minimized.
- **Microphone**: an app's own pages can record audio, and macOS asks once per app. The page must be on `https://` or `localhost`.
- **Local servers**: `localhost`, `.local` hosts, LAN IPs, and plain `http://` URLs work, and a bare host defaults to `http://`.
- **Manifest import**: the app name and icon come from the site's web manifest, with a monogram icon as the fallback. A site with no manifest or service worker still installs.

## Screenshots

<details>
<summary>Click to expand</summary>

### Manager

| Desktop |
| :---: |
| <img src=".github/assets/manager.png" alt="Manager desktop" width="100%" /> |

### Installed app

| Desktop |
| :---: |
| <img src=".github/assets/app-bar.png" alt="Installed app desktop" width="100%" /> |

</details>

## Install

Download `PWAge.dmg` from the [latest release](https://github.com/tanq16/pwage/releases/tag/latest), open it, and drag `PWAge.app` into `Applications`. The release build runs on Apple Silicon with macOS 13 or later.

The app is ad-hoc signed and not notarized, so clear the quarantine flag before the first launch:

```bash
xattr -dr com.apple.quarantine /Applications/PWAge.app
```

Building from source needs Node 26, which `fnm use` picks up from `.node-version`:

```bash
make build     # builds build/PWAge.app
make install   # builds and copies it to /Applications
make dmg       # builds build/PWAge.dmg
```

## Usage

Open PWAge, paste a URL, and press Install. Each installed app has Open, Edit, Reinstall, and Uninstall. The header's reinstall button reinstalls every app, and the folder button opens `PWAgeApps`. Double-clicking an app also opens it.

Edit changes how an app behaves:

| Field | Description |
|-------|-------------|
| Name | App name in the Dock, Cmd+Tab, and Spotlight |
| Start URL | Page the app opens on launch and on Home |
| Scope URL | Links under this URL stay in the app |
| Allowed Hosts | Extra hosts treated as in scope, comma-separated. A leading dot such as `.example.com` also matches subdomains |
| Out-of-scope Links | Show bar in app, or open in default browser |

Shortcuts inside an installed app:

| Action | Shortcut |
|--------|----------|
| Find in page | `Cmd+F` |
| Home | `Cmd+Shift+H` |
| Reload / Hard Reload | `Cmd+R` / `Cmd+Shift+R` |
| Copy Current URL | `Cmd+Shift+C` |
| Open in Default Browser | `Cmd+Shift+O` |
| Actual Size / Zoom In / Zoom Out | `Cmd+0` / `Cmd++` / `Cmd+-` |
| Fill Screen | `Cmd+Shift+F` |
| Toggle Full Screen | `Ctrl+Cmd+F` |
| Developer Tools | `Alt+Cmd+I` |

Back and Forward are in the View menu without shortcuts. Windows move and resize from the Window menu and by dragging their edges.

## Notes

- **Install location**: PWAge installs apps only while it runs from `/Applications` or `~/Applications`, because each app is an APFS clone of PWAge that takes almost no extra disk space.
- **Updating PWAge**: each installed app is a copy of PWAge from when it was last built. After updating PWAge, press the header's reinstall button to move every app to the new version, keeping its settings and site data.
- **Running apps**: Edit, Reinstall, and Uninstall ask you to quit the app first. Reinstalling every app skips the ones still running and names them.
- **Uninstalling an app**: Uninstall removes the bundle, its manager entry, and its cookies and site data.
- **Memory**: every open app runs its own Chromium processes.
- **Downloads**: files go to `~/Downloads`, and a name that already exists gets a numbered suffix.
- **Unsupported**: popup-based OAuth logins, browser extensions, notifications, and camera access.
