"""Metrics API endpoints."""
from fastapi import APIRouter
from backend.services.metrics_collector import metrics_collector

router = APIRouter()


@router.get("/live")
async def get_live_metrics():
    """Return latest collected metrics snapshot."""
    import asyncio
    return await metrics_collector._collect()


@router.get("/history")
async def get_metrics_history(limit: int = 100):
    """Return recent metrics from database (stub for Phase 3)."""
    return {"data": [], "message": "Historical metrics available after Phase 3"}
