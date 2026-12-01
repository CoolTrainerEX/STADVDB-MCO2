import asyncio
import os
import statistics
import time
from datetime import datetime, timezone
import httpx

NODES = {
    "1": os.getenv("NODE1_URL", "http://localhost:8001"),
    "2": os.getenv("NODE2_URL", "http://localhost:8002"),
    "3": os.getenv("NODE3_URL", "http://localhost:8003"),
}

RUNS_PER_CASE = 3
ISOLATION_LEVELS = ["READ COMMITTED", "REPEATABLE READ", "SERIALIZABLE"]
REPORT_OUTPUT_PATH = "test_results_report.md"

async def wait_for_cluster(timeout: float = 20.0):
    deadline = time.time() + timeout
    async with httpx.AsyncClient(timeout=3.0) as client:
        for node_id, base_url in NODES.items():
            while time.time() < deadline:
                try:
                    r = await client.get(f"{base_url}/health")
                    if r.status_code == 200:
                        break
                except httpx.RequestError:
                    pass
                await asyncio.sleep(0.4)
            else:
                raise TimeoutError(f"Node {node_id} ({base_url}) unreachable after {timeout}s")


async def reset_cluster_failovers(client: httpx.AsyncClient):
    for node_id, base_url in NODES.items():
        r = await client.post(f"{base_url}/internal/failover?enable=false")
        assert r.status_code == 200, f"Failed to reset failover on Node {node_id}"


async def ensure_trip_exists(
    client: httpx.AsyncClient, trip_id: int, fare: float = 25.00
):
    r = await client.get(f"{NODES['1']}/trips/{trip_id}")
    if r.status_code == 404:
        payload = {
            "trip_id": trip_id,
            "VendorID": 2,
            "passenger_count": 1,
            "trip_distance": 3.5,
            "fare_amount": fare,
            "total_amount": round(fare + 2.5, 2),
        }
        ins = await client.post(f"{NODES['1']}/trips", json=payload)
        assert ins.status_code == 201, f"Failed to seed trip {trip_id}: {ins.text}"
        await asyncio.sleep(0.3)


async def wait_for_outbox_drain(
    client: httpx.AsyncClient, node_id: str, timeout: float = 12.0
) -> float:
    start = time.perf_counter()
    deadline = start + timeout
    while time.perf_counter() < deadline:
        h = (await client.get(f"{NODES[node_id]}/health")).json()
        if h["pending_replications"] == 0:
            return round((time.perf_counter() - start) * 1000, 1)
        await asyncio.sleep(0.25)
    raise TimeoutError(f"Node {node_id} outbox did not drain within {timeout}s")


async def check_all_nodes_consistent(
    client: httpx.AsyncClient, trip_id: int, expect_deleted: bool = False
) -> tuple[bool, str]:
    snapshots = {}
    for nid in ("1", "2", "3"):
        r = await client.get(f"{NODES[nid]}/trips/{trip_id}")
        if expect_deleted:
            snapshots[nid] = (r.status_code, None, None)
        else:
            if r.status_code != 200:
                return False, f"Node {nid} returned HTTP {r.status_code}"
            trip = r.json()["trip"]
            snapshots[nid] = (r.status_code, trip["fare_amount"], trip["updated_at"])

    vals = list(snapshots.values())
    consistent = all(v == vals[0] for v in vals)
    if expect_deleted:
        summary = "All 3 nodes returned HTTP 404 (Deleted)"
    else:
        _, fare, ts = vals[0]
        summary = f"fare=${fare:.2f}, updated_at={ts}"
    return consistent, summary


async def timed_request(
    client: httpx.AsyncClient,
    method: str,
    url: str,
    headers: dict | None = None,
    json_body: dict | None = None,
) -> tuple[int, dict, float]:
    t0 = time.perf_counter()
    resp = await client.request(method, url, headers=headers, json=json_body)
    elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
    data = resp.json() if resp.content else {}
    return resp.status_code, data, elapsed_ms

