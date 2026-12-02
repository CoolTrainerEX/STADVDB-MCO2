import { FIELD_DEFS, type Op, type TxSpec, resolveNode } from "./api";

const OPS: Op[] = ["READ", "INSERT", "UPDATE", "DELETE"];

interface Props {
  spec: TxSpec;
  onChange: (spec: TxSpec) => void;
  lockedOp?: boolean;
}

export default function TxForm({ spec, onChange, lockedOp }: Props) {
  const showFields = spec.op === "INSERT" || spec.op === "UPDATE";
  const routing = resolveNode(spec);

  const set = (patch: Partial<TxSpec>) => onChange({ ...spec, ...patch });
  const setField = (key: string, value: string) =>
    onChange({ ...spec, fields: { ...spec.fields, [key]: value } });

  return (
    <div className="tx-form">
      <div className="op-tabs">
        {OPS.map((op) => (
          <button
            key={op}
            type="button"
            className={`op-tab op-tab-${op} ${spec.op === op ? "active" : ""}`}
            disabled={lockedOp && spec.op !== op}
            onClick={() => set({ op })}
          >
            {op}
          </button>
        ))}
      </div>

      <div className="form-row">
        <div className="form-field">
          <label>
            Trip ID {spec.op === "INSERT" && <span className="muted">(optional, auto-assigned)</span>}
          </label>
          <input
            className="input-field mono"
            type="number"
            min={1}
            value={spec.tripId}
            placeholder={spec.op === "INSERT" ? "auto" : "e.g. 20"}
            onChange={(e) => set({ tripId: e.target.value })}
          />
        </div>
        <div className="form-field">
          <label>Target node</label>
          <select
            className="select-field"
            value={spec.node}
            onChange={(e) => set({ node: e.target.value as TxSpec["node"] })}
          >
            <option value="auto">Auto-route (by trip_id)</option>
            <option value="node1">Node 1 — Central</option>
            <option value="node2">Node 2 — Even fragment</option>
            <option value="node3">Node 3 — Odd fragment</option>
          </select>
        </div>
      </div>
      <p className="hint">
        Entry node: <strong className="mono">{routing.node.toUpperCase()}</strong> — {routing.reason}. The
        backend still forwards to the owning node if the entry node does not hold the row.
      </p>

      {showFields && (
        <div className="fields-grid">
          {FIELD_DEFS.map((def) => (
            <div className="form-field" key={def.key}>
              <label>
                {def.label}
                {spec.op === "UPDATE" && <span className="muted"> (blank = unchanged)</span>}
              </label>
              <input
                className="input-field mono"
                type="number"
                step={def.type === "float" ? "0.01" : "1"}
                value={spec.fields[def.key] ?? ""}
                onChange={(e) => setField(def.key, e.target.value)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}