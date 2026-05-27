// NetVision AI — Live Metrics Dashboard
import { useStore } from '../store/useStore';
import {
    AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
    LineChart, Line, CartesianGrid,
} from 'recharts';
import { Cpu, MemoryStick, ArrowUp, ArrowDown, Radio } from 'lucide-react';
import { motion } from 'framer-motion';

function StatCard({
    label, value, unit, color, icon: Icon, delta,
}: {
    label: string; value: string | number; unit?: string;
    color?: string; icon?: React.FC<{ size?: number }>;
    delta?: { value: number; dir: 'up' | 'down' | 'flat' };
}) {
    return (
        <motion.div
            className="stat-card"
            style={{ '--accent-color': color } as React.CSSProperties}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <span className="stat-label">{label}</span>
                {Icon && <Icon size={16} />}
            </div>
            <div className="stat-value">
                {value}<span className="stat-unit">{unit}</span>
            </div>
            {delta && (
                <div className={`stat-delta delta-${delta.dir}`}>
                    {delta.dir === 'up' ? <ArrowUp size={12} /> : delta.dir === 'down' ? <ArrowDown size={12} /> : null}
                    {delta.value.toFixed(1)} {unit}
                </div>
            )}
        </motion.div>
    );
}

const TOOLTIP_STYLE = {
    backgroundColor: '#0d1f3c',
    border: '1px solid rgba(0,212,255,0.2)',
    borderRadius: 8,
    fontSize: 12,
    color: '#e2e8f0',
};

export function MetricsView() {
    const latest = useStore((s) => s.latestMetrics);
    const history = useStore((s) => s.metricsHistory);

    const chartData = history.map((m, i) => ({
        t: i,
        sent: +m.total_sent_mbps.toFixed(3),
        recv: +m.total_recv_mbps.toFixed(3),
        lat: m.latency_ms ?? 0,
        jitter: m.jitter_ms ?? 0,
    }));

    if (!latest) {
        return (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12, color: 'var(--text-muted)' }}>
                <Radio size={32} style={{ opacity: 0.3 }} />
                <div>Waiting for metrics data…</div>
                <div style={{ fontSize: 12 }}>Backend collects every 3 seconds</div>
            </div>
        );
    }

    const latColor = !latest.latency_ms ? '#94a3b8'
        : latest.latency_ms > 200 ? 'var(--accent-danger)'
            : latest.latency_ms > 100 ? 'var(--accent-warning)'
                : 'var(--accent-success)';

    return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {/* Stat cards */}
            <div className="stats-grid">
                <StatCard
                    label="Download"
                    value={latest.total_recv_mbps.toFixed(2)}
                    unit="Mbps"
                    color="var(--accent-primary)"
                    icon={ArrowDown}
                />
                <StatCard
                    label="Upload"
                    value={latest.total_sent_mbps.toFixed(2)}
                    unit="Mbps"
                    color="var(--accent-secondary)"
                    icon={ArrowUp}
                />
                <StatCard
                    label="Latency"
                    value={latest.latency_ms?.toFixed(0) ?? '—'}
                    unit="ms"
                    color={latColor}
                />
                <StatCard
                    label="Jitter"
                    value={latest.jitter_ms?.toFixed(1) ?? '—'}
                    unit="ms"
                    color="var(--accent-warning)"
                />
                <StatCard
                    label="CPU"
                    value={latest.cpu_pct.toFixed(0)}
                    unit="%"
                    color="var(--accent-info)"
                    icon={Cpu}
                />
                <StatCard
                    label="Memory"
                    value={latest.mem_pct.toFixed(0)}
                    unit="%"
                    color="#ec4899"
                    icon={MemoryStick}
                />
                <StatCard
                    label="Interfaces"
                    value={latest.interfaces.length}
                    color="var(--accent-success)"
                />
                <StatCard
                    label="Data Points"
                    value={history.length}
                    color="var(--text-muted)"
                />
            </div>

            {/* Charts */}
            <div className="charts-grid" style={{ flex: 1, overflowY: 'auto' }}>
                {/* Bandwidth chart */}
                <div className="chart-card">
                    <div className="card-header">
                        <span className="card-title">Bandwidth (Mbps)</span>
                    </div>
                    <ResponsiveContainer width="100%" height={200}>
                        <AreaChart data={chartData}>
                            <defs>
                                <linearGradient id="gradRecv" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#00d4ff" stopOpacity={0.4} />
                                    <stop offset="95%" stopColor="#00d4ff" stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id="gradSent" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.4} />
                                    <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <XAxis dataKey="t" hide />
                            <YAxis width={40} tick={{ fill: '#475569', fontSize: 10 }} />
                            <Tooltip contentStyle={TOOLTIP_STYLE} />
                            <Area type="monotone" dataKey="recv" stroke="#00d4ff" fill="url(#gradRecv)" name="↓ Recv" strokeWidth={2} dot={false} />
                            <Area type="monotone" dataKey="sent" stroke="#7c3aed" fill="url(#gradSent)" name="↑ Sent" strokeWidth={2} dot={false} />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>

                {/* Latency chart */}
                <div className="chart-card">
                    <div className="card-header">
                        <span className="card-title">Latency &amp; Jitter (ms)</span>
                    </div>
                    <ResponsiveContainer width="100%" height={200}>
                        <LineChart data={chartData}>
                            <CartesianGrid stroke="rgba(255,255,255,0.04)" />
                            <XAxis dataKey="t" hide />
                            <YAxis width={40} tick={{ fill: '#475569', fontSize: 10 }} />
                            <Tooltip contentStyle={TOOLTIP_STYLE} />
                            <Line type="monotone" dataKey="lat" stroke="#10b981" name="Latency" strokeWidth={2} dot={false} />
                            <Line type="monotone" dataKey="jitter" stroke="#f59e0b" name="Jitter" strokeWidth={1.5} dot={false} strokeDasharray="4 2" />
                        </LineChart>
                    </ResponsiveContainer>
                </div>

                {/* Per-interface table */}
                <div className="chart-card" style={{ gridColumn: '1/-1' }}>
                    <div className="card-header">
                        <span className="card-title">Interface Breakdown</span>
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                        <thead>
                            <tr style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border)' }}>
                                {['Interface', '↓ Recv Mbps', '↑ Sent Mbps', 'Pkt/s In', 'Pkt/s Out'].map((h) => (
                                    <th key={h} style={{ textAlign: 'left', padding: '6px 12px', fontWeight: 600, fontSize: 11, letterSpacing: '0.5px', textTransform: 'uppercase' }}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {latest.interfaces.map((iface) => (
                                <tr key={iface.name} style={{ borderBottom: '1px solid var(--border)' }}>
                                    <td style={{ padding: '8px 12px', fontFamily: 'JetBrains Mono, monospace', color: 'var(--accent-primary)' }}>{iface.name}</td>
                                    <td style={{ padding: '8px 12px', fontFamily: 'JetBrains Mono, monospace' }}>{iface.recv_mbps.toFixed(3)}</td>
                                    <td style={{ padding: '8px 12px', fontFamily: 'JetBrains Mono, monospace' }}>{iface.sent_mbps.toFixed(3)}</td>
                                    <td style={{ padding: '8px 12px', fontFamily: 'JetBrains Mono, monospace' }}>{iface.packets_recv_pps.toFixed(0)}</td>
                                    <td style={{ padding: '8px 12px', fontFamily: 'JetBrains Mono, monospace' }}>{iface.packets_sent_pps.toFixed(0)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
