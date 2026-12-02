import csv
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

from sqlmodel import Session, SQLModel, create_engine, text
from stadvdb_mco2.models import TaxiTrip

CSV_PATH = Path("data/green_taxi_data.csv")
MAX_ROWS = 10000  

NODE_URLS = {
    "node1": os.getenv(
        "SEED_NODE1_URL",
        "postgresql+psycopg://ddb_user:ddb_password@localhost:5436/taxi_node1",
    ),
    "node2": os.getenv(
        "SEED_NODE2_URL",
        "postgresql+psycopg://ddb_user:ddb_password@localhost:5434/taxi_node2",
    ),
    "node3": os.getenv(
        "SEED_NODE3_URL",
        "postgresql+psycopg://ddb_user:ddb_password@localhost:5435/taxi_node3",
    ),
}


def parse_int(val: str | None) -> int | None:
    if val is None or val.strip() == "":
        return None
    return int(float(val.strip()))


def parse_float(val: str | None) -> float | None:
    if val is None or val.strip() == "":
        return None
    return float(val.strip())

def make_trip(trip_id: int, row: dict[str, str], now: datetime) -> TaxiTrip:
    return TaxiTrip(
        trip_id=trip_id,
        passenger_count=parse_int(row.get("passenger_count")),
        trip_distance=parse_float(row.get("trip_distance")),
        fare_amount=parse_float(row.get("fare_amount")),
        tip=parse_float(row.get("tip_amount")),
        updated_at=now,
    )


def main():
    engines = {name: create_engine(url) for name, url in NODE_URLS.items()}

    for engine in engines.values():
        SQLModel.metadata.create_all(engine)

    # --if-empty: skip seeding when Node 1 already has data (used by docker compose)
    if "--if-empty" in sys.argv:
        with Session(engines["node1"]) as session:
            existing = session.exec(text("SELECT COUNT(*) FROM taxi_trips")).one()
        if int(existing[0] if hasattr(existing, "__getitem__") else existing) > 0:
            print("Node 1 already has data; skipping seed.")
            return

    now = datetime.now(timezone.utc)
    node1_rows, node2_rows, node3_rows = [], [], []

    with CSV_PATH.open(mode="r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for idx, row in enumerate(reader, start=1):
            if idx > MAX_ROWS:
                break
            node1_rows.append(make_trip(idx, row, now))
            if idx % 2 == 0:
                node2_rows.append(make_trip(idx, row, now))
            else:
                node3_rows.append(make_trip(idx, row, now))

    batches = {
        "node1": node1_rows,
        "node2": node2_rows,
        "node3": node3_rows,
    }

    for name, engine in engines.items():
        with Session(engine) as session:
            session.exec(text("TRUNCATE TABLE taxi_trips RESTART IDENTITY;"))
            session.bulk_save_objects(batches[name])
            session.commit()
            # keep the trip_id sequence ahead of the seeded ids (auto-assigned inserts)
            session.exec(
                text(
                    "SELECT setval(pg_get_serial_sequence('taxi_trips', 'trip_id'), "
                    "COALESCE((SELECT MAX(trip_id) FROM taxi_trips), 0) + 1, false)"
                )
            )
            session.commit()
        print(f"Seeded {name}: {len(batches[name])} rows")


if __name__ == "__main__":
    main()