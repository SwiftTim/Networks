"""
NetVision AI — Anomaly Detection Engine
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
    logger.warning("scikit-learn not found. Falling back to Statistical Deviation Engine.")

class AnomalyDetector:
    """Detects abnormal traffic and latency behavior."""
    
    def __init__(self, window_size: int = 50):
        self.window_size = window_size
        self.history = []
        self.model = None
        if HAS_SKLEARN:
            self.model = IsolationForest(contamination=0.05, random_state=42)

    def analyze(self, metrics: Dict) -> Optional[Dict]:
        """Analyze a sample for anomalies."""
        val = metrics.get('total_recv_mbps', 0) + metrics.get('latency_ms', 0)
        self.history.append(val)
        
        if len(self.history) < 10: return None
        if len(self.history) > self.window_size: self.history.pop(0)

        # 1. ML-Based Isolation Forest (if available)
        if HAS_SKLEARN and len(self.history) >= 20:
            try:
                X = np.array(self.history).reshape(-1, 1)
                self.model.fit(X)
                score = self.model.predict([[val]])[0]
                if score == -1: # Anomaly detected
                    return self._create_alert(metrics, "Isolation Forest", "Behavioral Outlier")
            except Exception as e:
                logger.error(f"ML Anomaly detection failed: {e}")

        # 2. Statistical Fallback (Rolling Z-Score)
        arr = np.array(self.history)
        mu = np.mean(arr)
        sigma = np.std(arr)
        
        if sigma > 0:
            z_score = abs(val - mu) / sigma
            if z_score > 3.0: # 3 Sigma threshold
                return self._create_alert(metrics, "Z-Score", "Statistical Spikes")
        
        return None

    def _create_alert(self, metrics: Dict, method: str, type_label: str) -> Dict:
        return {
            "timestamp": datetime.utcnow().isoformat(),
            "type": type_label,
            "method": method,
            "description": f"Detected abnormal state via {method}. Latency/Traffic deviation detected.",
            "severity": "high" if metrics.get('latency_ms', 0) > 150 else "medium"
        }
