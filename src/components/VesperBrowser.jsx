import React, { useEffect, useMemo, useRef, useState } from "react";
import "../styles/vesper.css";

const WORKSPACES = [
  { id: "personal", name: "Personal", accent: "#38bdf8" },
  { id: "dev", name: "Dev", accent: "#22d3ee" },
  { id: "research", name: "Research", accent: "#34d399" }
];
const STORAGE_KEY = "nova.vesper.workspace.v2";
const MAX_TABS = 8;
const START_URL = "vesper://start";
const makeId = () => globalThis.crypto?.randomUUID?.() || "tab-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
const DEFAULT_TABS = [
  { id: "start", workspace: "personal", url: START_URL, title: "Vesper Start", icon: "✦" },
  { id: "fleet", workspace: "personal", url: "https://fleet.novacode.win/", title: "NOVA Launchpad", icon: "🚀" },
  { id: "docs", workspace: "dev", url: "https://developer.mozilla.org/", title: "Developer Docs", icon: "⌘" }
];

function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved || !Array.isArray(saved.tabs)) return { workspace: "personal", activeTabId: "start", tabs: DEFAULT_TABS };
    const tabs = [];
    for (const ws of WORKSPACES) {
      const group = saved.tabs.filter(tab => tab && tab.workspace === ws.id && typeof tab.id === "string" && typeof tab.url === "string").slice(-MAX_TABS);
      tabs.push(...group.map(tab => ({
        id: tab.id.slice(0, 100),
        workspace: ws.id,
        url: tab.url,
        title: String(tab.title || "New tab").slice(0, 180),
        icon: "◉"
      })));
    }
    return {
      workspace: WORKSPACES.some(ws => ws.id === saved.workspace) ? saved.workspace : "personal",
      activeTabId: tabs.some(tab => tab.id === saved.activeTabId) ? saved.activeTabId : (tabs[0]?.id || "start"),
      tabs: tabs.length ? tabs : DEFAULT_TABS
    };
  } catch {
    return { workspace: "personal", activeTabId: "start", tabs: DEFAULT_TABS };
  }
}