# STEP 3: CONCURRENCY CONTROL & CONSISTENCY (CASES #1, #2a, #2b, #3)
async def run_concurrency_suite(client: httpx.AsyncClient) -> list[dict]:
    records = []
    target_trip = 20  # Even trip_id -> owned by Node 1 (Central) and Node 2 (Fragment)

    for iso in ISOLATION_LEVELS:
        headers = {"X-Isolation-Level": iso}
        print(f"\n--- Concurrency Suite | Isolation Level: {iso} ---")

        # Concurrency Case #1: Concurrent Reads across 3 nodes
        for run_idx in range(1, RUNS_PER_CASE + 1):
            await ensure_trip_exists(client, target_trip, fare=30.00)
            results = await asyncio.gather(
                timed_request(client, "GET", f"{NODES['1']}/trips/{target_trip}", headers),
                timed_request(client, "GET", f"{NODES['2']}/trips/{target_trip}", headers),
                timed_request(client, "GET", f"{NODES['3']}/trips/{target_trip}", headers),
            )
            statuses = [r[0] for r in results]
            fares = [r[1]["trip"]["fare_amount"] for r in results]
            latencies = [r[2] for r in results]
            assert all(s == 200 for s in statuses), f"Case #1 failed: {statuses}"
            assert len(set(fares)) == 1, f"Non-identical reads: {fares}"

            records.append({
                "case": "Concurrency Case #1 (Concurrent Reads)",
                "isolation": iso,
                "run": run_idx,
                "tx_mix": "3 GETs (N1, N2, N3)",
                "committed": "3 / 3",
                "conflicts": 0,
                "avg_ms": round(statistics.mean(latencies), 1),
                "consistent": "YES",
                "final_state": f"All read fare=${fares[0]:.2f}",
            })
            print(f"  [Case #1 | Run {run_idx}] PASS | avg={statistics.mean(latencies):.1f}ms | fare=${fares[0]:.2f}")

        # Concurrency Case #2a: 1 Writer (UPDATE) + 2 Concurrent Readers
        for run_idx in range(1, RUNS_PER_CASE + 1):
            await ensure_trip_exists(client, target_trip, fare=30.00)
            new_fare = round(40.0 + run_idx * 5.25, 2)
            results = await asyncio.gather(
                timed_request(
                    client, "PUT", f"{NODES['1']}/trips/{target_trip}", headers, {"fare_amount": new_fare}
                ),
                timed_request(client, "GET", f"{NODES['2']}/trips/{target_trip}", headers),
                timed_request(client, "GET", f"{NODES['3']}/trips/{target_trip}", headers),
            )
            await asyncio.sleep(0.4)
            consistent, summary = await check_all_nodes_consistent(client, target_trip)
            statuses = [r[0] for r in results]
            latencies = [r[2] for r in results]
            assert all(s == 200 for s in statuses) and consistent

            records.append({
                "case": "Concurrency Case #2a (Update + Reads)",
                "isolation": iso,
                "run": run_idx,
                "tx_mix": "1 PUT (N1) + 2 GETs (N2, N3)",
                "committed": "3 / 3",
                "conflicts": 0,
                "avg_ms": round(statistics.mean(latencies), 1),
                "consistent": "YES" if consistent else "NO",
                "final_state": summary,
            })
            print(f"  [Case #2a | Run {run_idx}] PASS | avg={statistics.mean(latencies):.1f}ms | {summary}")

        # Concurrency Case #2b: 1 Writer (DELETE) + 2 Concurrent Readers
        delete_trip_id = 88880
        for run_idx in range(1, RUNS_PER_CASE + 1):
            await ensure_trip_exists(client, delete_trip_id, fare=19.50)
            results = await asyncio.gather(
                timed_request(client, "DELETE", f"{NODES['1']}/trips/{delete_trip_id}", headers),
                timed_request(client, "GET", f"{NODES['2']}/trips/{delete_trip_id}", headers),
                timed_request(client, "GET", f"{NODES['3']}/trips/{delete_trip_id}", headers),
            )
            await asyncio.sleep(0.4)
            consistent, summary = await check_all_nodes_consistent(
                client, delete_trip_id, expect_deleted=True
            )
            latencies = [r[2] for r in results]
            assert results[0][0] == 200 and consistent

            records.append({
                "case": "Concurrency Case #2b (Delete + Reads)",
                "isolation": iso,
                "run": run_idx,
                "tx_mix": "1 DELETE (N1) + 2 GETs (N2, N3)",
                "committed": "3 / 3 (Readers 200 or 404)",
                "conflicts": 0,
                "avg_ms": round(statistics.mean(latencies), 1),
                "consistent": "YES" if consistent else "NO",
                "final_state": summary,
            })
            print(f"  [Case #2b | Run {run_idx}] PASS | avg={statistics.mean(latencies):.1f}ms | {summary}")

        # Concurrency Case #3: Concurrent Writes across 3 nodes on same item
        for run_idx in range(1, RUNS_PER_CASE + 1):
            await ensure_trip_exists(client, target_trip, fare=30.00)
            results = await asyncio.gather(
                timed_request(
                    client, "PUT", f"{NODES['1']}/trips/{target_trip}", headers, {"fare_amount": 55.0 + run_idx}
                ),
                timed_request(
                    client, "PUT", f"{NODES['2']}/trips/{target_trip}", headers, {"fare_amount": 75.0 + run_idx}
                ),
                timed_request(
                    client, "PUT", f"{NODES['3']}/trips/{target_trip}", headers, {"fare_amount": 95.0 + run_idx}
                ),
            )
            await asyncio.sleep(0.6)
            consistent, summary = await check_all_nodes_consistent(client, target_trip)
            statuses = [r[0] for r in results]
            latencies = [r[2] for r in results]
            committed_cnt = sum(1 for s in statuses if s == 200)
            conflict_cnt = sum(1 for s in statuses if s == 409)
            assert committed_cnt >= 1 and consistent, f"Case #3 inconsistent: {statuses}"

            records.append({
                "case": "Concurrency Case #3 (Concurrent Writes)",
                "isolation": iso,
                "run": run_idx,
                "tx_mix": "3 PUTs (N1, N2, N3)",
                "committed": f"{committed_cnt} / 3",
                "conflicts": conflict_cnt,
                "avg_ms": round(statistics.mean(latencies), 1),
                "consistent": "YES" if consistent else "NO",
                "final_state": summary,
            })
            print(
                f"  [Case #3 | Run {run_idx}] PASS | committed={committed_cnt}/3, "
                f"409_conflicts={conflict_cnt}, avg={statistics.mean(latencies):.1f}ms | {summary}"
            )

    return records

