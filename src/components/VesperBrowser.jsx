import React, { useState, useEffect } from "react";
import "../styles/vesper.css";

const WORKSPACES = [
  { id: "personal", name: "Personal", accent: "#7c5cff" },
  { id: "dev", name: "Dev", accent: "#0ea5e9" },
  { id: "research", name: "Research", accent: "#10b981" }
];

const DEFAULT_TABS = [
  { id: "t1", workspace: "personal", url: "vesper://start", title: "Vesper Start", icon: "✦" },
  { id: "t2", workspace: "personal", url: "https://fleet.novacode.win", title: "Nova Fleet", icon: "🚀" },
  { id: "t3", workspace: "dev", url: "vesper://docs", title: "DevDocs", icon: "📘" },
  { id: "t4", workspace: "research", url: "vesper://notes", title: "Scratchpad", icon: "📝" }
];

export default function VesperBrowser({ initialWorkspace = "personal" }) {
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [tabs, setTabs] = useState(DEFAULT_TABS);
  const [activeTabId, setActiveTabId] = useState("t1");
  const [shieldsEnabled, setShieldsEnabled] = useState(true);
  const [splitView, setSplitView] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [omnibox, setOmnibox] = useState("vesper://start");

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const visibleTabs = tabs.filter((t) => t.workspace === workspace);
  const currentWs = WORKSPACES.find((w) => w.id === workspace);

  useEffect(() => {
    setOmnibox(activeTab.url);
  }, [activeTab.url]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const addTab = () => {
    const id = `t-${Date.now()}`;
    setTabs((prev) => [...prev, { id, workspace, url: "vesper://start", title: "New Tab", icon: "✦" }]);
    setActiveTabId(id);
  };

  const closeTab = (id, e) => {
    e.stopPropagation();
    if (tabs.length <= 1) return;
    const next = tabs.filter((t) => t.id !== id);
    setTabs(next);
    if (activeTabId === id) setActiveTabId(next[0].id);
  };

  const handleNavigate = (e) => {
    e.preventDefault();
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, url: omnibox, title: omnibox } : t))
    );
  };

  return (
    <div className="vesper-shell" style={{ "--vesper-accent": currentWs.accent }}>
      <aside className="vesper-sidebar">
        <div className="vesper-brand">
          <span className="vesper-logo">V</span>
          <strong>Vesper</strong>
        </div>
        <div className="vesper-workspaces">
          {WORKSPACES.map((ws) => (
            <button key={ws.id} className={ws.id === workspace ? "active" : ""} onClick={() => setWorkspace(ws.id)}>
              {ws.name}
            </button>
          ))}
        </div>
        <div className="vesper-tabs">
          {visibleTabs.map((tab) => (
            <div key={tab.id} className={`vesper-tab ${tab.id === activeTabId ? "active" : ""}`} onClick={() => setActiveTabId(tab.id)}>
              <span>{tab.icon}</span>
              <span className="vesper-tab-title">{tab.title}</span>
              <button onClick={(e) => closeTab(tab.id, e)}>×</button>
            </div>
          ))}
        </div>
        <button className="vesper-new-tab" onClick={addTab}>＋ New Tab</button>
      </aside>
      <main className="vesper-main">
        <header className="vesper-toolbar">
          <form className="vesper-omnibox" onSubmit={handleNavigate}>
            <span>🔒</span>
            <input value={omnibox} onChange={(e) => setOmnibox(e.target.value)} />
            <button type="button" className={`vesper-shield ${shieldsEnabled ? "on" : "off"}`} onClick={() => setShieldsEnabled((v) => !v)}>
              🛡 {shieldsEnabled ? "ON" : "OFF"}
            </button>
          </form>
          <button className="vesper-btn" onClick={() => setSplitView((v) => !v)}>⊞ Split</button>
          <button className="vesper-btn" onClick={() => setCmdOpen(true)}>⌘K</button>
        </header>
        <section className={`vesper-viewport ${splitView ? "split" : ""}`}>
          <div className="vesper-pane">
            <h2>{activeTab.title}</h2>
            <p>Active URL: <code>{activeTab.url}</code></p>
            <p>Shields are <strong>{shieldsEnabled ? "active" : "paused"}</strong> in workspace <strong>{currentWs.name}</strong>.</p>
          </div>
          {splitView && <div className="vesper-pane"><h2>Split View</h2><p>Side-by-side browsing ready for Nova Fleet.</p></div>}
        </section>
      </main>
      {cmdOpen && (
        <div className="vesper-cmd-backdrop" onClick={() => setCmdOpen(false)}>
          <div className="vesper-cmd-modal" onClick={(e) => e.stopPropagation()}>
            <input autoFocus placeholder="Jump to tab or run command..." value={cmdQuery} onChange={(e) => setCmdQuery(e.target.value)} />
            <div className="vesper-cmd-list">
              {tabs.filter((t) => t.title.toLowerCase().includes(cmdQuery.toLowerCase())).map((t) => (
                <div key={t.id} className="vesper-cmd-item" onClick={() => { setWorkspace(t.workspace); setActiveTabId(t.id); setCmdOpen(false); }}>
                  <span>{t.icon} {t.title}</span><small>{t.workspace}</small>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}