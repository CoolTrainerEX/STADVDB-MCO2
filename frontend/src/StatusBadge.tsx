import type { TxStatus } from "./api";

export default function StatusBadge({ status }: { status: TxStatus }) {
  return <span className={`tx-status tx-${status}`}>{status}</span>;
}