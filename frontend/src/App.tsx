import { useCallback, useEffect, useState } from "react";

type IsolationLevel = "READ COMMITTED" | "REPEATABLE READ" | "SERIALIZABLE";
type NodeKey = "node1" | "node2" | "node3";

interface NodeHealth {
  key: NodeKey;
  label: string;
  role: string;
  port: string;
  online: boolean;
  pendingReplications: number | null;
}

interface TripPreview {
  status: number;
  fareAmount: number | null;
  tripDistance: number | null;
  passengerCount: number | null;
  updatedAt: string | null;
  servedBy: string;
}

interface TxResult {
  txName: string;
  targetNode: string;
  servedBy: string;
  method: "GET" | "PUT" | "DELETE";
  startedAt: string;
  durationMs: number;
  status: number;
  fareAmount: number | null;
  updatedAt: string | null;
  note: string;
}

interface NodeSnapshot {
  node: string;
  status: number;
  servedBy: string;
  fareAmount: number | null;
  updatedAt: string | null;
}

const isDev = import.meta.env.DEV;
const NODES: Record<NodeKey, string> = {
  node1: isDev ? "http://localhost:8001" : "/node1",
  node2: isDev ? "http://localhost:8002" : "/node2",
  node3: isDev ? "http://localhost:8003" : "/node3",
};

const NODE_META: { key: NodeKey; label: string; role: string; port: string }[] = [
  { key: "node1", label: "Node 1 — Central Hub", role: "100% Full Replica (All Trips)", port: "8001" },
  { key: "node2", label: "Node 2 — East Fragment", role: "50% Horizontal (Even trip_id)", port: "8002" },
  { key: "node3", label: "Node 3 — West Fragment", role: "50% Horizontal (Odd trip_id)", port: "8003" },
];

const ISOLATION_DESCRIPTIONS: Record<IsolationLevel, string> = {
  "READ COMMITTED": "Reads the latest committed row per statement; row locks serialize concurrent writers.",
  "REPEATABLE READ": "Holds a consistent transaction snapshot; prevents non-repeatable reads during concurrent updates.",
  SERIALIZABLE: "Strictest isolation; detects read/write serialization anomalies across concurrent transactions.",
};

