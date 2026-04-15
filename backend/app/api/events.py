from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import settings
from app.models.event import SensorEvent

router = APIRouter()


engine = create_async_engine(settings.database_url, future=True)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


def _to_naive_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt
    return dt.astimezone(timezone.utc).replace(tzinfo=None)


class SensorEventOut(BaseModel):
    id: int
    sensor_id: str
    location: str
    temperature: float
    humidity: float
    severity: str
    notification_sent: bool
    error_message: str | None
    created_at: datetime


@router.get("/events", response_model=list[SensorEventOut])
async def list_events(
    severity: Literal["normal", "warning", "critical"] | None = None,
    sensor_id: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    limit: int = Query(default=50, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
):
    stmt = select(SensorEvent)

    if severity:
        stmt = stmt.where(SensorEvent.severity == severity)
    if sensor_id:
        stmt = stmt.where(SensorEvent.sensor_id == sensor_id)
    if date_from:
        stmt = stmt.where(SensorEvent.created_at >= _to_naive_utc(date_from))
    if date_to:
        stmt = stmt.where(SensorEvent.created_at <= _to_naive_utc(date_to))

    stmt = stmt.order_by(SensorEvent.created_at.desc()).limit(limit).offset(offset)

    async with SessionLocal() as session:
        result = await session.execute(stmt)
        events = result.scalars().all()

    return [
        SensorEventOut(
            id=event.id,
            sensor_id=event.sensor_id,
            location=event.location,
            temperature=event.temperature,
            humidity=event.humidity,
            severity=event.severity,
            notification_sent=event.notification_sent,
            error_message=event.error_message,
            created_at=event.created_at,
        )
        for event in events
    ]
