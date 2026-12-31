# Vesper — Browser Workspace Shell

Vesper is a React-based browser-style workspace shell. It provides a structured interface for switching between Personal, Dev, and Research workspaces, managing vertical tabs, opening a command palette, and arranging split views.

Vesper is a **workspace UI**, not a bundled Chromium/Firefox engine and not a complete general-purpose web browser.

## Capabilities in the current source

- Workspace presets: Personal, Dev, and Research.
- Vertical tab presentation and workspace switching.
- Command palette interaction.
- Split-view layout.
- Shields status control as a presentation setting.

## Important limitations

- The repository contains a React component and stylesheet, not a browser engine or web-rendering runtime.
- The Shields control is a UI toggle only. It does not intercept requests, block advertisements, or filter network traffic.
- A real browsing surface requires an approved browser engine or an explicitly supported embed/runtime integration.
- Browser privacy guarantees, cookie isolation, certificate handling, download scanning, extension sandboxing, and network filtering must not be claimed until implemented and independently tested.

## Source layout

- src/components/VesperBrowser.jsx — main React workspace component.
- src/styles/vesper.css — component styles.

## Integration

The source expects a host React application. The repository currently does not include a package manifest or a complete standalone development server. A host app should provide React and React DOM, import the component, and include the Vesper stylesheet.

Example:

```jsx
import VesperBrowser from "./components/VesperBrowser";
import "./styles/vesper.css";

export default function BrowserPage() {
  return <VesperBrowser initialWorkspace="dev" />;
}
```

The component's props and behavior should be treated as implementation-specific until covered by a public API contract.

## Recommended production roadmap

1. Add a package manifest, pinned dependencies, and a reproducible Vite build.
2. Add component tests for workspace switching, tabs, command palette, and split view.
3. Add keyboard navigation, focus management, and reduced-motion checks.
4. Define a browser-engine integration contract before presenting any address bar or page content as real web navigation.
5. If Shields becomes functional, implement request interception through a trusted browser engine, transparent rule management, allowlists, and privacy-preserving diagnostics.
6. Publish a versioned package and demo only after CI, accessibility checks, and browser integration tests pass.

## NOVA integration

- [Vesper product page in Fleet](https://fleet.novacode.win/vesper/)
- [Vesper source repository](https://github.com/ebk1996/vesper)
- [NOVA Engineering Resource Library](https://fleet.novacode.win/resource-library/)

## Security

Do not place browser-engine privileges, proxy credentials, extension permissions, or network filtering in a UI-only layer. Keep privileged browser services isolated from renderer content and document every capability granted to extensions or embedded pages.
