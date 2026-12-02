import { useState } from "react";
import {
  type IsolationLevel,
  type TxRecord,
  type TxSpec,
  type TxStatus,
  describeSpec,
  emptySpec,
  executeTx,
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

export default function ConcurrentWorkspace({ isolation, onTxUpdate, onSelect }: Props) {
  const [spec, setSpec] = useState<TxSpec>(emptySpec("UPDATE"));
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [batch, setBatch] = useState<BatchSummary | null>(null);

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

  // Starts a single transaction; returns its promise (does not await here so batches start together).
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
    const items = queue.filter((it) => it.selected && it.status !== "RUNNING");
    if (items.length === 0) return;
    const batchId = newId("BATCH");
    setBatch(null);
    // All requests are dispatched in the same tick and awaited together: real concurrent HTTP requests.
    const recs = await Promise.all(items.map((it) => launch(it, batchId)));
    setBatch(summarize(batchId, recs));
  }

  const selectedCount = queue.filter((it) => it.selected && it.status !== "RUNNING").length;
  const anyRunning = queue.some((it) => it.status === "RUNNING");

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

          {batch && (
            <div className="batch-summary">
              <strong>Last concurrent batch</strong> <span className="mono muted">{batch.batchId}</span>
              <div>
                {batch.count} transactions dispatched together • start-time spread{" "}
                <span className="mono">{batch.startSpreadMs} ms</span> • wall-clock total{" "}
                <span className="mono">{batch.totalMs} ms</span> •{" "}
                {batch.overlapped ? "executions overlapped in time" : "executions did not overlap"}
              </div>
              <div>
                COMMITTED {batch.committed} • ABORTED {batch.aborted} • FAILED {batch.failed}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}