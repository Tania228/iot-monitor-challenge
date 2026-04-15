import asyncio
import json
from datetime import datetime, timezone
from pathlib import Path

import httpx
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import settings
from app.models.event import SensorEvent
from app.tasks import celery_app


RULES_PATH = Path("/app/rules.json")
engine = create_async_engine(settings.database_url, future=True)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


def _load_rules() -> dict:
    with RULES_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)


def _calculate_severity(temperature: float, humidity: float, rules: dict) -> str:
    temp_thresholds = rules["temperature"]["thresholds"]
    humidity_thresholds = rules["humidity"]["thresholds"]

    if (
        temperature > temp_thresholds["critical"]
        or humidity > humidity_thresholds["critical"]
    ):
        return "critical"
    if temperature > temp_thresholds["warning"] or humidity > humidity_thresholds["warning"]:
        return "warning"
    return "normal"


async def _send_telegram_alert(sensor_id: str, location: str, temperature: float) -> None:
    url = f"{settings.telegram_api_url}/bot{settings.telegram_bot_token}/sendMessage"
    text = f"CRITICAL: {sensor_id} ({location}) - {temperature}C"
    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(
            url,
            json={"chat_id": settings.telegram_chat_id, "text": text},
        )
        response.raise_for_status()


async def _save_event(payload: dict, severity: str, notification_sent: bool, error_message: str | None) -> None:
    created_at = datetime.fromisoformat(payload["timestamp"].replace("Z", "+00:00"))
    if created_at.tzinfo is not None:
        created_at = created_at.astimezone(timezone.utc).replace(tzinfo=None)
    event = SensorEvent(
        sensor_id=payload["sensor_id"],
        location=payload["location"],
        temperature=payload["temperature"],
        humidity=payload["humidity"],
        severity=severity,
        notification_sent=notification_sent,
        error_message=error_message,
        created_at=created_at,
    )
    async with SessionLocal() as session:
        session.add(event)
        await session.commit()


@celery_app.task(bind=True, name="app.tasks.process.process_sensor_event", max_retries=3)
def process_sensor_event(self, payload: dict):
    rules = _load_rules()
    severity = _calculate_severity(payload["temperature"], payload["humidity"], rules)

    notification_sent = False
    error_message = None

    if severity == "critical":
        try:
            asyncio.run(
                _send_telegram_alert(
                    sensor_id=payload["sensor_id"],
                    location=payload["location"],
                    temperature=payload["temperature"],
                )
            )
            notification_sent = True
        except httpx.HTTPError as exc:
            error_message = str(exc)
            if self.request.retries < self.max_retries:
                countdown = 2 ** self.request.retries
                raise self.retry(exc=exc, countdown=countdown)

    asyncio.run(_save_event(payload, severity, notification_sent, error_message))
    return {
        "status": "processed",
        "severity": severity,
        "notification_sent": notification_sent,
    }