export default function App() {
  const [tripId, setTripId] = useState<number>(20);
  const [isolation, setIsolation] = useState<IsolationLevel>("REPEATABLE READ");
  const [activeCase, setActiveCase] = useState<string>("");
  const [running, setRunning] = useState<boolean>(false);

  const [nodeHealth, setNodeHealth] = useState<NodeHealth[]>([]);
  const [preview, setPreview] = useState<TripPreview | null>(null);
  const [logs, setLogs] = useState<TxResult[]>([]);
  const [snapshots, setSnapshots] = useState<NodeSnapshot[]>([]);

  const checkClusterHealth = useCallback(async () => {
    const results = await Promise.all(
      NODE_META.map(async (meta) => {
        try {
          const res = await fetch(`${NODES[meta.key]}/health`, {
            signal: AbortSignal.timeout(2000),
          });
          if (!res.ok) {
            return { ...meta, online: false, pendingReplications: null };
          }
          const data = await res.json().catch(() => ({}));
          return {
            ...meta,
            online: true,
            pendingReplications:
              typeof data.pending_replications === "number" ? data.pending_replications : 0,
          };
        } catch {
          return { ...meta, online: false, pendingReplications: null };
        }
      })
    );
    setNodeHealth(results);
  }, []);

  const inspectTrip = useCallback(async (idToInspect: number) => {
    try {
      const res = await fetch(`${NODES.node1}/trips/${idToInspect}`);
      const data = await res.json().catch(() => ({}));
      const trip = data.trip ?? data;
      setPreview({
        status: res.status,
        fareAmount: trip?.fare_amount ?? null,
        tripDistance: trip?.trip_distance ?? null,
        passengerCount: trip?.passenger_count ?? null,
        updatedAt: trip?.updated_at ?? null,
        servedBy: data.served_by_node ? `NODE ${data.served_by_node}` : "NODE 1",
      });
    } catch {
      setPreview({
        status: 0,
        fareAmount: null,
        tripDistance: null,
        passengerCount: null,
        updatedAt: null,
        servedBy: "OFFLINE",
      });
    }
  }, []);

  useEffect(() => {
    void checkClusterHealth();
  }, [checkClusterHealth]);

  useEffect(() => {
    if (tripId > 0) {
      void inspectTrip(tripId);
    }
  }, [tripId, inspectTrip]);

  async function runTx(
    txName: string,
    nodeKey: NodeKey,
    method: "GET" | "PUT" | "DELETE",
    body?: Record<string, unknown>
  ): Promise<TxResult> {
    const start = performance.now();
    const startedAt = new Date().toISOString().split("T")[1].slice(0, 12);

    try {
      const res = await fetch(`${NODES[nodeKey]}/trips/${tripId}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          "X-Isolation-Level": isolation,
        },
        body: body ? JSON.stringify(body) : undefined,
      });

      const data = await res.json().catch(() => ({}));
      const trip = data.trip ?? data;

      return {
        txName,
        targetNode: nodeKey.toUpperCase(),
        servedBy: data.served_by_node ? `NODE${data.served_by_node}` : nodeKey.toUpperCase(),
        method,
        startedAt,
        durationMs: Math.round(performance.now() - start),
        status: res.status,
        fareAmount: trip?.fare_amount ?? null,
        updatedAt: trip?.updated_at ?? null,
        note: res.ok ? "Committed" : data.detail ?? "Request failed",
      };
    } catch (err) {
      return {
        txName,
        targetNode: nodeKey.toUpperCase(),
        servedBy: "OFFLINE",
        method,
        startedAt,
        durationMs: Math.round(performance.now() - start),
        status: 0,
        fareAmount: null,
        updatedAt: null,
        note: err instanceof Error ? err.message : "Node unreachable",
      };
    }
  }

  const verifyConsistency = useCallback(
    async (delayMs = 700) => {
      if (delayMs > 0) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
      const keys: NodeKey[] = ["node1", "node2", "node3"];
      const results = await Promise.all(
        keys.map(async (k) => {
          try {
            const res = await fetch(`${NODES[k]}/trips/${tripId}`);
            const data = await res.json().catch(() => ({}));
            const trip = data.trip ?? data;
            return {
              node: k.toUpperCase(),
              status: res.status,
              servedBy: data.served_by_node ? `NODE${data.served_by_node}` : "—",
              fareAmount: trip?.fare_amount ?? null,
              updatedAt: trip?.updated_at ?? null,
            };
          } catch {
            return {
              node: k.toUpperCase(),
              status: 0,
              servedBy: "OFFLINE",
              fareAmount: null,
              updatedAt: null,
            };
          }
        })
      );
      setSnapshots(results);
      await Promise.all([inspectTrip(tripId), checkClusterHealth()]);
    },
    [tripId, inspectTrip, checkClusterHealth]
  );

  // Case #1: Concurrent reads across all 3 nodes
  async function runCase1() {
    setRunning(true);
    setActiveCase("Case #1: Concurrent Reads (3 Nodes)");
    const res = await Promise.all([
      runTx("T1 — Fare Lookup", "node1", "GET"),
      runTx("T2 — Fare Lookup", "node2", "GET"),
      runTx("T3 — Fare Lookup", "node3", "GET"),
    ]);
    setLogs(res);
    await verifyConsistency(400);
    setRunning(false);
  }

  // Case #2: 1 Writer (Update or Delete) + 2 Concurrent Readers
  async function runCase2(writeType: "PUT" | "DELETE") {
    setRunning(true);
    const newFare = Number((Math.random() * 45 + 12).toFixed(2));
    setActiveCase(
      writeType === "PUT"
        ? `Case #2a: Fare Update ($${newFare.toFixed(2)}) + Concurrent Reads`
        : "Case #2b: Trip Deletion + Concurrent Reads"
    );
    const res = await Promise.all([
      writeType === "PUT"
        ? runTx(`T1 — Meter Update ($${newFare.toFixed(2)})`, "node1", "PUT", {
            fare_amount: newFare,
          })
        : runTx("T1 — Cancel / Delete Trip", "node1", "DELETE"),
      runTx("T2 — Concurrent Reader", "node2", "GET"),
      runTx("T3 — Concurrent Reader", "node3", "GET"),
    ]);
    setLogs(res);
    await verifyConsistency(750);
    setRunning(false);
  }

  // Case #3: Concurrent writes across all 3 nodes on the same trip_id
  async function runCase3() {
    setRunning(true);
    setActiveCase("Case #3: Concurrent Fare Updates (3 Nodes Competing)");
    const fareA = Number((Math.random() * 30 + 20).toFixed(2));
    const fareB = Number((Math.random() * 30 + 55).toFixed(2));
    const fareC = Number((Math.random() * 30 + 90).toFixed(2));
    const res = await Promise.all([
      runTx(`T1 — Update ($${fareA.toFixed(2)})`, "node1", "PUT", { fare_amount: fareA }),
      runTx(`T2 — Update ($${fareB.toFixed(2)})`, "node2", "PUT", { fare_amount: fareB }),
      runTx(`T3 — Update ($${fareC.toFixed(2)})`, "node3", "PUT", { fare_amount: fareC }),
    ]);
    setLogs(res);
    await verifyConsistency(850);
    setRunning(false);
  }

  const isEvenTrip = tripId % 2 === 0;
  const isConsistent =
    snapshots.length === 3 &&
    snapshots.every(
      (s) =>
        s.status > 0 &&
        s.status === snapshots[0].status &&
        s.fareAmount === snapshots[0].fareAmount &&
        s.updatedAt === snapshots[0].updatedAt
    );

  return (
    <div className="app-container">
      {/* Header */}
      <header className="hero-header">
        <div>
          <div className="hero-badge">NYC Green Taxi Dispatch • 3-Node DDBMS</div>
          <h1 className="hero-title">Distributed Concurrency &amp; Replication Simulator</h1>
          <p className="hero-subtitle">
            Central + Horizontal Fragmentation • Pessimistic Row Locking • Transactional Outbox Recovery
          </p>
        </div>
        <button className="btn btn-ghost" onClick={() => void checkClusterHealth()}>
          ↻ Refresh Cluster Health
        </button>
      </header>

      {/* Cluster Topology */}
      <div className="section-label">
        <span>Distributed Cluster Topology &amp; Fragment Ownership</span>
        <span>
          Trip #{tripId} maps to <strong>Node 1 (Central)</strong> +{" "}
          <strong>{isEvenTrip ? "Node 2 (Even)" : "Node 3 (Odd)"}</strong>
        </span>
      </div>
      <div className="nodes-grid">
        {nodeHealth.map((node) => {
          const holdsFragment =
            node.key === "node1" ||
            (node.key === "node2" && isEvenTrip) ||
            (node.key === "node3" && !isEvenTrip);

          return (
            <div
              key={node.key}
              className={`node-card ${holdsFragment ? "active-owner" : ""}`}
            >
              <div className="node-card-top">
                <span className="node-title">{node.label}</span>
                <span
                  className={`status-pill ${
                    node.online ? "status-online" : "status-offline"
                  }`}
                >
                  {node.online ? "Online" : "Offline"}
                </span>
              </div>
              <div className="node-meta">
                <span>{node.role}</span>
                <span className="mono">:{node.port}</span>
              </div>
              <div className="node-meta">
                <span>Outbox Queue:</span>
                <span className="mono">
                  {node.pendingReplications !== null
                    ? `${node.pendingReplications} pending`
                    : "—"}
                </span>
              </div>
              {holdsFragment && (
                <span className="owner-tag">★ Holds Replica for Trip #{tripId}</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Dispatch Controls & Live Trip Inspector */}
      <div className="section-label">
        <span>Dispatch Parameters &amp; Live Taxi Meter State</span>
      </div>
      <div className="panel-card">
        <div className="controls-row">
          <div className="control-group">
            <label htmlFor="trip-id-input">Target Trip ID</label>
            <input
              id="trip-id-input"
              className="input-field mono"
              type="number"
              min={1}
              value={tripId}
              onChange={(e) => setTripId(Number(e.target.value))}
              style={{ width: 120 }}
            />
          </div>

          <div className="control-group">
            <label>Quick-Pick Trip IDs</label>
            <div className="quick-ids">
              {[20, 22, 24, 100].map((id) => (
                <button
                  key={id}
                  className={`chip-btn mono ${tripId === id ? "selected" : ""}`}
                  onClick={() => setTripId(id)}
                  title="Even ID (Node 1 + Node 2)"
                >
                  #{id} (Even)
                </button>
              ))}
              {[21, 23, 25, 101].map((id) => (
                <button
                  key={id}
                  className={`chip-btn mono ${tripId === id ? "selected" : ""}`}
                  onClick={() => setTripId(id)}
                  title="Odd ID (Node 1 + Node 3)"
                >
                  #{id} (Odd)
                </button>
              ))}
            </div>
          </div>

          <div className="control-group" style={{ flex: 1, minWidth: 220 }}>
            <label htmlFor="isolation-select">PostgreSQL Isolation Level</label>
            <select
              id="isolation-select"
              className="select-field"
              value={isolation}
              onChange={(e) => setIsolation(e.target.value as IsolationLevel)}
            >
              <option value="READ COMMITTED">READ COMMITTED</option>
              <option value="REPEATABLE READ">REPEATABLE READ</option>
              <option value="SERIALIZABLE">SERIALIZABLE</option>
            </select>
          </div>
        </div>

        <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", marginTop: "0.65rem" }}>
          <strong>{isolation}:</strong> {ISOLATION_DESCRIPTIONS[isolation]}
        </p>

        {/* Live Meter Preview */}
        <div className="trip-preview">
          {preview?.status === 200 ? (
            <div className="meter-box">
              <div className="meter-stat">
                <span>Record Status</span>
                <span style={{ color: "#34d399" }}>ACTIVE IN DB</span>
              </div>
              <div className="meter-stat">
                <span>Current Fare</span>
                <span className="fare-highlight">
                  ${preview.fareAmount !== null ? preview.fareAmount.toFixed(2) : "0.00"}
                </span>
              </div>
              <div className="meter-stat">
                <span>Distance</span>
                <span>
                  {preview.tripDistance !== null ? `${preview.tripDistance} mi` : "—"}
                </span>
              </div>
              <div className="meter-stat">
                <span>Passengers</span>
                <span>{preview.passengerCount ?? "—"}</span>
              </div>
              <div className="meter-stat">
                <span>Last Updated (UTC)</span>
                <span style={{ fontSize: "0.88rem" }}>{preview.updatedAt ?? "—"}</span>
              </div>
            </div>
          ) : (
            <div style={{ color: "#fca5a5", fontSize: "0.88rem", fontWeight: 600 }}>
              Trip #{tripId} was not found (HTTP {preview?.status ?? "ERR"}). Select another Trip ID above
              or run <code className="mono">uv run python scripts/seed.py</code> to seed data.
            </div>
          )}

          <button className="btn btn-ghost" onClick={() => void inspectTrip(tripId)}>
            Inspect Trip #{tripId}
          </button>
        </div>
      </div>

      {/* 3 Concurrency Simulation Cases */}
      <div className="section-label">
        <span>Concurrency &amp; Replication Test Scenarios</span>
      </div>
      <div className="cases-grid">
        <div className="case-card">
          <div>
            <div className="case-header">
              <span className="case-number">Case #1 • Read-Only</span>
            </div>
            <h3 className="case-title">Concurrent Reads Across 3 Nodes</h3>
            <p className="case-desc">
              Fires simultaneous <code>GET</code> transactions on Node 1, Node 2, and Node 3 for Trip #
              {tripId}, verifying transparent fragment routing and identical read snapshots.
            </p>
          </div>
          <div className="btn-group">
            <button className="btn btn-primary" disabled={running} onClick={() => void runCase1()}>
              {running ? "Running..." : "▶ Run Case #1"}
            </button>
          </div>
        </div>

        <div className="case-card">
          <div>
            <div className="case-header">
              <span className="case-number">Case #2 • Read / Write Mix</span>
            </div>
            <h3 className="case-title">1 Writer + 2 Concurrent Readers</h3>
            <p className="case-desc">
              Executes an <code>UPDATE</code> or <code>DELETE</code> on Node 1 while Node 2 and Node 3
              concurrently read Trip #{tripId}, then replicates the change across fragments.
            </p>
          </div>
          <div className="btn-group">
            <button
              className="btn btn-amber"
              disabled={running}
              onClick={() => void runCase2("PUT")}
            >
              ▶ Update + Reads
            </button>
            <button
              className="btn btn-danger"
              disabled={running}
              onClick={() => void runCase2("DELETE")}
            >
              ▶ Delete + Reads
            </button>
          </div>
        </div>

        <div className="case-card">
          <div>
            <div className="case-header">
              <span className="case-number">Case #3 • Write Contention</span>
            </div>
            <h3 className="case-title">Concurrent Writes on 3 Nodes</h3>
            <p className="case-desc">
              Fires 3 competing <code>PUT</code> fare updates simultaneously from Node 1, Node 2, and Node
              3, testing row-level locking and Last-Write-Wins convergence.
            </p>
          </div>
          <div className="btn-group">
            <button className="btn btn-primary" disabled={running} onClick={() => void runCase3()}>
              {running ? "Running..." : "▶ Run Case #3"}
            </button>
          </div>
        </div>
      </div>

      {/* Execution Results */}
      <div className="section-label">
        <span>Transaction Execution Log {activeCase ? `— ${activeCase}` : ""}</span>
      </div>
      <div className="panel-card" style={{ padding: 0, overflow: "hidden" }}>
        {logs.length === 0 ? (
          <div className="empty-state">
            Select a simulation case above to execute concurrent transactions across Node 1, Node 2, and
            Node 3.
          </div>
        ) : (
          <div className="table-wrapper" style={{ border: "none", borderRadius: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>Transaction</th>
                  <th>Op</th>
                  <th>Entry Node</th>
                  <th>Routed / Served By</th>
                  <th>Start (UTC)</th>
                  <th>Latency</th>
                  <th>Status</th>
                  <th>Fare Returned</th>
                  <th>Updated At (UTC)</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((tx, idx) => (
                  <tr key={idx}>
                    <td style={{ fontWeight: 600 }}>{tx.txName}</td>
                    <td>
                      <span className={`op-badge op-${tx.method}`}>{tx.method}</span>
                    </td>
                    <td className="mono">{tx.targetNode}</td>
                    <td className="mono">
                      {tx.servedBy}
                      {tx.targetNode !== tx.servedBy && tx.servedBy !== "OFFLINE" ? " (Forwarded)" : ""}
                    </td>
                    <td className="mono">{tx.startedAt}</td>
                    <td className="mono">{tx.durationMs} ms</td>
                    <td className="mono">
                      <span
                        className={`status-pill ${
                          tx.status >= 200 && tx.status < 300 ? "status-online" : "status-offline"
                        }`}
                      >
                        {tx.status || "ERR"}
                      </span>
                    </td>
                    <td className="mono fare-highlight">
                      {tx.fareAmount !== null ? `$${tx.fareAmount.toFixed(2)}` : "—"}
                    </td>
                    <td className="mono" style={{ fontSize: "0.8rem" }}>
                      {tx.updatedAt ?? tx.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Post-Replication Consistency Verification */}
      {snapshots.length > 0 && (
        <>
          <div className="section-label">
            <span>Post-Replication Consistency Verification (All 3 Nodes)</span>
          </div>

          <div className={`consistency-banner ${isConsistent ? "banner-ok" : "banner-warn"}`}>
            <span>
              {isConsistent
                ? `✓ CONSISTENT STATE — All 3 nodes agree on Trip #${tripId} (HTTP ${snapshots[0].status})`
                : `⚠ INCONSISTENT OR NODE OFFLINE — Replicas do not match yet (if a node was stopped, restart it and click Re-Verify)`}
            </span>
            <button
              className="btn btn-ghost"
              disabled={running}
              onClick={() => void verifyConsistency(0)}
            >
              ↻ Re-Verify Nodes
            </button>
          </div>

          <div className="panel-card" style={{ padding: 0, overflow: "hidden" }}>
            <div className="table-wrapper" style={{ border: "none", borderRadius: 0 }}>
              <table>
                <thead>
                  <tr>
                    <th>Queried Node</th>
                    <th>Served By</th>
                    <th>HTTP Status</th>
                    <th>Final Fare Amount</th>
                    <th>Final Updated At (UTC)</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshots.map((s) => (
                    <tr key={s.node}>
                      <td className="mono" style={{ fontWeight: 700 }}>
                        {s.node}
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
                      <td className="mono fare-highlight">
                        {s.fareAmount !== null ? `$${s.fareAmount.toFixed(2)}` : "Deleted / Not Found"}
                      </td>
                      <td className="mono">{s.updatedAt ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}