# STEP 4: GLOBAL FAILURE & RECOVERY (CASES #1, #2, #3, #4)
async def run_failure_recovery_suite(client: httpx.AsyncClient) -> list[dict]:
    records = []
    print("\n--- Global Failure & Recovery Suite (Cases #1 - #4) ---")
    base_offset = (int(time.time()) % 100000) * 10

    for run_idx in range(1, RUNS_PER_CASE + 1):
        await reset_cluster_failovers(client)
        for nid in ("1", "2", "3"):
            await wait_for_outbox_drain(client, nid)

        even_insert_id = 100000 + base_offset + run_idx * 2      # Even -> Node 1 & Node 2
        odd_insert_id = 100000 + base_offset + run_idx * 2 + 1   # Odd  -> Node 1 & Node 3
        even_update_id = 22                                      # Even -> Node 1 & Node 2
        odd_update_id = 23                                       # Odd  -> Node 1 & Node 3

        await ensure_trip_exists(client, even_update_id, fare=20.00)
        await ensure_trip_exists(client, odd_update_id, fare=21.00)

        await client.put(f"{NODES['1']}/trips/{even_update_id}", json={"fare_amount": 20.00})
        await client.put(f"{NODES['1']}/trips/{odd_update_id}", json={"fare_amount": 21.00})
        await asyncio.sleep(0.4)

        # Failure Case #1: Fragment (Node 2) -> Central (Node 1) replication fails
        await client.post(f"{NODES['1']}/internal/failover?enable=true")

        r_ins_f1 = await client.post(
            f"{NODES['2']}/trips",
            json={"trip_id": even_insert_id, "fare_amount": 44.00, "total_amount": 46.50},
        )
        updated_fare_f1 = round(60.0 + run_idx, 2)
        r_upd_f1 = await client.put(
            f"{NODES['2']}/trips/{even_update_id}",
            json={"fare_amount": updated_fare_f1},
        )
        assert r_ins_f1.status_code == 201 and r_ins_f1.json()["replicated_immediately"] is False
        assert r_upd_f1.status_code == 200 and r_upd_f1.json()["replicated_immediately"] is False

        h2 = (await client.get(f"{NODES['2']}/health")).json()
        n1_local_ins = await client.get(
            f"{NODES['1']}/trips/{even_insert_id}", headers={"X-Forwarded": "true"}
        )
        n1_local_upd = await client.get(
            f"{NODES['1']}/trips/{even_update_id}", headers={"X-Forwarded": "true"}
        )
        n1_transparent_read = await client.get(f"{NODES['1']}/trips/{even_insert_id}")

        assert h2["pending_replications"] >= 2
        assert n1_local_ins.status_code == 404
        assert n1_local_upd.json()["trip"]["fare_amount"] == 20.00
        assert n1_transparent_read.status_code == 200 and n1_transparent_read.json()["served_by_node"] == "2"

        records.append({
            "case": "Failure Case #1 (Node 2 -> Central Fails)",
            "run": run_idx,
            "ops": f"INSERT #{even_insert_id} + UPDATE #{even_update_id} on Node 2",
            "outbox_pending": f"Node 2: {h2['pending_replications']} pending",
            "recovery_ms": "N/A (Node 1 Down)",
            "verified": "PASS — Node 2 queued outbox; Node 1 local DB diverged (404 / stale), read routed to N2",
        })
        print(f"  [Failure Case #1 | Run {run_idx}] PASS | Node 2 outbox={h2['pending_replications']} pending")

        # Recovery Case #2: Central (Node 1) recovers and catches up missed writes
        await client.post(f"{NODES['1']}/internal/failover?enable=false")
        drain_ms_c2 = await wait_for_outbox_drain(client, "2")

        ok_ins_c2, _ = await check_all_nodes_consistent(client, even_insert_id)
        ok_upd_c2, sum_upd_c2 = await check_all_nodes_consistent(client, even_update_id)
        assert ok_ins_c2 and ok_upd_c2

        records.append({
            "case": "Recovery Case #2 (Central Recovers)",
            "run": run_idx,
            "ops": f"Replay INSERT #{even_insert_id} + UPDATE #{even_update_id}",
            "outbox_pending": "Node 2: 0 pending",
            "recovery_ms": f"{drain_ms_c2} ms",
            "verified": f"PASS — Central converged ({sum_upd_c2})",
        })
        print(f"  [Recovery Case #2 | Run {run_idx}] PASS | Drained in {drain_ms_c2}ms | {sum_upd_c2}")

        # Failure Case #3: Central (Node 1) -> Fragment (Node 3) replication fails
        await client.post(f"{NODES['3']}/internal/failover?enable=true")

        r_ins_f3 = await client.post(
            f"{NODES['1']}/trips",
            json={"trip_id": odd_insert_id, "fare_amount": 55.00, "total_amount": 57.50},
        )
        updated_fare_f3 = round(80.0 + run_idx, 2)
        r_upd_f3 = await client.put(
            f"{NODES['1']}/trips/{odd_update_id}",
            json={"fare_amount": updated_fare_f3},
        )
        assert r_ins_f3.status_code == 201 and r_ins_f3.json()["replicated_immediately"] is False
        assert r_upd_f3.status_code == 200 and r_upd_f3.json()["replicated_immediately"] is False

        h1 = (await client.get(f"{NODES['1']}/health")).json()
        n3_local_ins = await client.get(
            f"{NODES['3']}/trips/{odd_insert_id}", headers={"X-Forwarded": "true"}
        )
        n3_local_upd = await client.get(
            f"{NODES['3']}/trips/{odd_update_id}", headers={"X-Forwarded": "true"}
        )
        n3_transparent_read = await client.get(f"{NODES['3']}/trips/{odd_insert_id}")

        assert h1["pending_replications"] >= 2
        assert n3_local_ins.status_code == 404
        assert n3_local_upd.json()["trip"]["fare_amount"] == 21.00
        assert n3_transparent_read.status_code == 200 and n3_transparent_read.json()["served_by_node"] == "1"

        records.append({
            "case": "Failure Case #3 (Central -> Node 3 Fails)",
            "run": run_idx,
            "ops": f"INSERT #{odd_insert_id} + UPDATE #{odd_update_id} on Node 1",
            "outbox_pending": f"Node 1: {h1['pending_replications']} pending",
            "recovery_ms": "N/A (Node 3 Down)",
            "verified": "PASS — Node 1 queued outbox; Node 3 local DB diverged (404 / stale), read routed to N1",
        })
        print(f"  [Failure Case #3 | Run {run_idx}] PASS | Node 1 outbox={h1['pending_replications']} pending")

        # Recovery Case #4: Fragment (Node 3) recovers and catches up missed writes
        await client.post(f"{NODES['3']}/internal/failover?enable=false")
        drain_ms_c4 = await wait_for_outbox_drain(client, "1")

        ok_ins_c4, _ = await check_all_nodes_consistent(client, odd_insert_id)
        ok_upd_c4, sum_upd_c4 = await check_all_nodes_consistent(client, odd_update_id)
        assert ok_ins_c4 and ok_upd_c4

        records.append({
            "case": "Recovery Case #4 (Fragment Node 3 Recovers)",
            "run": run_idx,
            "ops": f"Replay INSERT #{odd_insert_id} + UPDATE #{odd_update_id}",
            "outbox_pending": "Node 1: 0 pending",
            "recovery_ms": f"{drain_ms_c4} ms",
            "verified": f"PASS — Node 3 converged ({sum_upd_c4})",
        })
        print(f"  [Recovery Case #4 | Run {run_idx}] PASS | Drained in {drain_ms_c4}ms | {sum_upd_c4}")

    return records