function normalizeUrl(value) {
  const input = String(value || "").trim();
  if (!input) return null;
  if (input === START_URL) return START_URL;
  let candidate = input;
  if (!/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(candidate)) {
    candidate = /\s/.test(candidate) || !candidate.includes(".")
      ? "https://duckduckgo.com/?q=" + encodeURIComponent(candidate)
      : "https://" + candidate;
  }
  try {
    const url = new URL(candidate);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function isDesktop() {
  return typeof window !== "undefined" && Boolean(window.vesperDesktop);
}

function BrowserFrame({ tab, onBlocked }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [tab.url]);
  return (
    <div className="vesper-frame-wrap">
      {failed ? (
        <div className="vesper-pane">
          <p className="vesper-pane-kicker">SITE UNAVAILABLE IN EMBEDDED MODE</p>
          <h2>Open this page in a full browser tab</h2>
          <p>This website may block iframe embedding. Vesper Desktop can load it in its isolated Chromium browser surface.</p>
          <button className="vesper-btn" type="button" onClick={() => onBlocked(tab.url)}>Open externally ↗</button>
        </div>
      ) : (
        <>
          <iframe
            key={tab.id + tab.url}
            title={tab.title || "Vesper web page"}
            src={tab.url}
            referrerPolicy="no-referrer"
            sandbox="allow-forms allow-scripts allow-popups"
            onError={() => setFailed(true)}
          />
          <div className="vesper-frame-note">If the site refuses embedding, choose Open externally. Web security headers are controlled by the destination site.</div>
        </>
      )}
    </div>
  );
}

export default function VesperBrowser({ initialWorkspace = "personal" }) {
  const initial = useMemo(loadSaved, []);
  const safeInitialWorkspace = WORKSPACES.some(ws => ws.id === initialWorkspace) ? initialWorkspace : initial.workspace;
  const [workspace, setWorkspace] = useState(safeInitialWorkspace);
  const [tabs, setTabs] = useState(initial.tabs);
  const [activeTabId, setActiveTabId] = useState(() =>
    initial.tabs.some(tab => tab.id === initial.activeTabId) ? initial.activeTabId :
      (initial.tabs.find(tab => tab.workspace === safeInitialWorkspace)?.id || initial.tabs[0].id)
  );
  const [splitView, setSplitView] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [omnibox, setOmnibox] = useState("");
  const [status, setStatus] = useState("Vesper workspace ready");
  const surfaceRef = useRef(null);
  const createdDesktopTabs = useRef(new Set());

  const visibleTabs = tabs.filter(tab => tab.workspace === workspace);
  const activeTab = visibleTabs.find(tab => tab.id === activeTabId) || visibleTabs[0] || tabs[0];
  const secondaryTab = splitView ? visibleTabs.find(tab => tab.id !== activeTab?.id) : null;
  const currentWs = WORKSPACES.find(ws => ws.id === workspace) || WORKSPACES[0];
  const desktop = isDesktop();

  useEffect(() => {
    if (!visibleTabs.some(tab => tab.id === activeTabId) && visibleTabs[0]) setActiveTabId(visibleTabs[0].id);
  }, [workspace, tabs, activeTabId, visibleTabs]);

  useEffect(() => {
    setOmnibox(activeTab?.url === START_URL ? "" : (activeTab?.url || ""));
  }, [activeTab?.id, activeTab?.url]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ workspace, activeTabId, tabs }));
    } catch {
      setStatus("Workspace storage is unavailable; current tabs remain open until this page closes.");
    }
  }, [workspace, activeTabId, tabs]);

  useEffect(() => {
    if (!desktop) return;
    const api = window.vesperDesktop;
    for (const tab of tabs) {
      if (tab.url === START_URL || createdDesktopTabs.current.has(tab.id)) continue;
      createdDesktopTabs.current.add(tab.id);
      api.createTab({ id: tab.id, url: tab.url }).catch(error => {
        createdDesktopTabs.current.delete(tab.id);
        setStatus("Could not open " + tab.title + ": " + error.message);
      });
    }
  }, [desktop, tabs]);

  useEffect(() => {
    if (!desktop) return;
    const api = window.vesperDesktop;
    const offOpened = api.onTabOpened(payload => {
      setTabs(previous => previous.some(tab => tab.id === payload.id) ? previous : [
        ...previous.filter(tab => tab.workspace === workspace).slice(0, MAX_TABS - 1),
        { id: payload.id, workspace, url: payload.url, title: payload.title || "New tab", icon: "◉" }
      ]);
      setWorkspace(workspace);
      setActiveTabId(payload.id);
      createdDesktopTabs.current.add(payload.id);
    });
    const offState = api.onTabState(payload => {
      setTabs(previous => previous.map(tab => tab.id === payload.id
        ? { ...tab, title: String(payload.title || tab.title).slice(0, 180), url: payload.url || tab.url }
        : tab));
    });
    const offError = api.onTabError(payload => setStatus(payload.message || "A browser tab encountered an error."));
    return () => { offOpened(); offState(); offError(); };
  }, [desktop, workspace]);

  useEffect(() => {
    if (!desktop || !surfaceRef.current) return undefined;
    const surface = surfaceRef.current;
    const syncLayout = () => {
      const rect = surface.getBoundingClientRect();
      const layout = [];
      const add = (tab, left, width) => {
        if (!tab || tab.url === START_URL) return;
        layout.push({
          id: tab.id,
          x: Math.round(left),
          y: Math.round(rect.top),
          width: Math.max(0, Math.round(width)),
          height: Math.max(0, Math.round(rect.height))
        });
      };
      if (secondaryTab) {
        const half = rect.width / 2;
        add(activeTab, rect.left, half);
        add(secondaryTab, rect.left + half, half);
      } else {
        add(activeTab, rect.left, rect.width);
      }
      window.vesperDesktop.setLayout(layout);
    };
    const observer = new ResizeObserver(syncLayout);
    observer.observe(surface);
    window.addEventListener("resize", syncLayout);
    syncLayout();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", syncLayout);
      window.vesperDesktop.setLayout([]);
    };
  }, [desktop, activeTab?.id, activeTab?.url, secondaryTab?.id, splitView]);

  useEffect(() => {
    const onKeyDown = event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCmdOpen(open => !open);
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "t") {
        event.preventDefault();
        addTab();
      } else if (event.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const addTab = (url = START_URL) => {
    const count = tabs.filter(tab => tab.workspace === workspace).length;
    if (count >= MAX_TABS) {
      setStatus("This workspace has reached its eight-tab limit. Close a tab before opening another.");
      return;
    }
    const tab = { id: makeId(), workspace, url, title: url === START_URL ? "New tab" : url, icon: "✦" };
    setTabs(previous => [...previous, tab]);
    setActiveTabId(tab.id);
    setStatus("New tab opened");
  };

  const closeTab = async (id, event) => {
    event?.stopPropagation();
    const currentWorkspaceTabs = tabs.filter(tab => tab.workspace === workspace);
    if (currentWorkspaceTabs.length <= 1) {
      setStatus("Keep at least one tab open in each workspace.");
      return;
    }
    const next = tabs.filter(tab => tab.id !== id);
    setTabs(next);
    if (desktop) {
      await window.vesperDesktop.closeTab(id).catch(() => {});
      createdDesktopTabs.current.delete(id);
    }
    if (activeTabId === id) setActiveTabId(next.find(tab => tab.workspace === workspace)?.id || next[0].id);
  };

  const selectTab = tab => {
    setWorkspace(tab.workspace);
    setActiveTabId(tab.id);
    setCmdOpen(false);
  };

  const navigate = async value => {
    const url = normalizeUrl(value);
    if (!url) {
      setStatus("Enter a valid HTTP or HTTPS address, or a search query.");
      return;
    }
    if (desktop && url !== START_URL) {
      try {
        if (!createdDesktopTabs.current.has(activeTab.id)) {
          await window.vesperDesktop.createTab({ id: activeTab.id, url });
          createdDesktopTabs.current.add(activeTab.id);
        } else {
          await window.vesperDesktop.navigate({ id: activeTab.id, url });
        }
      } catch (error) {
        setStatus("Navigation failed: " + error.message);
        return;
      }
    }
    setTabs(previous => previous.map(tab => tab.id === activeTab.id
      ? { ...tab, url, title: url === START_URL ? "Vesper Start" : new URL(url).hostname }
      : tab));
    setStatus("Loaded " + url);
  };

  const openExternal = url => {
    if (desktop) window.vesperDesktop.openExternal(url).catch(error => setStatus(error.message));
    else window.open(url, "_blank", "noopener,noreferrer");
  };

  const historyAction = action => {
    if (desktop) {
      const method = action === "back" ? "back" : action === "forward" ? "forward" : "reload";
      window.vesperDesktop[method](activeTab.id);
    } else {
      setStatus("History controls are available in Vesper Desktop. Use the destination site's own navigation in embedded mode.");
    }
  };

  const filteredTabs = tabs.filter(tab =>
    (tab.title + " " + tab.url + " " + tab.workspace).toLowerCase().includes(cmdQuery.toLowerCase())
  );

  return (
    <div className="vesper-shell" style={{ "--vesper-accent": currentWs.accent }}>
      <aside className="vesper-sidebar" aria-label="Vesper workspaces and tabs">
        <div className="vesper-brand"><span className="vesper-logo" aria-hidden="true">✦</span><strong>Vesper</strong></div>
        <div className="vesper-workspaces" role="group" aria-label="Workspaces">
          {WORKSPACES.map(ws => (
            <button key={ws.id} type="button" className={ws.id === workspace ? "active" : ""}
              aria-pressed={ws.id === workspace} onClick={() => {
                setWorkspace(ws.id);
                const first = tabs.find(tab => tab.workspace === ws.id);
                if (first) setActiveTabId(first.id);
              }}>{ws.name}</button>
          ))}
        </div>
        <div className="vesper-tabs" role="group" aria-label={currentWs.name + " tabs"}>
          {visibleTabs.map(tab => (
            <div key={tab.id} className={"vesper-tab-row " + (tab.id === activeTab.id ? "active" : "")}>
              <button type="button" className="vesper-tab" aria-current={tab.id === activeTab.id ? "page" : undefined}
                title={tab.title} onClick={() => selectTab(tab)}>
                <span aria-hidden="true">{tab.icon || "◉"}</span><span className="vesper-tab-title">{tab.title}</span>
              </button>
              <button type="button" className="vesper-tab-close" aria-label={"Close " + tab.title}
                onClick={event => closeTab(tab.id, event)} disabled={visibleTabs.length <= 1}>×</button>
            </div>
          ))}
        </div>
        <div className="vesper-sidebar-footer">
          <span className="vesper-tab-count">{visibleTabs.length} / {MAX_TABS} tabs</span>
          <button className="vesper-new-tab" type="button" onClick={() => addTab()} disabled={visibleTabs.length >= MAX_TABS}>＋ New Tab</button>
        </div>
      </aside>
      <main className="vesper-main">
        <header className="vesper-toolbar">
          <button className="vesper-btn" type="button" title="Back" onClick={() => historyAction("back")}>←</button>
          <button className="vesper-btn" type="button" title="Forward" onClick={() => historyAction("forward")}>→</button>
          <button className="vesper-btn" type="button" title="Reload" onClick={() => historyAction("reload")}>↻</button>
          <form className="vesper-omnibox" onSubmit={event => { event.preventDefault(); navigate(omnibox); }}>
            <span aria-hidden="true">⌁</span>
            <input aria-label="Address or search" placeholder="Search or enter a website address" value={omnibox}
              onChange={event => setOmnibox(event.target.value)} />
            <button className="vesper-btn" type="submit">Go</button>
          </form>
          <button className="vesper-btn" type="button" onClick={() => openExternal(activeTab.url)} disabled={activeTab.url === START_URL}>Open externally ↗</button>
          <button className="vesper-btn" type="button" aria-pressed={splitView}
            onClick={() => setSplitView(value => !value)} disabled={visibleTabs.length < 2}>Split</button>
          <button className="vesper-btn" type="button" onClick={() => setCmdOpen(true)} aria-haspopup="dialog">⌘K</button>
        </header>
        <section className={"vesper-viewport " + (splitView ? "split" : "")} ref={surfaceRef} aria-label="Browser content">
          {activeTab.url === START_URL ? (
            <div className="vesper-pane">
              <p className="vesper-pane-kicker">{currentWs.name} workspace</p>
              <h2>Welcome to Vesper</h2>
              <p>Open a website or search the web. Your tabs and workspaces stay organized on this device.</p>
              <div className="vesper-start-links">
                <button type="button" onClick={() => navigate("https://fleet.novacode.win/")}>NOVA Launchpad</button>
                <button type="button" onClick={() => navigate("https://github.com/")}>GitHub</button>
                <button type="button" onClick={() => navigate("https://developer.mozilla.org/")}>Developer Docs</button>
              </div>
            </div>
          ) : desktop ? null : (
            <BrowserFrame tab={activeTab} onBlocked={openExternal} />
          )}
          {splitView && secondaryTab && (desktop ? null : <BrowserFrame tab={secondaryTab} onBlocked={openExternal} />)}
        </section>
        <footer className="vesper-status"><span>{status}</span><span>{desktop ? "Desktop Chromium engine" : "Embedded web mode · iframe policies apply"} · {visibleTabs.length}/{MAX_TABS}</span></footer>
      </main>
      {cmdOpen && (
        <div className="vesper-cmd-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setCmdOpen(false); }}>
          <div className="vesper-cmd-modal" role="dialog" aria-modal="true" aria-label="Vesper command palette">
            <input autoFocus aria-label="Search tabs" placeholder="Search tabs and workspaces…" value={cmdQuery}
              onChange={event => setCmdQuery(event.target.value)} />
            <div className="vesper-cmd-list" role="listbox" aria-label="Matching tabs">
              {filteredTabs.map(tab => (
                <button key={tab.id} type="button" className="vesper-cmd-item" role="option"
                  aria-selected={tab.id === activeTab.id} onClick={() => selectTab(tab)}>
                  <span>{tab.icon} {tab.title}</span><small>{tab.workspace}</small>
                </button>
              ))}
              {!filteredTabs.length && <p className="vesper-cmd-empty">No matching tabs. Try another search.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
