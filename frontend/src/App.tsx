import { useCallback, useEffect, useRef, useState } from "react";
import ActivityTimeline from "./ActivityTimeline";
import AutomatedScenarios from "./AutomatedScenarios";
import ConcurrentWorkspace from "./ConcurrentWorkspace";
import CrudWorkspace from "./CrudWorkspace";
import SystemOverview from "./SystemOverview";
import { fetchAllHealth, type IsolationLevel, type NodeHealth, type TxRecord } from "./api";

const ISOLATION_DESCRIPTIONS: Record<IsolationLevel, string> = {
  "READ COMMITTED": "Each statement sees the latest committed data; row locks serialize concurrent writers.",
  "REPEATABLE READ": "One consistent snapshot per transaction; conflicting concurrent updates abort and retry.",
  SERIALIZABLE: "Strictest level; detects read/write anomalies between concurrent transactions.",
};

const MAX_HISTORY = 200;

export default function App() {
  const [isolation, setIsolation] = useState<IsolationLevel>("REPEATABLE READ");
  const [health, setHealth] = useState<NodeHealth[]>([]);
  const [healthLoaded, setHealthLoaded] = useState(false);
  const [history, setHistory] = useState<TxRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scenariosOpen, setScenariosOpen] = useState(false);
  const [scenariosMounted, setScenariosMounted] = useState(false);
  const timelineRef = useRef<HTMLDivElement | null>(null);

  const refreshHealth = useCallback(async () => {
    setHealth(await fetchAllHealth());
    setHealthLoaded(true);
  }, []);

  useEffect(() => {
    void refreshHealth();
    const t = setInterval(() => void refreshHealth(), 5000);
    return () => clearInterval(t);
  }, [refreshHealth]);

  // Insert a new record (RUNNING) or replace the existing one (final state).
  const upsertTx = useCallback((rec: TxRecord) => {
    setHistory((prev) => {
      const idx = prev.findIndex((p) => p.id === rec.id);
      if (idx === -1) return [rec, ...prev].slice(0, MAX_HISTORY);
      const next = prev.slice();
      next[idx] = rec;
      return next;
    });
    if (rec.status !== "RUNNING") void refreshHealth();
  }, [refreshHealth]);

  const selectTx = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) timelineRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  return (
    <div className="app-container">
      <header className="dash-header">
        <div>
          <div className="hero-badge">NYC Green Taxi • 3-Node Distributed Database</div>
          <h1 className="hero-title">Distributed Transaction Management Dashboard</h1>
          <p className="hero-subtitle">
            Central + horizontal fragmentation • row locking • transactional-outbox replication and recovery
          </p>
        </div>
        <div className="iso-box">
          <label htmlFor="iso">Isolation level (sent with every transaction)</label>
          <select
            id="iso"
            className="select-field"
            value={isolation}
            onChange={(e) => setIsolation(e.target.value as IsolationLevel)}
          >
            <option value="READ COMMITTED">READ COMMITTED</option>
            <option value="REPEATABLE READ">REPEATABLE READ</option>
            <option value="SERIALIZABLE">SERIALIZABLE</option>
          </select>
          <span className="hint">{ISOLATION_DESCRIPTIONS[isolation]}</span>
        </div>
      </header>

      <SystemOverview health={health} loaded={healthLoaded} onRefresh={() => void refreshHealth()} />

      <CrudWorkspace isolation={isolation} onTxUpdate={upsertTx} onSelect={selectTx} />

      <ConcurrentWorkspace isolation={isolation} onTxUpdate={upsertTx} onSelect={selectTx} />

      <div ref={timelineRef}>
        <ActivityTimeline
          history={history}
          selectedId={selectedId}
          onSelect={selectTx}
          onClear={() => {
            setHistory([]);
            setSelectedId(null);
          }}
        />
      </div>

      <section className="dash-section">
        <button
          type="button"
          className="accordion-toggle"
          aria-expanded={scenariosOpen}
          onClick={() => {
            setScenariosOpen((o) => !o);
            setScenariosMounted(true);
          }}
        >
          <span>Automated Test Scenarios</span>
          <span className="chev">{scenariosOpen ? "▲" : "▼"}</span>
        </button>
        {scenariosMounted && (
          <div className="accordion-body" hidden={!scenariosOpen}>
            <AutomatedScenarios />
          </div>
        )}
      </section>
    </div>
  );
}