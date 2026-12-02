import { useState } from "react";
import {
  type IsolationLevel,
  type TripConsistencyCheck,
  type TripData,
  type TxRecord,
  type TxSpec,
  type TxStatus,
  describeSpec,
  emptySpec,
  executeTx,
  fetchTripSnapshots,
  newId,
  resolveNode,
  validateSpec,
} from "./api";
import StatusBadge from "./StatusBadge";
import TxForm from "./TxForm";

interface QueueItem {
  qid: string;
  spec: TxSpec;
  status: TxStatus;
  record: TxRecord | null;
  selected: boolean;
}

interface BatchSummary {
  batchId: string;
  count: number;
  startSpreadMs: number;
  totalMs: number;
  overlapped: boolean;
  committed: number;
  aborted: number;
  failed: number;
}

interface BatchRow {
  txLabel: string;
  record: TxRecord;
}

interface Props {
  isolation: IsolationLevel;
  onTxUpdate: (rec: TxRecord) => void;
  onSelect: (id: string) => void;
}

function summarize(batchId: string, recs: TxRecord[]): BatchSummary {
  const starts = recs.map((r) => Date.parse(r.startedAt));
  const ends = recs.map((r) => (r.finishedAt ? Date.parse(r.finishedAt) : Date.parse(r.startedAt)));
  const firstEnd = Math.min(...ends);
  const lastStart = Math.max(...starts);
  return {
    batchId,
    count: recs.length,
    startSpreadMs: Math.max(...starts) - Math.min(...starts),
    totalMs: Math.max(...ends) - Math.min(...starts),
    overlapped: recs.length > 1 && lastStart < firstEnd,
    committed: recs.filter((r) => r.status === "COMMITTED").length,
    aborted: recs.filter((r) => r.status === "ABORTED").length,
    failed: recs.filter((r) => r.status === "FAILED").length,
  };
}

function extractTrip(response: unknown): TripData | null {
  if (!response || typeof response !== "object") return null;
  const r = response as { trip?: TripData };
  return r.trip ?? null;
}

function formatTripInline(trip: TripData | null): string {
  if (!trip) return "—";
  const parts: string[] = [];
  if (trip.fare_amount !== undefined && trip.fare_amount !== null) {
    parts.push(`fare=$${trip.fare_amount.toFixed(2)}`);
  }
  if (trip.tip !== undefined && trip.tip !== null) {
    parts.push(`tip=$${trip.tip.toFixed(2)}`);
  }
  if (trip.trip_distance !== undefined && trip.trip_distance !== null) {
    parts.push(`dist=${trip.trip_distance} mi`);
  }
  if (trip.passenger_count !== undefined && trip.passenger_count !== null) {
    parts.push(`pax=${trip.passenger_count}`);
  }
  return parts.length > 0 ? parts.join(", ") : "—";
}

