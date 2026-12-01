# STADVDB MCO2 — Automated Test Execution Results (2026-12-01 17:30:42 UTC)

## 1. Isolation Level Summary (Concurrency Case #3 — 3 Competing Writers)
| Isolation Level | Total Runs | Avg Latency (ms) | Serialization Conflicts (HTTP 409) | Final Cluster Consistency |
| :--- | :---: | :---: | :---: | :---: |
| READ COMMITTED | 3 | 117.5 | 0 | 100% Consistent |
| REPEATABLE READ | 3 | 107.6 | 0 | 100% Consistent |
| SERIALIZABLE | 3 | 148.0 | 0 | 100% Consistent |

## 2. Step 3 — Concurrency Control & Replication Test Log (3 Runs per Case)
| Test Case | Isolation Level | Run | Transaction Mix | Committed | 409 Conflicts | Avg Latency | Consistent? | Final Replicated State |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: | :---: | :--- |
| Concurrency Case #1 (Concurrent Reads) | READ COMMITTED | 1 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 12.7 ms | YES | All read fare=$98.00 |
| Concurrency Case #1 (Concurrent Reads) | READ COMMITTED | 2 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 13.4 ms | YES | All read fare=$98.00 |
| Concurrency Case #1 (Concurrent Reads) | READ COMMITTED | 3 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 13.7 ms | YES | All read fare=$98.00 |
| Concurrency Case #2a (Update + Reads) | READ COMMITTED | 1 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 38.6 ms | YES | fare=$45.25, updated_at=2026-12-01T17:30:09.706866Z |
| Concurrency Case #2a (Update + Reads) | READ COMMITTED | 2 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 35.6 ms | YES | fare=$50.50, updated_at=2026-12-01T17:30:10.239022Z |
| Concurrency Case #2a (Update + Reads) | READ COMMITTED | 3 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 38.7 ms | YES | fare=$55.75, updated_at=2026-12-01T17:30:10.776551Z |
| Concurrency Case #2b (Delete + Reads) | READ COMMITTED | 1 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 29.4 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | READ COMMITTED | 2 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 44.4 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | READ COMMITTED | 3 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 24.9 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #3 (Concurrent Writes) | READ COMMITTED | 1 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 123.9 ms | YES | fare=$96.00, updated_at=2026-12-01T17:30:14.170944Z |
| Concurrency Case #3 (Concurrent Writes) | READ COMMITTED | 2 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 134.8 ms | YES | fare=$97.00, updated_at=2026-12-01T17:30:14.958651Z |
| Concurrency Case #3 (Concurrent Writes) | READ COMMITTED | 3 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 93.9 ms | YES | fare=$98.00, updated_at=2026-12-01T17:30:15.707026Z |
| Concurrency Case #1 (Concurrent Reads) | REPEATABLE READ | 1 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 12.1 ms | YES | All read fare=$98.00 |
| Concurrency Case #1 (Concurrent Reads) | REPEATABLE READ | 2 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 11.6 ms | YES | All read fare=$98.00 |
| Concurrency Case #1 (Concurrent Reads) | REPEATABLE READ | 3 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 12.2 ms | YES | All read fare=$98.00 |
| Concurrency Case #2a (Update + Reads) | REPEATABLE READ | 1 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 34.0 ms | YES | fare=$45.25, updated_at=2026-12-01T17:30:16.535955Z |
| Concurrency Case #2a (Update + Reads) | REPEATABLE READ | 2 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 33.5 ms | YES | fare=$50.50, updated_at=2026-12-01T17:30:17.187216Z |
| Concurrency Case #2a (Update + Reads) | REPEATABLE READ | 3 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 35.8 ms | YES | fare=$55.75, updated_at=2026-12-01T17:30:17.713118Z |
| Concurrency Case #2b (Delete + Reads) | REPEATABLE READ | 1 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 25.9 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | REPEATABLE READ | 2 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 18.5 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | REPEATABLE READ | 3 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 30.8 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #3 (Concurrent Writes) | REPEATABLE READ | 1 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 94.9 ms | YES | fare=$96.00, updated_at=2026-12-01T17:30:21.000108Z |
| Concurrency Case #3 (Concurrent Writes) | REPEATABLE READ | 2 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 93.7 ms | YES | fare=$97.00, updated_at=2026-12-01T17:30:21.769557Z |
| Concurrency Case #3 (Concurrent Writes) | REPEATABLE READ | 3 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 134.3 ms | YES | fare=$98.00, updated_at=2026-12-01T17:30:22.568140Z |
| Concurrency Case #1 (Concurrent Reads) | SERIALIZABLE | 1 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 16.4 ms | YES | All read fare=$98.00 |
| Concurrency Case #1 (Concurrent Reads) | SERIALIZABLE | 2 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 17.4 ms | YES | All read fare=$98.00 |
| Concurrency Case #1 (Concurrent Reads) | SERIALIZABLE | 3 | 3 GETs (N1, N2, N3) | 3 / 3 | 0 | 15.7 ms | YES | All read fare=$98.00 |
| Concurrency Case #2a (Update + Reads) | SERIALIZABLE | 1 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 39.9 ms | YES | fare=$45.25, updated_at=2026-12-01T17:30:23.430295Z |
| Concurrency Case #2a (Update + Reads) | SERIALIZABLE | 2 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 37.5 ms | YES | fare=$50.50, updated_at=2026-12-01T17:30:23.982615Z |
| Concurrency Case #2a (Update + Reads) | SERIALIZABLE | 3 | 1 PUT (N1) + 2 GETs (N2, N3) | 3 / 3 | 0 | 34.1 ms | YES | fare=$55.75, updated_at=2026-12-01T17:30:24.527319Z |
| Concurrency Case #2b (Delete + Reads) | SERIALIZABLE | 1 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 17.8 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | SERIALIZABLE | 2 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 21.7 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #2b (Delete + Reads) | SERIALIZABLE | 3 | 1 DELETE (N1) + 2 GETs (N2, N3) | 3 / 3 (Readers 200 or 404) | 0 | 21.1 ms | YES | All 3 nodes returned HTTP 404 (Deleted) |
| Concurrency Case #3 (Concurrent Writes) | SERIALIZABLE | 1 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 116.6 ms | YES | fare=$96.00, updated_at=2026-12-01T17:30:27.823348Z |
| Concurrency Case #3 (Concurrent Writes) | SERIALIZABLE | 2 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 227.2 ms | YES | fare=$97.00, updated_at=2026-12-01T17:30:28.667534Z |
| Concurrency Case #3 (Concurrent Writes) | SERIALIZABLE | 3 | 3 PUTs (N1, N2, N3) | 3 / 3 | 0 | 100.1 ms | YES | fare=$98.00, updated_at=2026-12-01T17:30:29.523586Z |

