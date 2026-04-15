from datetime import datetime, timezone
import random

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

app = FastAPI(title="Mock Telegram Bot API")


class SendMessagePayload(BaseModel):
    chat_id: str = Field(..., min_length=1, max_length=128)
    text: str = Field(..., min_length=1, max_length=4096)


messages: list[dict] = []


@app.post("/bot{token}/sendMessage")
async def send_message(token: str, payload: SendMessagePayload):
    # Simulate occasional upstream errors to test retry logic.
    if random.random() < 0.1:
        raise HTTPException(status_code=500, detail="Temporary Telegram error")

    message = {
        "token": token,
        "chat_id": payload.chat_id,
        "text": payload.text,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    messages.append(message)
    return {"ok": True, "result": message}


@app.get("/bot{token}/messages")
async def get_messages(token: str):
    token_messages = [item for item in messages if item["token"] == token]
    return {"ok": True, "result": token_messages}


@app.get("/health")
async def health():
    return {"status": "ok"}
