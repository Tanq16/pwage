<div align="center">
  <img src=".github/assets/logo.svg" alt="PWAge Logo" width="200">
  <h1>PWAge</h1>

  <a href="https://github.com/tanq16/pwage/actions/workflows/release.yaml"><img alt="Build Workflow" src="https://github.com/tanq16/pwage/actions/workflows/release.yaml/badge.svg"></a><br><br>
  <a href="#features">Features</a> &bull; <a href="#install">Install</a> &bull; <a href="#usage">Usage</a> &bull; <a href="#notes">Notes</a>
</div>

---

PWAge is a minimal macOS host for web apps. It shows only the app's content, so a web app runs like a native, near full-screen app with nothing around it to distract.

Every app PWAge installs runs with:

- No browser extensions.
- No tabs, address bar, or other browser controls.
- No window borders, title bar, or traffic lights. Window controls live in the macOS menu bar.
- No manifest or service worker needed to install a site.
- No bundled browser engine. Pages run on the system `WKWebView`.

## Features

- **Standalone apps**: every install is a real `.app` bundle in `~/Applications/PWAgeApps/` with its own bundle ID and icon, so it shows up in the Dock, Cmd+Tab, and Spotlight.
- **Isolated storage**: each app keeps its own cookies, logins, and site data.
- **Link routing**: new-tab links, `window.open`, and Cmd+click open in the default browser.
- **Out-of-scope links**: same-tab links that leave the app either show an in-app bar or open in the default browser, chosen per app.
- **Background audio**: apps keep running and playing media when they are not focused.
- **Local servers**: `localhost`, `.local` hosts, LAN IPs, and plain `http://` URLs work, and a bare host defaults to `http://`.
- **Manifest import**: the app name and icon come from the site's web manifest, with a monogram icon as the fallback.

## Install

Download `PWAge.zip` from the [latest release](https://github.com/tanq16/pwage/releases/tag/latest), unzip it, and move `PWAge.app` to `/Applications`. The release build runs on Apple Silicon with macOS 14 or later.

The app is ad-hoc signed and not notarized, so clear the quarantine flag before the first launch:

```bash
xattr -dr com.apple.quarantine /Applications/PWAge.app
```

Building from source needs Xcode or the Command Line Tools with Swift 5.9 or later:

```bash
make build     # builds build/PWAge.app
make install   # builds and copies it to /Applications
```

## Usage

Open PWAge, paste a URL, and press Install. The manager lists installed apps with Open, Edit, and Uninstall, plus a button that opens the `PWAgeApps` folder.

Edit changes how an app behaves:

| Field | Description |
|-------|-------------|
| Name | App name in the Dock, Cmd+Tab, and Spotlight |
| Start URL | Page the app opens on launch and on Home |
| Scope URL | Links under this URL stay in the app |
| Allowed Hosts | Extra hosts treated as in scope, comma-separated. A leading dot such as `.example.com` matches subdomains |
| Out-of-scope Links | Show bar in app, or open in default browser |

Shortcuts inside an installed app:

| Action | Shortcut |
|--------|----------|
| Back / Forward | `Cmd+[` / `Cmd+]` |
| Home | `Cmd+Shift+H` |
| Reload / Hard Reload | `Cmd+R` / `Cmd+Shift+R` |
| Copy Current URL | `Cmd+Shift+C` |
| Open in Default Browser | `Cmd+Shift+O` |
| Actual Size / Zoom In / Zoom Out | `Cmd+0` / `Cmd++` / `Cmd+-` |
| Fill Screen | `Cmd+Shift+F` |
| Toggle Full Screen | `Ctrl+Cmd+F` |

## Notes

- **Updating PWAge**: each installed app carries a copy of the PWAge binary from when it was saved. After updating PWAge, open Edit and Save on each app to refresh its copy.
- **Uninstalling an app**: Uninstall removes the bundle and its manager entry. The app's cookies and site data stay on disk.
- **Inspecting an app**: open Safari's Develop menu, then pick the app under your Mac's name. The inspector opens in its own Safari window.
- **Downloads**: files go to `~/Downloads`, and a name that already exists gets a numbered suffix.
- **Unsupported**: popup-based OAuth logins, browser extensions, and Find in Page.
