from datetime import datetime
from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.tasks import celery_app

router = APIRouter()


class SensorWebhookPayload(BaseModel):
    sensor_id: str = Field(..., min_length=1, max_length=100)
    location: str = Field(..., min_length=1, max_length=255)
    temperature: float
    humidity: float
    timestamp: datetime


@router.post("/sensor")
async def receive_sensor_webhook(payload: SensorWebhookPayload):
    task_payload = payload.model_dump(mode="json")
    task = celery_app.send_task(
        "app.tasks.process.process_sensor_event",
        args=[task_payload],
    )
    return {"status": "accepted", "task_id": task.id}
