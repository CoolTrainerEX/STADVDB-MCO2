export type IsolationLevel = "READ COMMITTED" | "REPEATABLE READ" | "SERIALIZABLE";
export type NodeKey = "node1" | "node2" | "node3";
export type NodeChoice = NodeKey | "auto";
export type Op = "READ" | "INSERT" | "UPDATE" | "DELETE";
export type TxStatus = "QUEUED" | "RUNNING" | "COMMITTED" | "ABORTED" | "FAILED";

const isDev = import.meta.env.DEV;

export const NODES: Record<NodeKey, string> = {
  node1: isDev ? "http://localhost:8001" : "/node1",
  node2: isDev ? "http://localhost:8002" : "/node2",
  node3: isDev ? "http://localhost:8003" : "/node3",
};

export const NODE_META: {
  key: NodeKey;
  label: string;
  role: string;
  port: string;
  fragment: string;
}[] = [
  {
    key: "node1",
    label: "Node 1 — Central Hub",
    role: "100% Full Replica (All Trips)",
    port: "8001",
    fragment: "All trip_id values",
  },
  {
    key: "node2",
    label: "Node 2 — East Fragment",
    role: "50% Horizontal (Even trip_id)",
    port: "8002",
    fragment: "trip_id % 2 = 0",
  },
  {
    key: "node3",
    label: "Node 3 — West Fragment",
    role: "50% Horizontal (Odd trip_id)",
    port: "8003",
    fragment: "trip_id % 2 = 1",
  },
];

export const NODE_LABEL: Record<NodeKey, string> = {
  node1: "Node 1",
  node2: "Node 2",
  node3: "Node 3",
};

// Mirrors fragment_node_for() in the backend: even -> Node 2, odd -> Node 3.
export function fragmentNodeKey(tripId: number): NodeKey {
  return tripId % 2 === 0 ? "node2" : "node3";
}

export interface FieldDef {
  key: string;
  label: string;
  type: "int" | "float";
}

export const FIELD_DEFS: FieldDef[] = [
  { key: "passenger_count", label: "Passengers", type: "int" },
  { key: "trip_distance", label: "Distance (mi)", type: "float" },
  { key: "fare_amount", label: "Fare ($)", type: "float" },
  { key: "tip", label: "Tip ($)", type: "float" },
];

export interface TxSpec {
  op: Op;
  tripId: string;
  node: NodeChoice;
  fields: Record<string, string>;
}

export interface TxRecord {
  id: string;
  backendTxId: string | null;
  op: Op;
  tripId: number | null;
  entryNode: NodeKey;
  routing: string;
  servedBy: string | null;
  status: TxStatus;
  httpStatus: number | null;
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
  isolation: IsolationLevel;
  message: string;
  replicatedImmediately: boolean | null;
  replicateTo: string | null;
  source: "manual" | "concurrent";
  batchId: string | null;
  label: string;
  response: unknown;
}

export interface TripData {
  trip_id?: number;
  passenger_count?: number | null;
  trip_distance?: number | null;
  fare_amount?: number | null;
  tip?: number | null;
  updated_at?: string | null;
}

export interface NodeTripSnapshot {
  node: NodeKey;
  status: number;
  servedBy: string;
  trip: TripData | null;
}

export interface TripConsistencyCheck {
  tripId: number;
  consistent: boolean;
  snapshots: NodeTripSnapshot[];
}

export function emptySpec(op: Op = "READ"): TxSpec {
  return { op, tripId: "", node: "auto", fields: {} };
}

