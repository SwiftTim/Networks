from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List

from backend.core.db import get_db
from backend.models.db_models import Anomaly
from backend.services.intelligence import reasoning_engine
from backend.services.metrics_collector import metrics_collector
from backend.services.discovery_service import discovery_service

router = APIRouter()

@router.get("/")
async def get_anomalies(limit: int = 10, db: AsyncSession = Depends(get_db)):
    """Get recent anomalies from database."""
    result = await db.execute(
        select(Anomaly).order_by(Anomaly.timestamp.desc()).limit(limit)
    )
    return result.scalars().all()

@router.get("/diagnose")
async def get_ai_diagnosis():
    """Phase 8: Autonomous AI Assistant diagnostic summary."""
    # Gather state
    topo = discovery_service.get_topology()
    # We'd get recent anomalies here too, simplified for MVP
    report = reasoning_engine.diagnose({}, [], topo)
    return report
