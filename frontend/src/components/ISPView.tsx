// NetVision AI — ISP Path View
import { useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import { api } from '../services/api';
import { Globe, ArrowRight, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';

interface Hop {
    hop: number;
    ip: string;
    hostname?: string;
    rtt_ms?: number;
    asn?: string;
    org?: string;
    country?: string;
    lat?: number;
    lon?: number;
}

interface TraceResult {
    host: string;
    hops: Hop[];
}

function HopCard({ hop, index }: { hop: Hop; index: number }) {
    const isPrivate = hop.ip?.startsWith('192.') || hop.ip?.startsWith('10.') || hop.ip?.startsWith('172.');
    const latColor = !hop.rtt_ms ? '#94a3b8'
        : hop.rtt_ms > 200 ? 'var(--accent-danger)'
            : hop.rtt_ms > 80 ? 'var(--accent-warning)'
                : 'var(--accent-success)';

    return (
        <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.04 }}
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                padding: '12px 16px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: 10,
            }}
        >
            {/* Hop number */}
            <div style={{
                width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
                background: isPrivate ? 'rgba(124,58,237,0.2)' : 'rgba(0,212,255,0.15)',
                border: `2px solid ${isPrivate ? '#7c3aed' : '#00d4ff'}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 13, fontWeight: 700, color: isPrivate ? '#a78bfa' : '#00d4ff',
            }}>
                {hop.hop}
            </div>

            {/* IP & org */}
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                    {hop.ip === '*' ? <span style={{ color: 'var(--text-muted)' }}>* * * (filtered / no response)</span> : hop.ip}
                </div>
                {hop.org && (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        {hop.org} {hop.country ? `· ${hop.country}` : ''}
                    </div>
                )}
                {hop.asn && (
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace' }}>
                        {hop.asn}
                    </div>
                )}
            </div>

            {/* RTT */}
            <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 16, fontWeight: 700, color: latColor, flexShrink: 0, textAlign: 'right' }}>
                {hop.rtt_ms != null ? `${hop.rtt_ms.toFixed(1)} ms` : '— ms'}
            </div>
        </motion.div>
    );
}

export function ISPView() {
    const ispInfo = useStore((s) => s.ispInfo);
    const setIspInfo = useStore((s) => s.setIspInfo);
    const [traceResult, setTraceResult] = useState<TraceResult | null>(null);
    const [loading, setLoading] = useState(false);
    const [host, setHost] = useState('8.8.8.8');

    useEffect(() => {
        api.getISP().then((data) => setIspInfo(data as Parameters<typeof setIspInfo>[0])).catch(console.error);
    }, []);

    const runTrace = async () => {
        setLoading(true);
        try {
            const data = await api.getTraceroute(host) as TraceResult;
            setTraceResult(data);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    };

    const avgLatency = traceResult?.hops
        .filter((h) => h.rtt_ms != null)
        .reduce((acc, h, _, arr) => acc + (h.rtt_ms! / arr.length), 0);

    return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: 20, gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
                <div style={{ flex: 1 }}>
                    <h2 style={{ fontSize: 16, fontWeight: 700 }}>ISP Path & Traceroute</h2>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                        Hop-by-hop latency · ASN mapping · Bottleneck detection
                    </p>
                </div>

                {ispInfo && (
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                        {[
                            { label: 'Public IP', value: ispInfo.query },
                            { label: 'ISP', value: ispInfo.isp },
                            { label: 'ASN', value: ispInfo.as },
                            { label: 'Location', value: `${ispInfo.city}, ${ispInfo.country}` },
                        ].map(({ label, value }) => (
                            <div key={label} style={{ padding: '8px 14px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}>
                                <div style={{ color: 'var(--text-muted)', fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 2 }}>{label}</div>
                                <div style={{ fontFamily: 'JetBrains Mono, monospace', color: 'var(--accent-primary)' }}>{value || '—'}</div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Trace controls */}
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <Globe size={16} style={{ color: 'var(--text-muted)' }} />
                <input
                    value={host}
                    onChange={(e) => setHost(e.target.value)}
                    placeholder="Target host (e.g. 8.8.8.8)"
                    style={{ flex: 1, maxWidth: 280, padding: '8px 14px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--text-primary)', fontFamily: 'JetBrains Mono, monospace', fontSize: 13, outline: 'none' }}
                />
                <button className="btn btn-primary" onClick={runTrace} disabled={loading}>
                    <RefreshCw size={14} className={loading ? 'spin' : ''} />
                    {loading ? 'Tracing…' : 'Run Traceroute'}
                </button>

                {traceResult && avgLatency != null && (
                    <div style={{ marginLeft: 'auto', fontSize: 13, color: 'var(--text-muted)' }}>
                        {traceResult.hops.filter((h) => h.ip !== '*').length} hops ·
                        avg <span style={{ fontFamily: 'JetBrains Mono, monospace', color: 'var(--accent-primary)' }}>{avgLatency.toFixed(1)} ms</span>
                    </div>
                )}
            </div>

            {/* Hop list */}
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {traceResult ? (
                    traceResult.hops.map((hop, i) => (
                        <div key={hop.hop} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <HopCard hop={hop} index={i} />
                            {i < traceResult.hops.length - 1 && (
                                <ArrowRight size={12} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                            )}
                        </div>
                    ))
                ) : (
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12, color: 'var(--text-muted)' }}>
                        <Globe size={48} style={{ opacity: 0.15 }} />
                        <div style={{ fontWeight: 500 }}>Run a traceroute to map your ISP path</div>
                        <div style={{ fontSize: 12 }}>Each hop is geo-enriched with ASN, org, and latency data</div>
                    </div>
                )}
            </div>
        </div>
    );
}
