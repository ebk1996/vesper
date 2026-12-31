# Vesper

Vesper is a browser-style workspace shell with Personal, Dev, and Research workspaces, vertical tabs, a command palette, split view, and a Shields status control.

## Source
- `src/components/VesperBrowser.jsx` — React workspace component.
- `src/styles/vesper.css` — component stylesheet.

## Use
Import the component from your React application:

```jsx
import VesperBrowser from "./components/VesperBrowser";

export default function BrowserPage() {
  return <VesperBrowser initialWorkspace="dev" />;
}
```

## Scope and limitations
This repository contains a browser workspace UI, not a bundled Chromium engine. The current Shields control is a UI toggle only; it does not intercept or block network requests. The component's content area is a workspace shell, not a general-purpose web renderer.