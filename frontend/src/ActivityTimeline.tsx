import { useCallback, useEffect, useMemo, useState } from "react";
import {
  NODE_LABEL,
  type NodeKey,
  type ReplicationEntry,
  type TxRecord,
  fetchReplicationLog,
} from "./api";
import StatusBadge from "./StatusBadge";

interface Props {
  history: TxRecord[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onClear: () => void;
}

const NODE_KEYS: NodeKey[] = ["node1", "node2", "node3"];

interface LogLine {
  ts: string;
  kind: "client" | "replication";
  text: string;
  tone: "ok" | "bad" | "warn" | "info";
}

function fmtTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toISOString().split("T")[1].replace("Z", "");
}

export default function ActivityTimeline({ history, selectedId, onSelect, onClear }: Props) {
  const [repl, setRepl] = useState<ReplicationEntry[]>([]);
  const [selectedRepl, setSelectedRepl] = useState<ReplicationEntry[]>([]);
  const [auto, setAuto] = useState(true);
  const [loadingLog, setLoadingLog] = useState(false);

  const selected = useMemo(() => history.find((h) => h.id === selectedId) ?? null, [history, selectedId]);

  const refreshLog = useCallback(async () => {
    setLoadingLog(true);
    const all = await Promise.all(NODE_KEYS.map((k) => fetchReplicationLog(k, 40)));
    const merged: ReplicationEntry[] = [];
    all.forEach((entries, i) => {
      entries.forEach((e) => merged.push({ ...e, source_node: NODE_KEYS[i].replace("node", "") }));
    });
    merged.sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
    setRepl(merged.slice(0, 80));
    setLoadingLog(false);
  }, []);

  const refreshSelected = useCallback(async () => {
    if (!selected?.backendTxId) {
      setSelectedRepl([]);
      return;
    }
    const all = await Promise.all(NODE_KEYS.map((k) => fetchReplicationLog(k, 10, selected.backendTxId!)));
    const merged: ReplicationEntry[] = [];
    all.forEach((entries, i) => {
      entries.forEach((e) => merged.push({ ...e, source_node: NODE_KEYS[i].replace("node", "") }));
    });
    setSelectedRepl(merged);
  }, [selected?.backendTxId]);

  useEffect(() => {
    void refreshLog();
  }, [refreshLog]);

  useEffect(() => {
    if (!auto) return;
    const t = setInterval(() => {
      void refreshLog();
      void refreshSelected();
    }, 4000);
    return () => clearInterval(t);
  }, [auto, refreshLog, refreshSelected]);

  useEffect(() => {
    void refreshSelected();
  }, [refreshSelected, selected?.status]);

  // Activity log: only events that actually happened (client-observed tx events + backend replication-log rows).
  const lines: LogLine[] = useMemo(() => {
    const out: LogLine[] = [];
    for (const r of history) {
      out.push({
        ts: r.startedAt,
        kind: "client",
        tone: "info",
        text: `${r.id} started: ${r.label} via ${r.entryNode.toUpperCase()}`,
      });
      if (r.finishedAt) {
        out.push({
          ts: r.finishedAt,
          kind: "client",
          tone: r.status === "COMMITTED" ? "ok" : r.status === "ABORTED" ? "warn" : "bad",
          text: `${r.id} ${r.status}${r.servedBy ? ` on ${r.servedBy.toUpperCase()}` : ""}: ${r.message}`,
        });
      }
    }
    for (const e of repl) {
      out.push({
        ts: e.created_at ?? "",
        kind: "replication",
        tone: e.status === "SYNCED" ? "ok" : "warn",
        text: `Node ${e.source_node} replication ${e.operation} trip #${e.trip_id} → Node ${e.target_node}: ${e.status} (${e.tx_id.slice(0, 8)})`,
      });
    }
    return out.sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, 120);
  }, [history, repl]);

  return (
    <section className="dash-section" id="timeline">
      <div className="dash-section-head">
        <h2>Transaction Timeline &amp; Activity Logs</h2>
        <div className="queue-actions">
          <label className="check-inline">
            <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Auto-refresh
          </label>
          <button className="btn btn-ghost btn-sm" onClick={() => void refreshLog()} disabled={loadingLog}>
            ↻ Refresh
          </button>
          <button className="btn btn-ghost btn-sm" onClick={onClear} disabled={history.length === 0}>
            Clear session history
          </button>
        </div>
      </div>

      <div className="split">
        <div className="panel-card" style={{ padding: 0, overflow: "hidden" }}>
          <h3 className="card-title" style={{ padding: "0.9rem 1rem 0" }}>
            Transactions (this session)
          </h3>
          {history.length === 0 ? (
            <div className="empty-state">No transactions executed yet.</div>
          ) : (
            <div className="table-wrapper" style={{ border: "none", borderRadius: 0, maxHeight: 360, overflowY: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>Time (UTC)</th>
                    <th>Tx</th>
                    <th>Op</th>
                    <th>Trip</th>
                    <th>Node</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((r) => (
                    <tr
                      key={r.id}
                      className={`clickable ${selectedId === r.id ? "row-selected" : ""}`}
                      onClick={() => onSelect(r.id)}
                    >
                      <td className="mono">{fmtTime(r.startedAt)}</td>
                      <td className="mono">{r.backendTxId ? r.backendTxId.slice(0, 8) : r.id}</td>
                      <td>{r.op}</td>
                      <td className="mono">{r.tripId ?? "—"}</td>
                      <td className="mono">{r.servedBy ? r.servedBy.toUpperCase() : r.entryNode.toUpperCase()}</td>
                      <td>
                        <StatusBadge status={r.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="panel-card">
          <h3 className="card-title">Transaction details</h3>
          {!selected ? (
            <div className="empty-state">Select a transaction to inspect it.</div>
          ) : (
            <>
              <dl className="kv">
                <dt>Client ID</dt>
                <dd className="mono">{selected.id}</dd>
                <dt>Backend tx_id</dt>
                <dd className="mono">{selected.backendTxId ?? "— (reads have no backend tx_id)"}</dd>
                <dt>Description</dt>
                <dd className="mono">{selected.label}</dd>
                <dt>Status</dt>
                <dd>
                  <StatusBadge status={selected.status} /> {selected.httpStatus ? `HTTP ${selected.httpStatus}` : ""}
                </dd>
                <dt>Routing</dt>
                <dd>{selected.routing}</dd>
                <dt>Entry → processed</dt>
                <dd className="mono">
                  {selected.entryNode.toUpperCase()} → {selected.servedBy ? selected.servedBy.toUpperCase() : "—"}
                </dd>
                <dt>Isolation</dt>
                <dd>{selected.isolation}</dd>
                <dt>Started</dt>
                <dd className="mono">{selected.startedAt}</dd>
                <dt>Finished</dt>
                <dd className="mono">{selected.finishedAt ?? "—"}</dd>
                <dt>Duration</dt>
                <dd className="mono">{selected.durationMs !== null ? `${selected.durationMs} ms` : "—"}</dd>
                <dt>Source</dt>
                <dd>
                  {selected.source}
                  {selected.batchId ? ` (${selected.batchId})` : ""}
                </dd>
                <dt>Result</dt>
                <dd>{selected.message}</dd>
              </dl>

              {selected.replicateTo && (
                <>
                  <h4 className="card-subtitle">Replication (from backend replication_log)</h4>
                  {selectedRepl.length === 0 ? (
                    <div className="muted">No replication-log row found yet for this tx_id.</div>
                  ) : (
                    selectedRepl.map((e) => (
                      <div key={`${e.source_node}-${e.log_id}`} className="repl-line">
                        Node {e.source_node} → {NODE_LABEL[`node${e.target_node}` as NodeKey] ?? `Node ${e.target_node}`}:{" "}
                        <span className={`tx-status ${e.status === "SYNCED" ? "tx-COMMITTED" : "tx-RUNNING"}`}>
                          {e.status}
                        </span>{" "}
                        <span className="mono muted">{fmtTime(e.created_at)}</span>
                      </div>
                    ))
                  )}
                </>
              )}

              <details className="raw">
                <summary>Raw backend response</summary>
                <pre>{JSON.stringify(selected.response, null, 2)}</pre>
              </details>
            </>
          )}
        </div>
      </div>

      <div className="panel-card" style={{ marginTop: "1rem" }}>
        <h3 className="card-title">System activity log</h3>
        {lines.length === 0 ? (
          <div className="empty-state">No activity yet.</div>
        ) : (
          <ul className="activity-log">
            {lines.map((l, i) => (
              <li key={i} className={`log-${l.tone}`}>
                <span className="mono log-ts">{fmtTime(l.ts)}</span>
                <span className={`log-kind log-kind-${l.kind}`}>{l.kind === "client" ? "TX" : "REPL"}</span>
                <span>{l.text}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="hint" style={{ marginTop: "0.6rem" }}>
          TX lines are recorded by this dashboard from real backend responses. REPL lines come from each node's
          replication_log table (SYNCED / PENDING).
        </p>
      </div>
    </section>
  );
}