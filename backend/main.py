"""
NetVision AI — FastAPI Backend Entry Point
"""
import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from loguru import logger

from backend.api.v1.endpoints import topology, metrics, scan, anomalies, threat, isp, twin
from backend.core.config import settings
from backend.core.db import init_db
from backend.core.websocket_manager import ws_manager
from backend.services.discovery_service import discovery_service
from backend.services.metrics_collector import metrics_collector
from backend.services.sniffer import PassiveSniffer


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown lifecycle."""
    logger.info("🚀 NetVision AI starting up...")

    # Initialize DB tables
    try:
        await init_db()
        logger.info("✅ Database initialized (SQLite)")
    except Exception as e:
        logger.error(f"❌ DB Init failed: {e}")

    # Start background services
    asyncio.create_task(discovery_service.run_continuous())
    asyncio.create_task(metrics_collector.run_continuous())

    # Start Passive Sniffer (Scapy)
    try:
        from backend.services import sniffer as sniffer_mod
        iface = discovery_service._get_iface() or "eth0"
        sniffer_mod.sniffer = PassiveSniffer(ws_manager, discovery_service)
        sniffer_mod.sniffer.start(interface=iface)
    except Exception as e:
        logger.warning(f"Passive Sniffer failed to start on {iface}: {e}")

    logger.info("✅ Background collectors started")
    yield

    logger.info("🛑 NetVision AI shutting down...")


app = FastAPI(
    title="NetVision AI",
    description="AI-Powered Network Intelligence & Topology Visualization Platform",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow frontend dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)

# Mount routers
app.include_router(topology.router, prefix="/api/v1/topology", tags=["Topology"])
app.include_router(metrics.router, prefix="/api/v1/metrics", tags=["Metrics"])
app.include_router(scan.router, prefix="/api/v1/scan", tags=["Scanner"])
app.include_router(anomalies.router, prefix="/api/v1/anomalies", tags=["Anomalies"])
app.include_router(threat.router, prefix="/api/v1/threat", tags=["Threat Intel"])
app.include_router(isp.router, prefix="/api/v1/isp", tags=["ISP"])
app.include_router(twin.router, prefix="/api/v1/twin", tags=["Digital Twin"])

# WebSocket endpoint
from fastapi import WebSocket, WebSocketDisconnect

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        while True:
            data = await websocket.receive_text()
            await ws_manager.handle_message(websocket, data)
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "NetVision AI", "version": "1.0.0"}
