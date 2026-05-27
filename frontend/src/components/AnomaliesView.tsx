// NetVision AI — Anomaly Panel
import { useStore, Anomaly } from '../store/useStore';
import { AlertTriangle, Trash2, Brain } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../services/api';
import { useState } from 'react';

function AnomalyItem({ a }: { a: Anomaly }) {
    return (
        <motion.div
            className={`anomaly-item ${a.severity}`}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            layout
        >
            <AlertTriangle
                size={18}
                color={
                    a.severity === 'critical' ? '#f87171'
                        : a.severity === 'high' ? '#fcd34d'
                            : a.severity === 'medium' ? '#60a5fa'
                                : '#94a3b8'
                }
                style={{ flexShrink: 0, marginTop: 2 }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span className={`severity-badge ${a.severity}`}>{a.severity}</span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace' }}>
                        {new Date(a.timestamp).toLocaleTimeString()}
                    </span>
                    <span style={{ fontSize: 11, padding: '1px 6px', borderRadius: 4, background: 'rgba(255,255,255,0.05)', color: 'var(--text-muted)' }}>
                        {a.category}
                    </span>
                </div>
                <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', marginBottom: 6 }}>
                    {a.description}
                </div>
                {a.metrics_snapshot && (
                    <div style={{ display: 'flex', gap: 12, fontSize: 11, fontFamily: 'JetBrains Mono, monospace', color: 'var(--text-muted)' }}>
                        {Object.entries(a.metrics_snapshot).map(([k, v]) => (
                            <span key={k}>{k}: <strong style={{ color: 'var(--text-secondary)' }}>{typeof v === 'number' ? v.toFixed(2) : String(v)}</strong></span>
                        ))}
                    </div>
                )}
                <div style={{ marginTop: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                    Anomaly score: <span style={{ fontFamily: 'JetBrains Mono, monospace', color: 'var(--accent-danger)' }}>{a.score.toFixed(4)}</span>
                </div>
            </div>
        </motion.div>
    );
}

export function AnomaliesView() {
    const anomalies = useStore((s) => s.anomalies);
    const clearAnomalies = useStore((s) => s.clearAnomalies);
    const [training, setTraining] = useState(false);

    const handleTrain = async () => {
        setTraining(true);
        try {
            await api.trainAnomalyModel();
        } catch (e) { console.error(e); }
        finally { setTraining(false); }
    };

    const critical = anomalies.filter((a) => a.severity === 'critical').length;
    const high = anomalies.filter((a) => a.severity === 'high').length;

    return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: 20, gap: 16 }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div>
                    <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
                        AI Anomaly Detection
                    </h2>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                        Isolation Forest · Rolling window · Auto-trains after 50 samples
                    </p>
                </div>
                <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                    {critical > 0 && (
                        <span style={{ padding: '4px 12px', borderRadius: 99, background: 'rgba(239,68,68,0.15)', color: '#f87171', fontSize: 12, fontWeight: 600 }}>
                            {critical} Critical
                        </span>
                    )}
                    {high > 0 && (
                        <span style={{ padding: '4px 12px', borderRadius: 99, background: 'rgba(245,158,11,0.15)', color: '#fcd34d', fontSize: 12, fontWeight: 600 }}>
                            {high} High
                        </span>
                    )}
                    <button className="btn btn-ghost" onClick={handleTrain} disabled={training}>
                        <Brain size={14} />
                        {training ? 'Training…' : 'Re-train Model'}
                    </button>
                    <button className="btn btn-danger" onClick={clearAnomalies}>
                        <Trash2 size={14} /> Clear
                    </button>
                </div>
            </div>

            {/* Anomaly list */}
            <div className="anomaly-list" style={{ flex: 1, overflowY: 'auto' }}>
                {anomalies.length === 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, gap: 12, color: 'var(--text-muted)', minHeight: 300 }}>
                        <AlertTriangle size={36} style={{ opacity: 0.2 }} />
                        <div style={{ fontWeight: 500 }}>No anomalies detected</div>
                        <div style={{ fontSize: 12 }}>System is learning your network baseline…</div>
                    </div>
                ) : (
                    <AnimatePresence mode="popLayout">
                        {anomalies.map((a, idx) => (
                            <AnomalyItem key={`${a.timestamp}-${idx}`} a={a} />
                        ))}
                    </AnimatePresence>
                )}
            </div>
        </div>
    );
}
