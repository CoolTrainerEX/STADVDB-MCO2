# STADVDB MCO2 — Automated Test Execution Results (2026-12-02 08:47:35 UTC)

## 1. Isolation Level Summary (Concurrency Case #3 — 3 Competing Writers)
| Isolation Level | Total Runs | Avg Latency (ms) | Serialization Conflicts (HTTP 409) | Final Cluster Consistency |
| :--- | :---: | :---: | :---: | :---: |
| READ COMMITTED | 3 | 140.5 | 0 | 100% Consistent |
| REPEATABLE READ | 3 | 134.7 | 0 | 100% Consistent |
| SERIALIZABLE | 3 | 134.3 | 0 | 100% Consistent |

## 2. Step 3 — Concurrency Control & Replication Test Log (3 Runs per Case)
| Test Case | Isolation Level | Run | Transaction Mix | Committed | 409 Conflicts | Avg Latency | Consistent? | Final Replicated State |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| Concurrency Case #1 (Concurrent Reads) | READ COMMITTED | 1 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 16.7 ms | YES | All read fare=$10.70 |
| Concurrency Case #1 (Concurrent Reads) | READ COMMITTED | 2 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 17.9 ms | YES | All read fare=$10.70 |
| Concurrency Case #1 (Concurrent Reads) | READ COMMITTED | 3 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 19.0 ms | YES | All read fare=$10.70 |
| Concurrency Case #2a (Update + Reads) | READ COMMITTED | 1 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 45.1 ms | YES | fare=$45.25, updated_at=2026-12-02T08:47:02.918553Z |
| Concurrency Case #2a (Update + Reads) | READ COMMITTED | 2 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 65.9 ms | YES | fare=$50.50, updated_at=2026-12-02T08:47:03.500390Z |
| Concurrency Case #2a (Update + Reads) | READ COMMITTED | 3 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 44.9 ms | YES | fare=$55.75, updated_at=2026-12-02T08:47:04.122714Z |
| Concurrency Case #2b (Delete + Reads) | READ COMMITTED | 1 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 44.6 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | READ COMMITTED | 2 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 53.1 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | READ COMMITTED | 3 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 37.6 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #3 (Concurrent Writes) | READ COMMITTED | 1 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 139.2 ms | YES | fare=$96.00, updated_at=2026-12-02T08:47:07.824660Z |
| Concurrency Case #3 (Concurrent Writes) | READ COMMITTED | 2 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 131.2 ms | YES | fare=$97.00, updated_at=2026-12-02T08:47:08.645315Z |
| Concurrency Case #3 (Concurrent Writes) | READ COMMITTED | 3 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 151.1 ms | YES | fare=$98.00, updated_at=2026-12-02T08:47:09.473014Z |
| Concurrency Case #1 (Concurrent Reads) | REPEATABLE READ | 1 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 26.8 ms | YES | All read fare=$98.00 |
| Concurrency Case #1 (Concurrent Reads) | REPEATABLE READ | 2 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 21.1 ms | YES | All read fare=$98.00 |
| Concurrency Case #1 (Concurrent Reads) | REPEATABLE READ | 3 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 26.0 ms | YES | All read fare=$98.00 |
| Concurrency Case #2a (Update + Reads) | REPEATABLE READ | 1 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 52.0 ms | YES | fare=$45.25, updated_at=2026-12-02T08:47:10.411831Z |
| Concurrency Case #2a (Update + Reads) | REPEATABLE READ | 2 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 58.8 ms | YES | fare=$50.50, updated_at=2026-12-02T08:47:11.011706Z |
| Concurrency Case #2a (Update + Reads) | REPEATABLE READ | 3 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 51.3 ms | YES | fare=$55.75, updated_at=2026-12-02T08:47:11.613529Z |
| Concurrency Case #2b (Delete + Reads) | REPEATABLE READ | 1 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 35.0 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | REPEATABLE READ | 2 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 31.6 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | REPEATABLE READ | 3 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 70.3 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #3 (Concurrent Writes) | REPEATABLE READ | 1 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 140.4 ms | YES | fare=$96.00, updated_at=2026-12-02T08:47:15.180016Z |
| Concurrency Case #3 (Concurrent Writes) | REPEATABLE READ | 2 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 138.0 ms | YES | fare=$97.00, updated_at=2026-12-02T08:47:16.033416Z |
| Concurrency Case #3 (Concurrent Writes) | REPEATABLE READ | 3 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 125.7 ms | YES | fare=$98.00, updated_at=2026-12-02T08:47:16.824483Z |
| Concurrency Case #1 (Concurrent Reads) | SERIALIZABLE | 1 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 25.2 ms | YES | All read fare=$98.00 |
| Concurrency Case #1 (Concurrent Reads) | SERIALIZABLE | 2 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 14.9 ms | YES | All read fare=$98.00 |
| Concurrency Case #1 (Concurrent Reads) | SERIALIZABLE | 3 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 24.3 ms | YES | All read fare=$98.00 |
| Concurrency Case #2a (Update + Reads) | SERIALIZABLE | 1 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 53.2 ms | YES | fare=$45.25, updated_at=2026-12-02T08:47:17.740721Z |
| Concurrency Case #2a (Update + Reads) | SERIALIZABLE | 2 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 49.8 ms | YES | fare=$50.50, updated_at=2026-12-02T08:47:18.325166Z |
| Concurrency Case #2a (Update + Reads) | SERIALIZABLE | 3 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 48.7 ms | YES | fare=$55.75, updated_at=2026-12-02T08:47:18.893860Z |
| Concurrency Case #2b (Delete + Reads) | SERIALIZABLE | 1 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 46.9 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | SERIALIZABLE | 2 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 59.0 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | SERIALIZABLE | 3 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 73.9 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #3 (Concurrent Writes) | SERIALIZABLE | 1 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 132.7 ms | YES | fare=$96.00, updated_at=2026-12-02T08:47:22.564784Z |
| Concurrency Case #3 (Concurrent Writes) | SERIALIZABLE | 2 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 155.5 ms | YES | fare=$97.00, updated_at=2026-12-02T08:47:23.424672Z |
| Concurrency Case #3 (Concurrent Writes) | SERIALIZABLE | 3 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 114.7 ms | YES | fare=$98.00, updated_at=2026-12-02T08:47:24.220580Z |