export default function ConcurrentWorkspace({ isolation, onTxUpdate, onSelect }: Props) {
  const [spec, setSpec] = useState<TxSpec>(emptySpec("UPDATE"));
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [batch, setBatch] = useState<BatchSummary | null>(null);
  const [batchRows, setBatchRows] = useState<BatchRow[]>([]);
  const [resultTab, setResultTab] = useState<"per-tx" | "final-state">("per-tx");
  const [consistencyChecks, setConsistencyChecks] = useState<TripConsistencyCheck[]>([]);
  const [checkingNodes, setCheckingNodes] = useState(false);

  const patchItem = (qid: string, patch: Partial<QueueItem>) =>
    setQueue((q) => q.map((it) => (it.qid === qid ? { ...it, ...patch } : it)));

  function addOrSave() {
    const err = validateSpec(spec);
    setError(err);
    if (err) return;
    if (editing) {
      patchItem(editing, { spec, status: "QUEUED", record: null });
      setEditing(null);
    } else {
      setQueue((q) => [
        ...q,
        { qid: newId("Q"), spec, status: "QUEUED", record: null, selected: true },
      ]);
    }
    setSpec(emptySpec(spec.op));
  }

  function startEdit(item: QueueItem) {
    setEditing(item.qid);
    setSpec({ ...item.spec, fields: { ...item.spec.fields } });
    setError(null);
  }

  function remove(qid: string) {
    if (editing === qid) {
      setEditing(null);
      setSpec(emptySpec(spec.op));
    }
    setQueue((q) => q.filter((it) => it.qid !== qid));
  }

  async function verifyBatchTrips(tripIds: number[], delayMs = 500) {
    if (tripIds.length === 0) return;
    setCheckingNodes(true);
    if (delayMs > 0) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
    const checks = await Promise.all(tripIds.map((id) => fetchTripSnapshots(id)));
    setConsistencyChecks(checks);
    setCheckingNodes(false);
  }

  function launch(item: QueueItem, batchId: string | null): Promise<TxRecord> {
    return executeTx(item.spec, isolation, {
      source: "concurrent",
      batchId,
      onUpdate: (rec) => {
        onTxUpdate(rec);
        patchItem(item.qid, { status: rec.status, record: rec });
      },
    });
  }

  async function runOne(item: QueueItem) {
    await launch(item, null);
  }

  async function runSelectedConcurrently() {
    const indexed = queue
      .map((it, idx) => ({ it, txLabel: `T${idx + 1}` }))
      .filter(({ it }) => it.selected && it.status !== "RUNNING");
    if (indexed.length === 0) return;

    const batchId = newId("BATCH");
    setBatch(null);
    setBatchRows([]);
    setConsistencyChecks([]);

    const recs = await Promise.all(indexed.map(({ it }) => launch(it, batchId)));
    setBatch(summarize(batchId, recs));
    setBatchRows(indexed.map(({ txLabel }, i) => ({ txLabel, record: recs[i] })));

    const touchedTripIds = Array.from(
      new Set(recs.map((r) => r.tripId).filter((id): id is number => id !== null))
    );
    if (touchedTripIds.length > 0) {
      void verifyBatchTrips(touchedTripIds, 500);
    }
  }

  const selectedCount = queue.filter((it) => it.selected && it.status !== "RUNNING").length;
  const anyRunning = queue.some((it) => it.status === "RUNNING");
  const batchTripIds = Array.from(
    new Set(
      batchRows
        .map((row) => row.record.tripId)
        .filter((id): id is number => id !== null)
    )
  );

  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h2>Concurrent Transaction Workspace</h2>
        <span className="muted">Isolation: {isolation}</span>
      </div>

      <div className="split">
        <div className="panel-card">
          <h3 className="card-title">{editing ? "Edit queued transaction" : "Prepare a transaction"}</h3>
          <TxForm
            spec={spec}
            onChange={(s) => {
              setSpec(s);
              setError(null);
            }}
          />
          {error && <div className="msg msg-error">{error}</div>}
          <div className="form-actions">
            <button className="btn btn-primary" onClick={addOrSave}>
              {editing ? "Save changes" : "＋ Add to queue"}
            </button>
            {editing && (
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setEditing(null);
                  setSpec(emptySpec(spec.op));
                }}
              >
                Cancel edit
              </button>
            )}
          </div>
        </div>

        <div className="panel-card">
          <div className="queue-head">
            <h3 className="card-title">Pending queue ({queue.length})</h3>
            <div className="queue-actions">
              <button
                className="btn btn-ghost btn-sm"
                disabled={queue.length === 0}
                onClick={() => {
                  const all = queue.every((q) => q.selected);
                  setQueue((q) => q.map((it) => ({ ...it, selected: !all })));
                }}
              >
                Toggle all
              </button>
              <button
                className="btn btn-primary btn-sm"
                disabled={selectedCount < 1}
                onClick={() => void runSelectedConcurrently()}
              >
                ⚡ Run {selectedCount} selected concurrently
              </button>
            </div>
          </div>

          {queue.length === 0 ? (
            <div className="empty-state">
              Queue is empty. Prepare transactions on the left and add them to the queue.
            </div>
          ) : (
            <ul className="queue-list">
              {queue.map((it, idx) => {
                const busy = it.status === "RUNNING";
                return (
                  <li key={it.qid} className={`queue-item ${editing === it.qid ? "editing" : ""}`}>
                    <input
                      type="checkbox"
                      checked={it.selected}
                      disabled={busy}
                      onChange={(e) => patchItem(it.qid, { selected: e.target.checked })}
                      aria-label="Select for concurrent run"
                    />
                    <div className="queue-body">
                      <div className="queue-title">
                        <span className="mono muted">T{idx + 1}</span>
                        <StatusBadge status={it.status} />
                      </div>
                      <div className="mono queue-desc">{describeSpec(it.spec)}</div>
                      <div className="muted queue-sub">
                        Entry: {resolveNode(it.spec).node.toUpperCase()}
                        {it.record && (
                          <>
                            {" "}
                            • Processed by: {it.record.servedBy ? it.record.servedBy.toUpperCase() : "—"}
                            {it.record.durationMs !== null && ` • ${it.record.durationMs} ms`}
                          </>
                        )}
                      </div>
                      {it.record && it.status !== "RUNNING" && (
                        <div className={`queue-result ${it.status === "COMMITTED" ? "ok" : "bad"}`}>
                          {it.record.message}
                        </div>
                      )}
                    </div>
                    <div className="queue-btns">
                      <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void runOne(it)}>
                        Run
                      </button>
                      <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => startEdit(it)}>
                        Edit
                      </button>
                      <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => remove(it.qid)}>
                        Remove
                      </button>
                      {it.record && (
                        <button className="btn btn-ghost btn-sm" onClick={() => onSelect(it.record!.id)}>
                          Details
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {anyRunning && (
            <div className="msg msg-info">
              <span className="spinner" /> Transactions are executing on the backend...
            </div>
          )}
        </div>
      </div>

      {/* Immediate Post-Run Results Panel (Per-Transaction & 3-Node Final State) */}
      {batch && (
        <div className="panel-card batch-results-card">
          <div className="batch-results-head">
            <div>
              <h3 className="card-title" style={{ marginBottom: "0.2rem" }}>
                Concurrent Batch Results <span className="mono muted">{batch.batchId}</span>
              </h3>
              <div className="hint" style={{ margin: 0 }}>
                {batch.count} dispatched together • start spread{" "}
                <span className="mono">{batch.startSpreadMs} ms</span> • total{" "}
                <span className="mono">{batch.totalMs} ms</span> •{" "}
                {batch.overlapped ? "overlapped in time" : "did not overlap"} •{" "}
                <strong>
                  COMMITTED {batch.committed} • ABORTED {batch.aborted} • FAILED {batch.failed}
                </strong>
              </div>
            </div>

            <div className="result-tabs">
              <button
                type="button"
                className={`result-tab ${resultTab === "per-tx" ? "active" : ""}`}
                onClick={() => setResultTab("per-tx")}
              >
                Per-Transaction ({batchRows.length})
              </button>
              <button
                type="button"
                className={`result-tab ${resultTab === "final-state" ? "active" : ""}`}
                onClick={() => setResultTab("final-state")}
              >
                3-Node Final State ({batchTripIds.length})
              </button>
              {resultTab === "final-state" && batchTripIds.length > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={checkingNodes}
                  onClick={() => void verifyBatchTrips(batchTripIds, 0)}
                >
                  {checkingNodes ? "Checking..." : "↻ Re-verify"}
                </button>
              )}
            </div>
          </div>

          {resultTab === "per-tx" ? (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Tx</th>
                    <th>Op</th>
                    <th>Trip</th>
                    <th>Entry → Served</th>
                    <th>Status</th>
                    <th>Latency</th>
                    <th>Returned State / Message</th>
                    <th>Replication</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {batchRows.map(({ txLabel, record }) => {
                    const trip = extractTrip(record.response);
                    return (
                      <tr key={record.id}>
                        <td className="mono" style={{ fontWeight: 700 }}>{txLabel}</td>
                        <td>
                          <span className={`op-badge op-${record.op === "READ" ? "GET" : record.op === "DELETE" ? "DELETE" : "PUT"}`}>
                            {record.op}
                          </span>
                        </td>
                        <td className="mono">{record.tripId ?? "—"}</td>
                        <td className="mono">
                          {record.entryNode.toUpperCase()} → {record.servedBy ? record.servedBy.toUpperCase() : "—"}
                        </td>
                        <td>
                          <StatusBadge status={record.status} />{" "}
                          <span className="mono muted">{record.httpStatus ?? "ERR"}</span>
                        </td>
                        <td className="mono">{record.durationMs ?? "—"} ms</td>
                        <td className="mono" style={{ fontSize: "0.78rem" }}>
                          {record.status === "COMMITTED"
                            ? record.op === "DELETE"
                              ? `Deleted trip #${record.tripId}`
                              : formatTripInline(trip)
                            : record.message}
                        </td>
                        <td className="mono" style={{ fontSize: "0.78rem" }}>
                          {record.replicateTo
                            ? `→ ${record.replicateTo.toUpperCase()} (${
                                record.replicatedImmediately ? "synced" : "pending"
                              })`
                            : "—"}
                        </td>
                        <td>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => onSelect(record.id)}
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="final-state-wrap">
              {checkingNodes && consistencyChecks.length === 0 ? (
                <div className="msg msg-info">
                  <span className="spinner" /> Querying Node 1, Node 2, and Node 3...
                </div>
              ) : consistencyChecks.length === 0 ? (
                <div className="empty-state">No trip IDs available to verify.</div>
              ) : (
                consistencyChecks.map((check) => (
                  <div key={check.tripId} className="consistency-block">
                    <div className={`consistency-banner ${check.consistent ? "banner-ok" : "banner-warn"}`}>
                      <span>
                        {check.consistent
                          ? `✓ CONSISTENT — All 3 nodes agree on Trip #${check.tripId} (HTTP ${check.snapshots[0].status})`
                          : `⚠ INCONSISTENT OR NODE OFFLINE — Nodes do not match yet on Trip #${check.tripId}`}
                      </span>
                    </div>
                    <div className="table-wrapper">
                      <table>
                        <thead>
                          <tr>
                            <th>Queried Node</th>
                            <th>Served By</th>
                            <th>HTTP</th>
                            <th>Passengers</th>
                            <th>Distance (mi)</th>
                            <th>Fare ($)</th>
                            <th>Tip ($)</th>
                            <th>Updated At (UTC)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {check.snapshots.map((s) => (
                            <tr key={s.node}>
                              <td className="mono" style={{ fontWeight: 700 }}>
                                {s.node.toUpperCase()}
                              </td>
                              <td className="mono">{s.servedBy}</td>
                              <td className="mono">
                                <span
                                  className={`status-pill ${
                                    s.status >= 200 && s.status < 300 ? "status-online" : "status-offline"
                                  }`}
                                >
                                  {s.status || "OFFLINE"}
                                </span>
                              </td>
                              <td className="mono">{s.trip?.passenger_count ?? "—"}</td>
                              <td className="mono">{s.trip?.trip_distance ?? "—"}</td>
                              <td className="mono fare-highlight">
                                {s.trip?.fare_amount !== null && s.trip?.fare_amount !== undefined
                                  ? `$${s.trip.fare_amount.toFixed(2)}`
                                  : s.status === 404
                                  ? "Deleted / 404"
                                  : "—"}
                              </td>
                              <td className="mono">
                                {s.trip?.tip !== null && s.trip?.tip !== undefined
                                  ? `$${s.trip.tip.toFixed(2)}`
                                  : "—"}
                              </td>
                              <td className="mono" style={{ fontSize: "0.78rem" }}>
                                {s.trip?.updated_at ?? "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}