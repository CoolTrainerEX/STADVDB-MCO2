# STADVDB MCO2 — Automated Test Execution Results (2026-12-02 19:18:21 UTC)

## 1. Isolation Level Summary (Concurrency Case #3 — 3 Competing Writers)
| Isolation Level | Total Runs | Avg Latency (ms) | Serialization Conflicts (HTTP 409) | Final Cluster Consistency |
| :--- | :---: | :---: | :---: | :---: |
| READ COMMITTED | 3 | 117.1 | 0 | 100% Consistent |
| REPEATABLE READ | 3 | 111.1 | 0 | 100% Consistent |
| SERIALIZABLE | 3 | 144.9 | 0 | 100% Consistent |

## 2. Step 3 — Concurrency Control & Replication Test Log (3 Runs per Case)
| Test Case | Isolation Level | Run | Transaction Mix | Committed | 409 Conflicts | Avg Latency | Consistent? | Final Replicated State |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| Concurrency Case #1 (Concurrent Reads) | READ COMMITTED | 1 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 16.0 ms | YES | All read fare=$10.70 |
| Concurrency Case #1 (Concurrent Reads) | READ COMMITTED | 2 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 32.5 ms | YES | All read fare=$10.70 |
| Concurrency Case #1 (Concurrent Reads) | READ COMMITTED | 3 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 14.9 ms | YES | All read fare=$10.70 |
| Concurrency Case #2a (Update + Reads) | READ COMMITTED | 1 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 43.2 ms | YES | fare=$45.25, updated_at=2026-12-02T19:17:48.384243Z |
| Concurrency Case #2a (Update + Reads) | READ COMMITTED | 2 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 36.4 ms | YES | fare=$50.50, updated_at=2026-12-02T19:17:48.931208Z |
| Concurrency Case #2a (Update + Reads) | READ COMMITTED | 3 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 39.5 ms | YES | fare=$55.75, updated_at=2026-12-02T19:17:49.469917Z |
| Concurrency Case #2b (Delete + Reads) | READ COMMITTED | 1 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 33.8 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | READ COMMITTED | 2 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 18.6 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | READ COMMITTED | 3 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 26.0 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #3 (Concurrent Writes) | READ COMMITTED | 1 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 128.9 ms | YES | fare=$96.00, updated_at=2026-12-02T19:17:52.787497Z |
| Concurrency Case #3 (Concurrent Writes) | READ COMMITTED | 2 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 124.2 ms | YES | fare=$97.00, updated_at=2026-12-02T19:17:53.577121Z |
| Concurrency Case #3 (Concurrent Writes) | READ COMMITTED | 3 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 98.3 ms | YES | fare=$98.00, updated_at=2026-12-02T19:17:54.353194Z |
| Concurrency Case #1 (Concurrent Reads) | REPEATABLE READ | 1 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 13.9 ms | YES | All read fare=$98.00 |
| Concurrency Case #1 (Concurrent Reads) | REPEATABLE READ | 2 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 15.2 ms | YES | All read fare=$98.00 |
| Concurrency Case #1 (Concurrent Reads) | REPEATABLE READ | 3 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 13.4 ms | YES | All read fare=$98.00 |
| Concurrency Case #2a (Update + Reads) | REPEATABLE READ | 1 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 35.8 ms | YES | fare=$45.25, updated_at=2026-12-02T19:17:55.173234Z |
| Concurrency Case #2a (Update + Reads) | REPEATABLE READ | 2 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 36.2 ms | YES | fare=$50.50, updated_at=2026-12-02T19:17:55.701164Z |
| Concurrency Case #2a (Update + Reads) | REPEATABLE READ | 3 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 36.6 ms | YES | fare=$55.75, updated_at=2026-12-02T19:17:56.254927Z |
| Concurrency Case #2b (Delete + Reads) | REPEATABLE READ | 1 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 26.8 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | REPEATABLE READ | 2 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 21.6 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | REPEATABLE READ | 3 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 24.0 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #3 (Concurrent Writes) | REPEATABLE READ | 1 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 106.8 ms | YES | fare=$96.00, updated_at=2026-12-02T19:17:59.560628Z |
| Concurrency Case #3 (Concurrent Writes) | REPEATABLE READ | 2 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 120.4 ms | YES | fare=$97.00, updated_at=2026-12-02T19:18:00.330646Z |
| Concurrency Case #3 (Concurrent Writes) | REPEATABLE READ | 3 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 106.2 ms | YES | fare=$98.00, updated_at=2026-12-02T19:18:01.110329Z |
| Concurrency Case #1 (Concurrent Reads) | SERIALIZABLE | 1 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 12.8 ms | YES | All read fare=$98.00 |
| Concurrency Case #1 (Concurrent Reads) | SERIALIZABLE | 2 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 12.5 ms | YES | All read fare=$98.00 |
| Concurrency Case #1 (Concurrent Reads) | SERIALIZABLE | 3 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 17.6 ms | YES | All read fare=$98.00 |
| Concurrency Case #2a (Update + Reads) | SERIALIZABLE | 1 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 36.5 ms | YES | fare=$45.25, updated_at=2026-12-02T19:18:01.942685Z |
| Concurrency Case #2a (Update + Reads) | SERIALIZABLE | 2 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 37.2 ms | YES | fare=$50.50, updated_at=2026-12-02T19:18:02.474272Z |
| Concurrency Case #2a (Update + Reads) | SERIALIZABLE | 3 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 32.5 ms | YES | fare=$55.75, updated_at=2026-12-02T19:18:03.004506Z |
| Concurrency Case #2b (Delete + Reads) | SERIALIZABLE | 1 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 50.6 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | SERIALIZABLE | 2 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 32.4 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | SERIALIZABLE | 3 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 46.9 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #3 (Concurrent Writes) | SERIALIZABLE | 1 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 160.1 ms | YES | fare=$96.00, updated_at=2026-12-02T19:18:06.533651Z |
| Concurrency Case #3 (Concurrent Writes) | SERIALIZABLE | 2 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 131.1 ms | YES | fare=$97.00, updated_at=2026-12-02T19:18:07.388110Z |
| Concurrency Case #3 (Concurrent Writes) | SERIALIZABLE | 3 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 143.5 ms | YES | fare=$98.00, updated_at=2026-12-02T19:18:08.220064Z |

