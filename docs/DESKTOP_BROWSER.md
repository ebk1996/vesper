# Vesper Browser

Vesper is an open-source NOVA browser project with two delivery surfaces:

- **Vesper Desktop** is the standalone Chromium-based browser application packaged with Electron. Its web pages run in isolated Chromium renderer processes, separate from the React browser chrome.
- **Vesper Workspace** is the embedded web experience used inside NOVA Launchpad and compatible website builders such as WeWeb. Browser iframe restrictions still apply to embedded web pages; use the desktop app for sites that block framing or require native browser behavior.

## Build

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run build
npm run desktop
```

Create platform installers with `npm run desktop:dist`.

The CI workflow builds Linux AppImage/deb, Windows NSIS and macOS dmg/zip packages. Unsigned builds are not equivalent to notarized or signed production releases; signing credentials must be configured separately before public release.

## Security model

- Browser UI runs with context isolation, sandboxing and Node integration disabled.
- Website tabs use separate Chromium WebContentsViews and do not receive the UI preload bridge.
- Only HTTP and HTTPS navigation is accepted by the browser engine.
- Popups are converted to new Vesper tabs.
- Browser renderer content is not trusted with local filesystem or NOVA account privileges.
- Do not store passwords or NOVA session tokens in browser page storage.
- Shields remains a preview control until a maintained, verified network filtering system is implemented.

## Web embedding

The embedded workspace can be mounted inside NOVA Launchpad or a WeWeb page using a same-origin iframe or the supported embed route. A website cannot override a target site's `X-Frame-Options` or CSP `frame-ancestors` policy. Sites that block embedding should be opened in Vesper Desktop.

## Source and license

This repository is the public source copy. It is licensed under the MIT License in `LICENSE`.
