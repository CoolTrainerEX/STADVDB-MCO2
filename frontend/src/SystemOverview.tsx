import { useState } from "react";
import { NODE_LABEL, fragmentNodeKey, type NodeHealth } from "./api";

interface Props {
  health: NodeHealth[];
  loaded: boolean;
  onRefresh: () => void;
}

export default function SystemOverview({ health, loaded, onRefresh }: Props) {
  const [lookup, setLookup] = useState("");
  const onlineCount = health.filter((n) => n.online).length;
  const total = health.length || 3;
  const anyFailing = health.some((n) => n.online && n.failuresEnabled);
  const pendingTotal = health.reduce((sum, n) => sum + (n.pendingReplications ?? 0), 0);

  let overall = "Checking...";
  let tone = "neutral";
  if (loaded) {
    if (onlineCount === total && !anyFailing) {
      overall = "All nodes online";
      tone = "ok";
    } else if (onlineCount === 0) {
      overall = "System offline";
      tone = "bad";
    } else {
      overall = anyFailing && onlineCount === total ? "Degraded (replication failures enabled)" : "Degraded";
      tone = "warn";
    }
  }

  const lookupId = Number(lookup);
  const lookupValid = lookup.trim() !== "" && Number.isInteger(lookupId) && lookupId > 0;
  const owner = lookupValid ? fragmentNodeKey(lookupId) : null;

  return (
    <section className="dash-section">
      <div className="dash-section-head">
        <h2>System Overview</h2>
        <button className="btn btn-ghost btn-sm" onClick={onRefresh}>
          ↻ Refresh
        </button>
      </div>

      <div className={`overall-banner overall-${tone}`}>
        <span className="overall-dot" />
        <strong>{overall}</strong>
        <span className="overall-meta">
          {onlineCount}/{total} nodes reachable • {pendingTotal} pending replication
          {pendingTotal === 1 ? "" : "s"}
        </span>
      </div>

      <div className="nodes-grid">
        {health.map((node) => (
          <div key={node.key} className="node-card">
            <div className="node-card-top">
              <span className="node-title">{node.label}</span>
              <span className={`status-pill ${node.online ? "status-online" : "status-offline"}`}>
                {node.online ? "Online" : "Offline"}
              </span>
            </div>
            <div className="node-meta">
              <span>Role</span>
              <span>{node.role}</span>
            </div>
            <div className="node-meta">
              <span>Fragment rule</span>
              <span className="mono">{node.fragment}</span>
            </div>
            <div className="node-meta">
              <span>Rows stored</span>
              <span className="mono">{node.tripCount !== null ? node.tripCount.toLocaleString() : "—"}</span>
            </div>
            <div className="node-meta">
              <span>Outbox queue</span>
              <span
                className="mono"
                style={{
                  color: node.pendingReplications ? "#fca5a5" : "inherit",
                }}
              >
                {node.pendingReplications !== null ? `${node.pendingReplications} pending` : "—"}
              </span>
            </div>
            <div className="node-meta">
              <span>API port</span>
              <span className="mono">:{node.port}</span>
            </div>
            {node.online && node.failuresEnabled && (
              <div className="node-warn">Replication-failure mode is ON for this node</div>
            )}
          </div>
        ))}
      </div>

      <div className="ownership-row">
        <label htmlFor="owner-lookup">Data ownership lookup</label>
        <input
          id="owner-lookup"
          className="input-field mono"
          type="number"
          min={1}
          placeholder="trip_id"
          value={lookup}
          onChange={(e) => setLookup(e.target.value)}
          style={{ width: 120 }}
        />
        {owner ? (
          <span>
            Trip #{lookupId} lives on <strong>{NODE_LABEL.node1}</strong> (full replica) and{" "}
            <strong>{NODE_LABEL[owner]}</strong> ({lookupId % 2 === 0 ? "even" : "odd"} fragment).
          </span>
        ) : (
          <span className="muted">Enter a trip_id to see which nodes own it.</span>
        )}
      </div>
    </section>
  );
}