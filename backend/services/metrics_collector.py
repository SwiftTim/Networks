"""
NetVision AI — Live Metrics Collector
Collects bandwidth, latency, and interface stats.
Persists data to SQLite and runs Anomaly Detection.
"""
from __future__ import annotations
import asyncio
import time
import subprocess
from typing import Dict, List, Optional
from datetime import datetime

import psutil
from loguru import logger
from sqlalchemy import insert

from backend.core.config import settings
from backend.core.websocket_manager import ws_manager
from backend.core.db import AsyncSessionLocal
from backend.models.db_models import TrafficMetric, Anomaly
from backend.ai_engine.detector import AnomalyDetector


class MetricsCollector:
    """Continuously samples interface metrics, detects anomalies, and persists data."""

    def __init__(self):
        self._prev_counters: Dict = {}
        self._prev_time: float = time.monotonic()
        self._rolling_latency: List[float] = []
        self._save_counter = 0
        self.detector = AnomalyDetector(window_size=200, threshold=3.5)

    async def run_continuous(self):
        # Allow time for DB initialization
        await asyncio.sleep(2)
        while True:
            try:
                metrics = await self._collect()
                
                # 1. Run AI Anomaly Detection
                report = self.detector.ingest(metrics)
                if report:
                    await self._handle_anomaly(report)

                # 2. Broadcast live tick
                await ws_manager.broadcast("metrics:live", metrics)
                
                # 3. Persist periodically (every 10 ticks ~ 30s)
                self._save_counter += 1
                if self._save_counter >= 10:
                    await self._persist(metrics)
                    self._save_counter = 0

            except Exception as e:
                logger.error(f"Metrics loop error: {e}")
            
            await asyncio.sleep(settings.METRICS_INTERVAL)

    async def _collect(self) -> Dict:
        loop = asyncio.get_event_loop()
        counters = psutil.net_io_counters(pernic=True)
        now = time.monotonic()
        elapsed = now - self._prev_time
        self._prev_time = now

        interfaces = []
        total_sent_bps = 0.0
        total_recv_bps = 0.0
        stats = psutil.net_if_stats()

        for iface, cnt in counters.items():
            if iface not in stats or not stats[iface].isup or iface == "lo":
                continue
            prev = self._prev_counters.get(iface)
            if prev:
                sent_bps = (cnt.bytes_sent - prev.bytes_sent) / elapsed
                recv_bps = (cnt.bytes_recv - prev.bytes_recv) / elapsed
                total_sent_bps += sent_bps
                total_recv_bps += recv_bps
                interfaces.append({
                    "name": iface,
                    "sent_mbps": round(sent_bps / 1e6, 3),
                    "recv_mbps": round(recv_bps / 1e6, 3),
                    "packets_sent_pps": round((cnt.packets_sent - prev.packets_sent) / elapsed, 1),
                    "packets_recv_pps": round((cnt.packets_recv - prev.packets_recv) / elapsed, 1),
                })
            self._prev_counters[iface] = cnt

        latency = await loop.run_in_executor(None, self._ping_latency, "8.8.8.8")
        if latency is not None:
            self._rolling_latency.append(latency)
            if len(self._rolling_latency) > 20: self._rolling_latency.pop(0)

        return {
            "timestamp": datetime.utcnow().isoformat(),
            "total_sent_mbps": round(total_sent_bps / 1e6, 3),
            "total_recv_mbps": round(total_recv_bps / 1e6, 3),
            "latency_ms": latency,
            "jitter_ms": self._calc_jitter(),
            "interfaces": interfaces,
            "cpu_pct": psutil.cpu_percent(),
            "mem_pct": psutil.virtual_memory().percent,
        }

    async def _persist(self, metrics: Dict):
        """Save a snapshot of metrics to the database."""
        try:
            async with AsyncSessionLocal() as session:
                new_metric = TrafficMetric(
                    interface="TOTAL",
                    bytes_sent=metrics["total_sent_mbps"] * 1e6 / 8,
                    bytes_recv=metrics["total_recv_mbps"] * 1e6 / 8,
                    packets_sent=0,
                    packets_recv=0,
                    latency_ms=metrics["latency_ms"],
                    jitter_ms=metrics["jitter_ms"],
                )
                session.add(new_metric)
                await session.commit()
                logger.debug("Persisted metrics snapshot")
        except Exception as e:
            logger.warning(f"Persistence error: {e}")

    async def _handle_anomaly(self, report: Dict):
        """Broadcast and save anomaly event."""
        await ws_manager.broadcast("anomaly:detected", report)
        try:
            async with AsyncSessionLocal() as session:
                new_anomaly = Anomaly(
                    severity=report["severity"],
                    description=report["description"],
                    affected_node="Local Gateway",
                    score=report["score"],
                    category=report["category"]
                )
                session.add(new_anomaly)
                await session.commit()
        except Exception as e:
            logger.warning(f"Anomaly DB save error: {e}")

    def _ping_latency(self, host: str) -> Optional[float]:
        try:
            result = subprocess.run(["ping", "-c", "1", "-W", "1", host], capture_output=True, text=True, timeout=2)
            for line in result.stdout.split("\n"):
                if "time=" in line: return float(line.split("time=")[1].split(" ")[0])
        except Exception: pass
        return None

    def _calc_jitter(self) -> Optional[float]:
        if len(self._rolling_latency) < 2: return None
        diffs = [abs(self._rolling_latency[i] - self._rolling_latency[i-1]) for i in range(1, len(self._rolling_latency))]
        return round(sum(diffs) / len(diffs), 2)


metrics_collector = MetricsCollector()