let counter = 0;
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}`;
}

export function validateSpec(spec: TxSpec): string | null {
  const needsId = spec.op !== "INSERT";
  const idText = spec.tripId.trim();
  if (needsId || idText !== "") {
    const id = Number(idText);
    if (!Number.isInteger(id) || id <= 0) return "Trip ID must be a positive whole number.";
  }
  for (const def of FIELD_DEFS) {
    const raw = (spec.fields[def.key] ?? "").trim();
    if (raw === "") continue;
    const n = Number(raw);
    if (Number.isNaN(n)) return `${def.label} must be a number.`;
    if (def.type === "int" && !Number.isInteger(n)) return `${def.label} must be a whole number.`;
  }
  if (spec.op === "UPDATE") {
    const any = FIELD_DEFS.some((d) => (spec.fields[d.key] ?? "").trim() !== "");
    if (!any) return "UPDATE needs at least one field to change.";
  }
  return null;
}

export function resolveNode(spec: TxSpec): { node: NodeKey; reason: string } {
  if (spec.node !== "auto") return { node: spec.node, reason: "Selected manually" };
  const idText = spec.tripId.trim();
  if (idText === "") {
    return { node: "node1", reason: "Auto: no trip_id yet, Central (Node 1) assigns it" };
  }
  const id = Number(idText);
  const frag = fragmentNodeKey(id);
  return {
    node: frag,
    reason: `Auto: trip_id ${id} is ${id % 2 === 0 ? "even" : "odd"}, owned by ${NODE_LABEL[frag]}`,
  };
}

export function describeSpec(spec: TxSpec): string {
  const id = spec.tripId.trim();
  const changed = FIELD_DEFS.filter((d) => (spec.fields[d.key] ?? "").trim() !== "")
    .map((d) => `${d.key}=${spec.fields[d.key].trim()}`)
    .join(", ");
  switch (spec.op) {
    case "READ":
      return `READ trip #${id}`;
    case "DELETE":
      return `DELETE trip #${id}`;
    case "UPDATE":
      return `UPDATE trip #${id} {${changed}}`;
    case "INSERT":
      return `INSERT ${id ? `trip #${id}` : "new trip"} {${changed || "defaults"}}`;
  }
}

function buildBody(spec: TxSpec): Record<string, unknown> | undefined {
  if (spec.op === "READ" || spec.op === "DELETE") return undefined;
  const body: Record<string, unknown> = {};
  for (const def of FIELD_DEFS) {
    const raw = (spec.fields[def.key] ?? "").trim();
    if (raw === "") continue;
    body[def.key] = def.type === "int" ? parseInt(raw, 10) : parseFloat(raw);
  }
  if (spec.op === "INSERT" && spec.tripId.trim() !== "") {
    body.trip_id = parseInt(spec.tripId.trim(), 10);
  }
  return body;
}

function statusFromHttp(httpStatus: number): TxStatus {
  if (httpStatus >= 200 && httpStatus < 300) return "COMMITTED";
  // 400 / 404 / 409 (serialization failure, deadlock, lock timeout): the backend rolled the transaction back.
  if (httpStatus >= 400 && httpStatus < 500) return "ABORTED";
  return "FAILED";
}

function detailToText(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (detail === undefined || detail === null) return "";
  try {
    return JSON.stringify(detail);
  } catch {
    return String(detail);
  }
}

interface ExecuteOptions {
  source: "manual" | "concurrent";
  batchId?: string | null;
  onUpdate: (rec: TxRecord) => void;
}

