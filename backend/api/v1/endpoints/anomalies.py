from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List

from backend.core.db import get_db
from backend.models.db_models import Anomaly, TrafficMetric
from loguru import logger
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
async def get_ai_diagnosis(db: AsyncSession = Depends(get_db)):
    """Phase 8: Autonomous AI Assistant diagnostic summary."""
    # 1. Get Live State
    topo = discovery_service.get_topology()
    metrics = metrics_collector.get_last_metrics() or {}
    
    # 2. Get Recent Anomalies
    result = await db.execute(
        select(Anomaly).order_by(Anomaly.timestamp.desc()).limit(10)
    )
    raw_anomalies = result.scalars().all()
    
    # 3. Analyze
    report = reasoning_engine.diagnose(metrics, raw_anomalies, topo)
    return report

@router.post("/train")
async def train_anomaly_model(db: AsyncSession = Depends(get_db)):
    """Phase 4/5: Train the Isolation Forest model on historical data."""
    # Fetch last 1000 samples
    result = await db.execute(
        select(TrafficMetric).order_by(TrafficMetric.timestamp.desc()).limit(1000)
    )
    samples = result.scalars().all()
    
    if len(samples) < 50:
        return {"status": "error", "message": "Insufficient data for training (need >50 samples)"}

    # Extract training values
    train_data = [(s.total_recv_mbps + s.latency_ms) for s in samples]
    metrics_collector.detector.train_baseline(train_data)
    
    logger.info(f"Retraining Isolation Forest on {len(samples)} samples...")
    return {"status": "success", "message": f"Model retrained on {len(samples)} samples.", "model": "IsolationForest"}
