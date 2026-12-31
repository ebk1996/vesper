import React, { useState, useEffect } from "react";
import "../styles/vesper.css";

const WORKSPACES = [
  { id: "personal", name: "Personal", accent: "#38bdf8" },
  { id: "dev", name: "Dev", accent: "#22d3ee" },
  { id: "research", name: "Research", accent: "#34d399" }
];

const DEFAULT_TABS = [
  { id: "t1", workspace: "personal", url: "vesper://start", title: "Vesper Start", icon: "✦" },
  { id: "t2", workspace: "personal", url: "https://fleet.novacode.win", title: "NOVA Fleet", icon: "🚀" },
  { id: "t3", workspace: "dev", url: "vesper://docs", title: "DevDocs", icon: "📘" },
  { id: "t4", workspace: "research", url: "vesper://notes", title: "Scratchpad", icon: "📝" }
];

export default function VesperBrowser({ initialWorkspace = "personal" }) {
  const safeInitialWorkspace = WORKSPACES.some((ws) => ws.id === initialWorkspace) ? initialWorkspace : "personal";
  const [workspace, setWorkspace] = useState(safeInitialWorkspace);
  const [tabs, setTabs] = useState(DEFAULT_TABS);
  const [activeTabId, setActiveTabId] = useState(() =>
    DEFAULT_TABS.find((tab) => tab.workspace === safeInitialWorkspace)?.id || DEFAULT_TABS[0].id
  );
  const [shieldsEnabled, setShieldsEnabled] = useState(true);
  const [splitView, setSplitView] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [omnibox, setOmnibox] = useState("vesper://start");

  const visibleTabs = tabs.filter((tab) => tab.workspace === workspace);
  const activeTab = visibleTabs.find((tab) => tab.id === activeTabId) || visibleTabs[0] || tabs[0];
  const currentWs = WORKSPACES.find((ws) => ws.id === workspace) || WORKSPACES[0];

  useEffect(() => {
    if (!visibleTabs.some((tab) => tab.id === activeTabId) && visibleTabs[0]) {
      setActiveTabId(visibleTabs[0].id);
    }
  }, [workspace, tabs, activeTabId]);

  useEffect(() => {
    setOmnibox(activeTab.url);
  }, [activeTab.url]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCmdOpen((open) => !open);
      } else if (event.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const addTab = () => {
    const unique = globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${tabs.length.toString(36)}`;
    const id = `t-${unique}`;
    setTabs((previous) => [...previous, { id, workspace, url: "vesper://start", title: "New Tab", icon: "✦" }]);
    setActiveTabId(id);
  };

  const closeTab = (id, event) => {
    event.stopPropagation();
    if (tabs.length <= 1) return;
    const next = tabs.filter((tab) => tab.id !== id);
    setTabs(next);
    if (activeTabId === id) {
      const nextVisible = next.find((tab) => tab.workspace === workspace) || next[0];
      setWorkspace(nextVisible.workspace);
      setActiveTabId(nextVisible.id);
    }
  };

  const handleNavigate = (event) => {
    event.preventDefault();
    const nextUrl = omnibox.trim();
    if (!nextUrl) return;
    setTabs((previous) =>
      previous.map((tab) => (tab.id === activeTab.id ? { ...tab, url: nextUrl, title: nextUrl } : tab))
    );
  };

  const selectTab = (tab) => {
    setWorkspace(tab.workspace);
    setActiveTabId(tab.id);
    setCmdOpen(false);
  };

  return (
    <div className="vesper-shell" style={{ "--vesper-accent": currentWs.accent }}>
      <aside className="vesper-sidebar" aria-label="Vesper workspaces and tabs">
        <div className="vesper-brand">
          <span className="vesper-logo" aria-hidden="true">V</span>
          <strong>Vesper</strong>
        </div>
        <div className="vesper-workspaces" role="group" aria-label="Workspaces">
          {WORKSPACES.map((ws) => (
            <button
              key={ws.id}
              type="button"
              className={ws.id === workspace ? "active" : ""}
              aria-pressed={ws.id === workspace}
              onClick={() => setWorkspace(ws.id)}
            >
              {ws.name}
            </button>
          ))}
        </div>
        <div className="vesper-tabs" role="group" aria-label={`${currentWs.name} tabs`}>
          {visibleTabs.map((tab) => (
            <div key={tab.id} className={`vesper-tab-row ${tab.id === activeTabId ? "active" : ""}`}>
              <button
                type="button"
                className="vesper-tab"
                aria-current={tab.id === activeTabId ? "page" : undefined}
                title={tab.title}
                onClick={() => setActiveTabId(tab.id)}
              >
                <span aria-hidden="true">{tab.icon}</span>
                <span className="vesper-tab-title">{tab.title}</span>
              </button>
              <button
                type="button"
                className="vesper-tab-close"
                aria-label={`Close ${tab.title}`}
                onClick={(event) => closeTab(tab.id, event)}
                disabled={tabs.length <= 1}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <button className="vesper-new-tab" type="button" onClick={addTab}>＋ New Tab</button>
      </aside>
      <main className="vesper-main">
        <header className="vesper-toolbar">
          <form className="vesper-omnibox" onSubmit={handleNavigate}>
            <span aria-hidden="true">⌁</span>
            <input aria-label="Address or workspace location" value={omnibox} onChange={(event) => setOmnibox(event.target.value)} />
            <button
              type="button"
              className={`vesper-shield ${shieldsEnabled ? "on" : "off"}`}
              aria-pressed={shieldsEnabled}
              title="Presentation control only; network filtering is not implemented"
              onClick={() => setShieldsEnabled((enabled) => !enabled)}
            >
              ◈ {shieldsEnabled ? "ON" : "OFF"}
            </button>
          </form>
          <button className="vesper-btn" type="button" aria-pressed={splitView} onClick={() => setSplitView((value) => !value)}>⊞ Split</button>
          <button className="vesper-btn" type="button" onClick={() => setCmdOpen(true)} aria-haspopup="dialog">⌘K</button>
        </header>
        <section className={`vesper-viewport ${splitView ? "split" : ""}`} aria-label="Workspace content">
          <div className="vesper-pane" aria-live="polite">
            <p className="vesper-pane-kicker">{currentWs.name} workspace</p>
            <h2>{activeTab.title}</h2>
            <p>Active location: <code>{activeTab.url}</code></p>
            <p>Shields presentation setting is <strong>{shieldsEnabled ? "ON" : "OFF"}</strong>. Network request filtering is not implemented in this workspace shell.</p>
          </div>
          {splitView && (
            <div className="vesper-pane vesper-pane-secondary">
              <p className="vesper-pane-kicker">SECONDARY PANE</p>
              <h2>Split View</h2>
              <p>Side-by-side workspace layout preview.</p>
            </div>
          )}
        </section>
      </main>
      {cmdOpen && (
        <div className="vesper-cmd-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setCmdOpen(false);
        }}>
          <div className="vesper-cmd-modal" role="dialog" aria-modal="true" aria-label="Vesper command palette">
            <input
              autoFocus
              aria-label="Search tabs"
              placeholder="Jump to tab or run command..."
              value={cmdQuery}
              onChange={(event) => setCmdQuery(event.target.value)}
            />
            <div className="vesper-cmd-list" role="listbox" aria-label="Matching tabs">
              {tabs.filter((tab) => tab.title.toLowerCase().includes(cmdQuery.toLowerCase())).map((tab) => (
                <button key={tab.id} type="button" className="vesper-cmd-item" role="option" aria-selected={tab.id === activeTabId} onClick={() => selectTab(tab)}>
                  <span>{tab.icon} {tab.title}</span><small>{tab.workspace}</small>
                </button>
              ))}
              {tabs.every((tab) => !tab.title.toLowerCase().includes(cmdQuery.toLowerCase())) && (
                <p className="vesper-cmd-empty">No matching tabs. Try another search.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
