from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime, timedelta

from backend.core.db import get_db
from backend.models.db_models import TrafficMetric
from backend.services.metrics_collector import metrics_collector

router = APIRouter()

@router.get("/live")
async def get_live_metrics():
    """Return the most recent live sample."""
    return metrics_collector.get_last_metrics()

@router.get("/history")
async def get_history(hours: int = 1, db: AsyncSession = Depends(get_db)):
    """Return historical metrics for charting."""
    since = datetime.utcnow() - timedelta(hours=hours)
    result = await db.execute(
        select(TrafficMetric)
        .where(TrafficMetric.timestamp >= since)
        .order_by(TrafficMetric.timestamp.asc())
    )
    return result.scalars().all()
