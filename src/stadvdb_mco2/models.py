from datetime import datetime, timezone
from typing import Optional
from sqlmodel import Field, SQLModel


class TaxiTrip(SQLModel, table=True):
    __tablename__ = "taxi_trips"

    trip_id: Optional[int] = Field(default=None, primary_key=True)
    passenger_count: Optional[int] = None
    trip_distance: Optional[float] = None
    fare_amount: Optional[float] = None
    tip: Optional[float] = None
    updated_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc)
    )


class ReplicationLog(SQLModel, table=True):
    __tablename__ = "replication_log"

    log_id: Optional[int] = Field(default=None, primary_key=True)
    tx_id: str = Field(index=True)
    target_node: str
    operation: str
    trip_id: int
    payload_json: str
    status: str = Field(default="PENDING", index=True)
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc)
    )