## 3. Step 4 — Global Failure & Recovery Test Log (3 Runs per Case)
| Test Case | Run | Operations Executed | Outbox Queue State | Outbox Drain Time | Verification Result |
| :--- | :---: | :--- | :--- | :---: | :--- |
| Failure Case #1 (Node 2 -> Central Fails) | 1 | INSERT #112442 + UPDATE #22 on Node 2 | Node 2: 2 pending | N/A (Node 1 Down) | PASS — Node 2 queued outbox; Node 1 local DB diverged (404 / stale), read routed to N2 |
| Recovery Case #2 (Central Recovers) | 1 | Replay INSERT #112442 + UPDATE #22 | Node 2: 0 pending | 559.4 ms | PASS — Central converged (fare=$61.00, updated_at=2026-12-02T08:47:25.758564Z) |
| Failure Case #3 (Central -> Node 3 Fails) | 1 | INSERT #112443 + UPDATE #23 on Node 1 | Node 1: 2 pending | N/A (Node 3 Down) | PASS — Node 1 queued outbox; Node 3 local DB diverged (404 / stale), read routed to N1 |
| Recovery Case #4 (Fragment Node 3 Recovers) | 1 | Replay INSERT #112443 + UPDATE #23 | Node 1: 0 pending | 2228.3 ms | PASS — Node 3 converged (fare=$81.00, updated_at=2026-12-02T08:47:26.579837Z) |
| Failure Case #1 (Node 2 -> Central Fails) | 2 | INSERT #112444 + UPDATE #22 on Node 2 | Node 2: 2 pending | N/A (Node 1 Down) | PASS — Node 2 queued outbox; Node 1 local DB diverged (404 / stale), read routed to N2 |
| Recovery Case #2 (Central Recovers) | 2 | Replay INSERT #112444 + UPDATE #22 | Node 2: 0 pending | 547.7 ms | PASS — Central converged (fare=$62.00, updated_at=2026-12-02T08:47:29.755679Z) |
| Failure Case #3 (Central -> Node 3 Fails) | 2 | INSERT #112445 + UPDATE #23 on Node 1 | Node 1: 2 pending | N/A (Node 3 Down) | PASS — Node 1 queued outbox; Node 3 local DB diverged (404 / stale), read routed to N1 |
| Recovery Case #4 (Fragment Node 3 Recovers) | 2 | Replay INSERT #112445 + UPDATE #23 | Node 1: 0 pending | 280.9 ms | PASS — Node 3 converged (fare=$82.00, updated_at=2026-12-02T08:47:30.564884Z) |
| Failure Case #1 (Node 2 -> Central Fails) | 3 | INSERT #112446 + UPDATE #22 on Node 2 | Node 2: 2 pending | N/A (Node 1 Down) | PASS — Node 2 queued outbox; Node 1 local DB diverged (404 / stale), read routed to N2 |
| Recovery Case #2 (Central Recovers) | 3 | Replay INSERT #112446 + UPDATE #22 | Node 2: 0 pending | 830.4 ms | PASS — Central converged (fare=$63.00, updated_at=2026-12-02T08:47:31.663656Z) |
| Failure Case #3 (Central -> Node 3 Fails) | 3 | INSERT #112447 + UPDATE #23 on Node 1 | Node 1: 2 pending | N/A (Node 3 Down) | PASS — Node 1 queued outbox; Node 3 local DB diverged (404 / stale), read routed to N1 |
| Recovery Case #4 (Fragment Node 3 Recovers) | 3 | Replay INSERT #112447 + UPDATE #23 | Node 1: 0 pending | 2194.7 ms | PASS — Node 3 converged (fare=$83.00, updated_at=2026-12-02T08:47:32.797586Z) |
