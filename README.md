# Vesper — NOVA Browser Workspace

Vesper is a React browser-style workspace shell with Personal, Dev and Research workspaces, vertical tab navigation, an omnibox-style location field, split-pane presentation and a command palette.

**Scope:** Vesper is not a bundled Chromium/Firefox engine or a general-purpose web renderer. The current location field updates workspace state; it does not fetch or render arbitrary websites. The Shields control is a presentation preference only and does not filter network requests.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

Open the local Vite URL printed by the dev server. Build a static bundle with:

```bash
npm run build
npm run preview
```

## React workspace features

- Personal, Dev and Research workspace presets.
- Workspace-specific tabs with keyboard-friendly buttons and accessible close controls.
- Stable active-tab selection when switching workspaces or closing tabs.
- New-tab creation and tab filtering in the command palette (Ctrl/Cmd+K).
- Split-pane layout preview.
- Responsive navigation, focus-visible states, and reduced-motion support.
- Restrained cyan/teal motion rather than purple/pink accents.

## Capability boundaries

- No embedded browser engine or arbitrary web page renderer.
- No request interception, ad blocking, anti-tracking or network isolation.
- Shields is a UI preference only.
- No cookie store, password manager, extension system, download manager or certificate UI.
- No production browsing privacy guarantees are made.

These are explicit boundaries, not hidden or disabled production features.

## Source layout

- src/components/VesperBrowser.jsx — React workspace component.
- src/styles/vesper.css — theme, layout, responsive and motion styles.
- src/main.jsx — standalone React entry point.
- vite.config.js — development/build configuration.

## CI

GitHub Actions installs dependencies and builds the production bundle on pull requests and main branch pushes.

## NOVA links

- [Vesper source repository](https://github.com/ebk1996/vesper)
- [Vesper in NOVA Fleet](https://fleet.novacode.win/vesper/)
- [NOVA Engineering Resource Library](https://fleet.novacode.win/resource-library/)

## Security

Do not treat the workspace shell as a secure browser. A future browser-engine integration must isolate renderer content, enforce origin and permission boundaries, and implement privacy/network protections in a trusted engine layer.
