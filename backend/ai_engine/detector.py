"""
NetVision AI — Anomaly Detection Engine (HARDENED v2)
Hybrid approach: Statistical Z-Score + ML-based Isolation Forest.
"""
from __future__ import annotations
import numpy as np
from datetime import datetime
from typing import List, Dict, Optional
from loguru import logger

try:
    from sklearn.ensemble import IsolationForest
    HAS_SKLEARN = True
except ImportError:
    HAS_SKLEARN = False

class AnomalyDetector:
    def __init__(self, window_size: int = 50):
        self.window_size = window_size
        self.history = []
        self.model = None
        self.is_trained = False
        if HAS_SKLEARN:
            self.model = IsolationForest(contamination=0.01, random_state=42)

    def train_baseline(self, samples: List[float]):
        """Train the Isolation Forest on a baseline set of data."""
        if not HAS_SKLEARN or len(samples) < 20: return
        try:
            X = np.array(samples).reshape(-1, 1)
            self.model.fit(X)
            self.is_trained = True
            logger.info(f"Anomaly model retrained on {len(samples)} samples.")
        except Exception as e:
            logger.error(f"Model training failed: {e}")

    def analyze(self, metrics: Dict) -> Optional[Dict]:
        val = metrics.get('total_recv_mbps', 0) + metrics.get('latency_ms', 0)
        self.history.append(val)
        if len(self.history) > 1000: self.history.pop(0)

        # 1. ML Detection (ONLY if trained)
        if self.is_trained:
            try:
                score = self.model.decision_function([[val]])[0] # Negative is more anomalous
                pred = self.model.predict([[val]])[0]
                if pred == -1:
                    return self._create_alert(metrics, "Isolation Forest", "Behavioral Outlier", score)
            except: pass

        # 2. Statistical Z-Score (Always runs as fallback/primary)
        if len(self.history) > 10:
            arr = np.array(self.history[-self.window_size:])
            mu = np.mean(arr)
            sigma = np.std(arr)
            if sigma > 0:
                z = abs(val - mu) / sigma
                if z > 4.0: # threshold
                    return self._create_alert(metrics, "Z-Score", "Statistical Spikes", z)
        
        return None

    def _create_alert(self, metrics: Dict, method: str, type_label: str, score: float) -> Dict:
        return {
            "timestamp": datetime.utcnow().isoformat(),
            "type": type_label,
            "category": "traffic_anomaly", # MATCH DB FIELD
            "method": method,
            "score": float(score),        # MATCH DB FIELD
            "description": f"Detected abnormal state via {method}. Latency/Traffic deviation detected.",
            "severity": "high" if metrics.get('latency_ms', 0) > 150 else "medium"
        }