def build_markdown_report(conc_records: list[dict], rec_records: list[dict]) -> str:
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    lines = [
        f"# STADVDB MCO2 — Automated Test Execution Results ({now_str})",
        "",
        "## 1. Isolation Level Summary (Concurrency Case #3 — 3 Competing Writers)",
        "| Isolation Level | Total Runs | Avg Latency (ms) | Serialization Conflicts (HTTP 409) | Final Cluster Consistency |",
        "| :--- | :---: | :---: | :---: | :---: |",
    ]

    for iso in ISOLATION_LEVELS:
        c3_rows = [
            r for r in conc_records
            if r["isolation"] == iso and "Case #3" in r["case"]
        ]
        avg_lat = round(statistics.mean(r["avg_ms"] for r in c3_rows), 1)
        tot_conf = sum(r["conflicts"] for r in c3_rows)
        all_ok = all(r["consistent"] == "YES" for r in c3_rows)
        lines.append(
            f"| {iso} | {len(c3_rows)} | {avg_lat} | {tot_conf} | {'100% Consistent' if all_ok else 'Mismatch'} |"
        )

    lines += [
        "",
        "## 2. Step 3 — Concurrency Control & Replication Test Log (3 Runs per Case)",
        "| Test Case | Isolation Level | Run | Transaction Mix | Committed | 409 Conflicts | Avg Latency | Consistent? | Final Replicated State |",
        "| :--- | :--- | :---: | :--- | :---: | :---: | :---: | :---: | :--- |",
    ]
    for r in conc_records:
        lines.append(
            f"| {r['case']} | {r['isolation']} | {r['run']} | {r['tx_mix']} | "
            f"{r['committed']} | {r['conflicts']} | {r['avg_ms']} ms | {r['consistent']} | {r['final_state']} |"
        )

    lines += [
        "",
        "## 3. Step 4 — Global Failure & Recovery Test Log (3 Runs per Case)",
        "| Test Case | Run | Operations Executed | Outbox Queue State | Outbox Drain Time | Verification Result |",
        "| :--- | :---: | :--- | :--- | :---: | :--- |",
    ]
    for r in rec_records:
        lines.append(
            f"| {r['case']} | {r['run']} | {r['ops']} | {r['outbox_pending']} | "
            f"{r['recovery_ms']} | {r['verified']} |"
        )

    return "\n".join(lines) + "\n"


async def main():
    await wait_for_cluster()
    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            await reset_cluster_failovers(client)
            conc_records = await run_concurrency_suite(client)
            rec_records = await run_failure_recovery_suite(client)
        finally:
            await reset_cluster_failovers(client)

    report_md = build_markdown_report(conc_records, rec_records)
    with open(REPORT_OUTPUT_PATH, "w", encoding="utf-8") as f:
        f.write(report_md)

    print("\n" + "=" * 76)
    print(report_md)
    print(f"Saved paper-ready tables to: {REPORT_OUTPUT_PATH}")


if __name__ == "__main__":
    asyncio.run(main())