// Executes ONE transaction against the real backend. Calls onUpdate once when RUNNING and once when finished.
export async function executeTx(
  spec: TxSpec,
  isolation: IsolationLevel,
  opts: ExecuteOptions
): Promise<TxRecord> {
  const { node, reason } = resolveNode(spec);
  const idText = spec.tripId.trim();
  const url = idText && spec.op !== "INSERT" ? `${NODES[node]}/trips/${idText}` : `${NODES[node]}/trips`;
  const methodMap: Record<Op, string> = { READ: "GET", INSERT: "POST", UPDATE: "PUT", DELETE: "DELETE" };
  const body = buildBody(spec);

  const started = new Date();
  const t0 = performance.now();

  const base: TxRecord = {
    id: newId("TX"),
    backendTxId: null,
    op: spec.op,
    tripId: idText !== "" ? Number(idText) : null,
    entryNode: node,
    routing: reason,
    servedBy: null,
    status: "RUNNING",
    httpStatus: null,
    startedAt: started.toISOString(),
    finishedAt: null,
    durationMs: null,
    isolation,
    message: "Request sent to backend...",
    replicatedImmediately: null,
    replicateTo: null,
    source: opts.source,
    batchId: opts.batchId ?? null,
    label: describeSpec(spec),
    response: null,
  };
  opts.onUpdate(base);

  let final: TxRecord;
  try {
    const res = await fetch(url, {
      method: methodMap[spec.op],
      headers: { "Content-Type": "application/json", "X-Isolation-Level": isolation },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    const status = statusFromHttp(res.status);
    const returnedId = data?.trip?.trip_id ?? data?.deleted_trip_id ?? base.tripId;
    final = {
      ...base,
      backendTxId: typeof data?.tx_id === "string" ? data.tx_id : null,
      tripId: typeof returnedId === "number" ? returnedId : base.tripId,
      servedBy: data?.served_by_node ? `node${data.served_by_node}` : null,
      status,
      httpStatus: res.status,
      finishedAt: new Date().toISOString(),
      durationMs: Math.round(performance.now() - t0),
      message:
        status === "COMMITTED"
          ? `${spec.op} completed successfully (HTTP ${res.status})`
          : detailToText(data?.detail) || `Request failed (HTTP ${res.status})`,
      replicatedImmediately:
        typeof data?.replicated_immediately === "boolean" ? data.replicated_immediately : null,
      replicateTo: data?.replicate_to ? `node${data.replicate_to}` : null,
      response: data,
    };
  } catch (err) {
    final = {
      ...base,
      status: "FAILED",
      finishedAt: new Date().toISOString(),
      durationMs: Math.round(performance.now() - t0),
      message: err instanceof Error ? `Node unreachable: ${err.message}` : "Node unreachable",
      response: null,
    };
  }
  opts.onUpdate(final);
  return final;
}

export interface ReplicationEntry {
  log_id: number;
  tx_id: string;
  source_node: string;
  target_node: string;
  operation: string;
  trip_id: number;
  status: string;
  created_at: string | null;
}

export async function fetchReplicationLog(
  node: NodeKey,
  limit = 50,
  txId?: string
): Promise<ReplicationEntry[]> {
  const qs = new URLSearchParams({ limit: String(limit) });
  if (txId) qs.set("tx_id", txId);
  try {
    const res = await fetch(`${NODES[node]}/internal/replication-log?${qs.toString()}`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.entries) ? (data.entries as ReplicationEntry[]) : [];
  } catch {
    return [];
  }
}

export interface NodeHealth {
  key: NodeKey;
  label: string;
  role: string;
  port: string;
  fragment: string;
  online: boolean;
  pendingReplications: number | null;
  failuresEnabled: boolean;
  tripCount: number | null;
}

export async function fetchAllHealth(): Promise<NodeHealth[]> {
  return Promise.all(
    NODE_META.map(async (meta): Promise<NodeHealth> => {
      const offline: NodeHealth = {
        ...meta,
        online: false,
        pendingReplications: null,
        failuresEnabled: false,
        tripCount: null,
      };
      try {
        const res = await fetch(`${NODES[meta.key]}/health`, { signal: AbortSignal.timeout(2000) });
        if (!res.ok) return offline;
        const data = await res.json().catch(() => ({}));
        return {
          ...meta,
          online: true,
          pendingReplications:
            typeof data.pending_replications === "number" ? data.pending_replications : 0,
          failuresEnabled: data.failures_enabled === true,
          tripCount: typeof data.trip_count === "number" ? data.trip_count : null,
        };
      } catch {
        return offline;
      }
    })
  );
}

export async function fetchTripSnapshots(tripId: number): Promise<TripConsistencyCheck> {
  const keys: NodeKey[] = ["node1", "node2", "node3"];
  const snapshots = await Promise.all(
    keys.map(async (node): Promise<NodeTripSnapshot> => {
      try {
        const res = await fetch(`${NODES[node]}/trips/${tripId}`, {
          signal: AbortSignal.timeout(3000),
        });
        const data = await res.json().catch(() => ({}));
        const trip = res.ok ? ((data.trip ?? data) as TripData) : null;
        return {
          node,
          status: res.status,
          servedBy: data?.served_by_node ? `NODE${data.served_by_node}` : "—",
          trip,
        };
      } catch {
        return {
          node,
          status: 0,
          servedBy: "OFFLINE",
          trip: null,
        };
      }
    })
  );

  const first = snapshots[0];
  const consistent =
    snapshots.length === 3 &&
    snapshots.every((s) => {
      if (s.status <= 0 || s.status !== first.status) return false;
      if (s.status === 404) return true;
      return (
        s.trip?.passenger_count === first.trip?.passenger_count &&
        s.trip?.trip_distance === first.trip?.trip_distance &&
        s.trip?.fare_amount === first.trip?.fare_amount &&
        s.trip?.tip === first.trip?.tip &&
        s.trip?.updated_at === first.trip?.updated_at
      );
    });

  return { tripId, consistent, snapshots };
}