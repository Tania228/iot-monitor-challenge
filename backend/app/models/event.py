import sqlalchemy 
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, CheckConstraint
from sqlalchemy.ext.declarative import declarative_base

Base = declarative_base()

class SensorEvent(Base):
    __tablename__ = "sensor_events"

    id = Column(Integer, primary_key=True)
    sensor_id = Column(String, nullable=False)
    location = Column(String, nullable=False)
    temperature = Column(Float, nullable=False)
    humidity = Column(Float, nullable=False)
    severity = Column(String, nullable=False)
    notification_sent = Column(Boolean, default=False)
    error_message = Column(String, nullable=True)
    created_at = Column(DateTime, nullable=False, default=sqlalchemy.func.now())

    __table_args__ = (
    CheckConstraint("severity IN ('normal', 'warning', 'critical')"),
)

