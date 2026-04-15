import pytest

from app.tasks.process import _calculate_severity, process_sensor_event


@pytest.mark.asyncio
async def test_webhook_valid_data(client, valid_payload, monkeypatch):
    class DummyTask:
        id = "task-123"

    def fake_send_task(*args, **kwargs):
        return DummyTask()

    monkeypatch.setattr("app.api.webhooks.celery_app.send_task", fake_send_task)

    response = await client.post("/webhooks/sensor", json=valid_payload)

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "accepted"
    assert body["task_id"] == "task-123"


@pytest.mark.asyncio
async def test_webhook_invalid_data(client):
    response = await client.post(
        "/webhooks/sensor",
        json={"sensor_id": "sensor-01"},
    )

    assert response.status_code == 422


def test_process_event_success(monkeypatch, valid_payload):
    async def fake_send_telegram_alert(*args, **kwargs):
        return None

    saved = {}

    async def fake_save_event(payload, severity, notification_sent, error_message):
        saved["payload"] = payload
        saved["severity"] = severity
        saved["notification_sent"] = notification_sent
        saved["error_message"] = error_message

    monkeypatch.setattr("app.tasks.process._send_telegram_alert", fake_send_telegram_alert)
    monkeypatch.setattr("app.tasks.process._save_event", fake_save_event)

    payload = {
        **valid_payload,
        "temperature": 55.0,  # critical -> telegram path
        "humidity": 40.0,
    }

    result = process_sensor_event.run(payload)

    assert result["status"] == "processed"
    assert result["severity"] == "critical"
    assert result["notification_sent"] is True
    assert saved["severity"] == "critical"
    assert saved["notification_sent"] is True
    assert saved["error_message"] is None


def test_process_event_telegram_retry(monkeypatch, valid_payload):
    class TestHTTPError(Exception):
        pass

    async def fail_send_telegram_alert(*args, **kwargs):
        raise TestHTTPError("telegram failed")

    monkeypatch.setattr("app.tasks.process._send_telegram_alert", fail_send_telegram_alert)

    retry_calls = {}

    def fake_retry(*args, **kwargs):
        retry_calls["countdown"] = kwargs.get("countdown")
        raise RuntimeError("retry called")

    monkeypatch.setattr(process_sensor_event, "retry", fake_retry)
    monkeypatch.setattr("app.tasks.process.httpx.HTTPError", TestHTTPError)

    payload = {
        **valid_payload,
        "temperature": 55.0,
        "humidity": 40.0,
    }

    with pytest.raises(RuntimeError, match="retry called"):
        process_sensor_event.run(payload)

    assert retry_calls["countdown"] == 1


def test_severity_classification():
    rules = {
        "temperature": {"thresholds": {"warning": 35, "critical": 50}},
        "humidity": {"thresholds": {"warning": 80, "critical": 95}},
    }

    assert _calculate_severity(20.0, 40.0, rules) == "normal"
    assert _calculate_severity(36.0, 40.0, rules) == "warning"
    assert _calculate_severity(20.0, 81.0, rules) == "warning"
    assert _calculate_severity(51.0, 40.0, rules) == "critical"
    assert _calculate_severity(20.0, 96.0, rules) == "critical"