## 3. Step 4 — Global Failure & Recovery Test Log (3 Runs per Case)
| Test Case | Run | Operations Executed | Outbox Queue State | Outbox Drain Time | Verification Result |
| :--- | :---: | :--- | :--- | :---: | :--- |
| Failure Case #1 (Node 2 -> Central Fails) | 1 | INSERT #562302 + UPDATE #22 on Node 2 | Node 2: 2 pending | N/A (Node 1 Down) | PASS — Node 2 queued outbox; Node 1 local DB diverged (404 / stale), read routed to N2 |
| Recovery Case #2 (Central Recovers) | 1 | Replay INSERT #562302 + UPDATE #22 | Node 2: 0 pending | 1892.3 ms | PASS — Central converged (fare=$61.00, updated_at=2026-12-01T17:30:30.971029Z) |
| Failure Case #3 (Central -> Node 3 Fails) | 1 | INSERT #562303 + UPDATE #23 on Node 1 | Node 1: 2 pending | N/A (Node 3 Down) | PASS — Node 1 queued outbox; Node 3 local DB diverged (404 / stale), read routed to N1 |
| Recovery Case #4 (Fragment Node 3 Recovers) | 1 | Replay INSERT #562303 + UPDATE #23 | Node 1: 0 pending | 1376.0 ms | PASS — Node 3 converged (fare=$81.00, updated_at=2026-12-01T17:30:33.133885Z) |
| Failure Case #1 (Node 2 -> Central Fails) | 2 | INSERT #562304 + UPDATE #22 on Node 2 | Node 2: 2 pending | N/A (Node 1 Down) | PASS — Node 2 queued outbox; Node 1 local DB diverged (404 / stale), read routed to N2 |
| Recovery Case #2 (Central Recovers) | 2 | Replay INSERT #562304 + UPDATE #22 | Node 2: 0 pending | 1609.8 ms | PASS — Central converged (fare=$62.00, updated_at=2026-12-01T17:30:35.370017Z) |
| Failure Case #3 (Central -> Node 3 Fails) | 2 | INSERT #562305 + UPDATE #23 on Node 1 | Node 1: 2 pending | N/A (Node 3 Down) | PASS — Node 1 queued outbox; Node 3 local DB diverged (404 / stale), read routed to N1 |
| Recovery Case #4 (Fragment Node 3 Recovers) | 2 | Replay INSERT #562305 + UPDATE #23 | Node 1: 0 pending | 1083.8 ms | PASS — Node 3 converged (fare=$82.00, updated_at=2026-12-01T17:30:37.235057Z) |
| Failure Case #1 (Node 2 -> Central Fails) | 3 | INSERT #562306 + UPDATE #22 on Node 2 | Node 2: 2 pending | N/A (Node 1 Down) | PASS — Node 2 queued outbox; Node 1 local DB diverged (404 / stale), read routed to N2 |
| Recovery Case #2 (Central Recovers) | 3 | Replay INSERT #562306 + UPDATE #22 | Node 2: 0 pending | 1923.2 ms | PASS — Central converged (fare=$63.00, updated_at=2026-12-01T17:30:39.166627Z) |
| Failure Case #3 (Central -> Node 3 Fails) | 3 | INSERT #562307 + UPDATE #23 on Node 1 | Node 1: 2 pending | N/A (Node 3 Down) | PASS — Node 1 queued outbox; Node 3 local DB diverged (404 / stale), read routed to N1 |
| Recovery Case #4 (Fragment Node 3 Recovers) | 3 | Replay INSERT #562307 + UPDATE #23 | Node 1: 0 pending | 1093.6 ms | PASS — Node 3 converged (fare=$83.00, updated_at=2026-12-01T17:30:41.376884Z) |
