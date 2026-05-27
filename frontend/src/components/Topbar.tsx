// NetVision AI — Topbar
import { Activity, Wifi, WifiOff } from 'lucide-react';
import { useStore } from '../store/useStore';

export function Topbar() {
    const wsConnected = useStore((s) => s.wsConnected);
    const latestMetrics = useStore((s) => s.latestMetrics);
    const ispInfo = useStore((s) => s.ispInfo);

    return (
        <header className="topbar">
            <div className="topbar-logo">
                <Activity size={20} />
                NetVision <span style={{ color: 'var(--accent-secondary)', marginLeft: 2 }}>AI</span>
            </div>

            {ispInfo && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace' }}>
                    {ispInfo.isp} · {ispInfo.query} · AS{ispInfo.as?.split(' ')[0]?.replace('AS', '')}
                </div>
            )}

            <div className="topbar-spacer" />

            {latestMetrics && (
                <div style={{ display: 'flex', gap: 16, alignItems: 'center', fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }}>
                    <span style={{ color: 'var(--accent-primary)' }}>
                        ↑ {latestMetrics.total_sent_mbps.toFixed(2)} Mbps
                    </span>
                    <span style={{ color: 'var(--accent-success)' }}>
                        ↓ {latestMetrics.total_recv_mbps.toFixed(2)} Mbps
                    </span>
                    {latestMetrics.latency_ms && (
                        <span style={{ color: latestMetrics.latency_ms > 100 ? 'var(--accent-warning)' : 'var(--text-secondary)' }}>
                            {latestMetrics.latency_ms.toFixed(0)} ms
                        </span>
                    )}
                </div>
            )}

            <div className={`topbar-badge ${wsConnected ? 'badge-connected' : 'badge-disconnected'}`}>
                <span className="pulse-dot" />
                {wsConnected ? <><Wifi size={12} /> Live</> : <><WifiOff size={12} /> Offline</>}
            </div>
        </header>
    );
}