## 3. Step 4 — Global Failure & Recovery Test Log (3 Runs per Case)
| Test Case | Run | Operations Executed | Outbox Queue State | Outbox Drain Time | Verification Result |
| :--- | :---: | :--- | :--- | :---: | :--- |
| Failure Case #1 (Node 2 -> Central Fails) | 1 | INSERT #490882 + UPDATE #22 on Node 2 | Node 2: 2 pending | N/A (Node 1 Down) | PASS — Node 2 queued outbox; Node 1 local DB diverged (404 / stale), read routed to N2 |
| Recovery Case #2 (Central Recovers) | 1 | Replay INSERT #490882 + UPDATE #22 | Node 2: 0 pending | 2137.7 ms | PASS — Central converged (fare=$61.00, updated_at=2026-12-02T19:18:09.805768Z) |
| Failure Case #3 (Central -> Node 3 Fails) | 1 | INSERT #490883 + UPDATE #23 on Node 1 | Node 1: 2 pending | N/A (Node 3 Down) | PASS — Node 1 queued outbox; Node 3 local DB diverged (404 / stale), read routed to N1 |
| Recovery Case #4 (Fragment Node 3 Recovers) | 1 | Replay INSERT #490883 + UPDATE #23 | Node 1: 0 pending | 1350.4 ms | PASS — Node 3 converged (fare=$81.00, updated_at=2026-12-02T19:18:12.237797Z) |
| Failure Case #1 (Node 2 -> Central Fails) | 2 | INSERT #490884 + UPDATE #22 on Node 2 | Node 2: 2 pending | N/A (Node 1 Down) | PASS — Node 2 queued outbox; Node 1 local DB diverged (404 / stale), read routed to N2 |
| Recovery Case #2 (Central Recovers) | 2 | Replay INSERT #490884 + UPDATE #22 | Node 2: 0 pending | 1379.1 ms | PASS — Central converged (fare=$62.00, updated_at=2026-12-02T19:18:14.496464Z) |
| Failure Case #3 (Central -> Node 3 Fails) | 2 | INSERT #490885 + UPDATE #23 on Node 1 | Node 1: 2 pending | N/A (Node 3 Down) | PASS — Node 1 queued outbox; Node 3 local DB diverged (404 / stale), read routed to N1 |
| Recovery Case #4 (Fragment Node 3 Recovers) | 2 | Replay INSERT #490885 + UPDATE #23 | Node 1: 0 pending | 1619.9 ms | PASS — Node 3 converged (fare=$82.00, updated_at=2026-12-02T19:18:16.153371Z) |
| Failure Case #1 (Node 2 -> Central Fails) | 3 | INSERT #490886 + UPDATE #22 on Node 2 | Node 2: 2 pending | N/A (Node 1 Down) | PASS — Node 2 queued outbox; Node 1 local DB diverged (404 / stale), read routed to N2 |
| Recovery Case #2 (Central Recovers) | 3 | Replay INSERT #490886 + UPDATE #22 | Node 2: 0 pending | 1340.8 ms | PASS — Central converged (fare=$63.00, updated_at=2026-12-02T19:18:18.644088Z) |
| Failure Case #3 (Central -> Node 3 Fails) | 3 | INSERT #490887 + UPDATE #23 on Node 1 | Node 1: 2 pending | N/A (Node 3 Down) | PASS — Node 1 queued outbox; Node 3 local DB diverged (404 / stale), read routed to N1 |
| Recovery Case #4 (Fragment Node 3 Recovers) | 3 | Replay INSERT #490887 + UPDATE #23 | Node 1: 0 pending | 1595.2 ms | PASS — Node 3 converged (fare=$83.00, updated_at=2026-12-02T19:18:20.231001Z) |
