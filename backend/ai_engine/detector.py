"""
NetVision AI — Statistical Anomaly Detection Engine
Zero-dependency implementation using Z-Score and Rolling Statistics.
Works without sklearn.
"""
from __future__ import annotations
import math
from collections import deque
from datetime import datetime
from typing import List, Dict, Optional
from loguru import logger


class AnomalyDetector:
    """
    Real-time anomaly detector using Rolling Z-Score.
    Identifies outliers in traffic volume and latency based on statistical deviation.
    """
    MIN_SAMPLES = 20

    def __init__(self, window_size: int = 100, threshold: float = 3.0):
        self.window_size = window_size
        self.threshold = threshold  # Z-Score threshold (default 3.0 = 99.7% confidence)
        self._buffer: deque = deque(maxlen=window_size)
        self._recent_anomalies: List[Dict] = []

    def ingest(self, metrics: Dict) -> Optional[Dict]:
        """
        Feed a new metrics snapshot into the detector.
        Returns an anomaly report if detected, else None.
        """
        # Feature extraction
        try:
            sent = metrics.get("total_sent_mbps", 0) or 0
            recv = metrics.get("total_recv_mbps", 0) or 0
            lat = metrics.get("latency_ms") or 0
            # Combined volume feature
            volume = sent + recv
            features = {"volume": volume, "latency": lat}
        except Exception:
            return None

        # Check for anomalies if we have enough baseline
        report = None
        if len(self._buffer) >= self.MIN_SAMPLES:
            report = self._check_anomalies(features, metrics)

        # Update baseline
        self._buffer.append(features)
        
        if report:
            self._recent_anomalies.append(report)
            if len(self._recent_anomalies) > 100:
                self._recent_anomalies.pop(0)
            logger.warning(f"⚠️  Anomaly detected: {report['description']} (score={report['score']})")
        
        return report

    def _check_anomalies(self, current: Dict, metrics: Dict) -> Optional[Dict]:
        """Calculate Z-Scores for volume and latency."""
        volumes = [f["volume"] for f in self._buffer]
        latencies = [f["latency"] for f in self._buffer if f["latency"]]

        # 1. Volume Anomaly
        vol_mean = sum(volumes) / len(volumes)
        vol_std = math.sqrt(sum((x - vol_mean) ** 2 for x in volumes) / len(volumes))
        vol_z = (current["volume"] - vol_mean) / vol_std if vol_std > 0.01 else 0

        # 2. Latency Anomaly
        lat_z = 0
        if current["latency"] and latencies:
            lat_mean = sum(latencies) / len(latencies)
            lat_std = math.sqrt(sum((x - lat_mean) ** 2 for x in latencies) / len(latencies))
            lat_z = (current["latency"] - lat_mean) / lat_std if lat_std > 1.0 else 0

        # Determine severity
        max_z = max(abs(vol_z), abs(lat_z))
        if max_z < self.threshold:
            return None

        # Build report
        category = "traffic" if abs(vol_z) > abs(lat_z) else "routing"
        severity = "critical" if max_z > 6.0 else "high" if max_z > 4.5 else "medium"
        
        desc = ""
        if category == "traffic":
            desc = "Sudden traffic spike detected" if vol_z > 0 else "Unexpected traffic drop"
        else:
            desc = f"Path latency anomaly: {current['latency']:.1f}ms (vs ~{lat_mean:.1f}ms)"

        return {
            "timestamp": datetime.utcnow().isoformat(),
            "severity": severity,
            "category": category,
            "description": desc,
            "score": round(max_z, 2),
            "metrics_snapshot": {
                "sent_mbps": round(metrics.get("total_sent_mbps", 0), 3),
                "recv_mbps": round(metrics.get("total_recv_mbps", 0), 3),
                "latency_ms": current["latency"],
            },
        }

    def get_recent(self, limit: int = 20) -> List[Dict]:
        return list(reversed(self._recent_anomalies[-limit:]))

    def get_status(self) -> Dict:
        return {
            "active": True,
            "buffer_size": len(self._buffer),
            "threshold": self.threshold,
            "recent_count": len(self._recent_anomalies),
        }
