import { useState } from "react";
import {
  type IsolationLevel,
  type TxRecord,
  type TxSpec,
  describeSpec,
  emptySpec,
  executeTx,
  validateSpec,
} from "./api";
import StatusBadge from "./StatusBadge";
import TxForm from "./TxForm";

interface Props {
  isolation: IsolationLevel;
  onTxUpdate: (rec: TxRecord) => void;
  onSelect: (id: string) => void;
}

export default function CrudWorkspace({ isolation, onTxUpdate, onSelect }: Props) {
  const [spec, setSpec] = useState<TxSpec>(emptySpec("READ"));
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TxRecord | null>(null);

  async function run() {
    const err = validateSpec(spec);
    setError(err);
    if (err) return;
    setRunning(true);
    setResult(null);
    const rec = await executeTx(spec, isolation, {
      source: "manual",
      onUpdate: onTxUpdate,
    });
    setResult(rec);
    setRunning(false);
  }

  const trip =
    result && result.response && typeof result.response === "object"
      ? ((result.response as { trip?: Record<string, unknown> }).trip ?? null)
      : null;

  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h2>Manual CRUD Transaction Workspace</h2>
        <span className="muted">Isolation: {isolation}</span>
      </div>

      <div className="split">
        <div className="panel-card">
          <TxForm
            spec={spec}
            onChange={(s) => {
              setSpec(s);
              setError(null);
            }}
          />
          {error && <div className="msg msg-error">{error}</div>}
          <div className="form-actions">
            <button className="btn btn-primary" disabled={running} onClick={() => void run()}>
              {running ? (
                <>
                  <span className="spinner" /> Executing...
                </>
              ) : (
                `▶ Execute ${spec.op}`
              )}
            </button>
            <button
              className="btn btn-ghost"
              disabled={running}
              onClick={() => {
                setSpec(emptySpec(spec.op));
                setError(null);
              }}
            >
              Clear
            </button>
          </div>
        </div>

        <div className="panel-card">
          <h3 className="card-title">Result</h3>
          {running && (
            <div className="msg msg-info">
              <span className="spinner" /> Running {describeSpec(spec)} ...
            </div>
          )}
          {!running && !result && <div className="empty-state">Execute an operation to see its result.</div>}
          {!running && result && (
            <>
              <div className={`msg ${result.status === "COMMITTED" ? "msg-ok" : "msg-error"}`}>
                <StatusBadge status={result.status} /> <span>{result.message}</span>
              </div>
              <dl className="kv">
                <dt>Transaction ID</dt>
                <dd className="mono">{result.backendTxId ?? `${result.id} (client)`}</dd>
                <dt>Operation</dt>
                <dd>{result.op}</dd>
                <dt>Entry node</dt>
                <dd className="mono">{result.entryNode.toUpperCase()}</dd>
                <dt>Processed by</dt>
                <dd className="mono">{result.servedBy ? result.servedBy.toUpperCase() : "—"}</dd>
                <dt>HTTP status</dt>
                <dd className="mono">{result.httpStatus ?? "no response"}</dd>
                <dt>Started</dt>
                <dd className="mono">{result.startedAt}</dd>
                <dt>Duration</dt>
                <dd className="mono">{result.durationMs} ms</dd>
                {result.replicateTo && (
                  <>
                    <dt>Replication</dt>
                    <dd>
                      → {result.replicateTo.toUpperCase()}:{" "}
                      {result.replicatedImmediately ? "synced immediately" : "queued in outbox (PENDING)"}
                    </dd>
                  </>
                )}
              </dl>
              {trip && (
                <div className="table-wrapper" style={{ marginTop: "0.8rem" }}>
                  <table>
                    <tbody>
                      {Object.entries(trip).map(([k, v]) => (
                        <tr key={k}>
                          <td className="mono muted">{k}</td>
                          <td className="mono">{v === null ? "—" : String(v)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <button className="btn btn-ghost btn-sm" style={{ marginTop: "0.8rem" }} onClick={() => onSelect(result.id)}>
                Inspect in timeline ↓
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}