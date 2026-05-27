// NetVision AI — Threat Intelligence View
import { useState } from 'react';
import { Shield, Search, AlertOctagon, CheckCircle } from 'lucide-react';
import { api } from '../services/api';
import { motion } from 'framer-motion';

interface ThreatResult {
    ip?: string;
    abuseConfidenceScore?: number;
    countryCode?: string;
    usageType?: string;
    isp?: string;
    domain?: string;
    totalReports?: number;
    lastReportedAt?: string;
    data?: {
        abuseConfidenceScore?: number;
        countryCode?: string;
        isp?: string;
        domain?: string;
        totalReports?: number;
        lastReportedAt?: string;
        usageType?: string;
    };
    // ip-api fallback
    org?: string;
    country?: string;
    city?: string;
    as?: string;
}

export function ThreatView() {
    const [ip, setIp] = useState('');
    const [result, setResult] = useState<ThreatResult | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const checkIP = async () => {
        if (!ip.trim()) return;
        setLoading(true);
        setError('');
        setResult(null);
        try {
            const data = await api.getThreat(ip.trim()) as ThreatResult;
            setResult(data);
        } catch (e) {
            setError(String(e));
        }
        setLoading(false);
    };

    const score = result?.abuseConfidenceScore ?? result?.data?.abuseConfidenceScore;
    const isHighRisk = score != null && score > 50;
    const isClearIP = score === 0;

    return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: 20, gap: 20 }}>
            <div>
                <h2 style={{ fontSize: 16, fontWeight: 700 }}>Threat Intelligence</h2>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    AbuseIPDB lookup · IP reputation scoring · ISP/ASN info
                </p>
            </div>

            <div style={{ display: 'flex', gap: 12, maxWidth: 600 }}>
                <input
                    value={ip}
                    onChange={(e) => setIp(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && checkIP()}
                    placeholder="Enter IP address (e.g. 8.8.8.8)"
                    style={{ flex: 1, padding: '10px 16px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)', fontFamily: 'JetBrains Mono, monospace', fontSize: 13, outline: 'none' }}
                />
                <button className="btn btn-primary" onClick={checkIP} disabled={loading}>
                    <Search size={14} />
                    {loading ? 'Checking…' : 'Check IP'}
                </button>
            </div>

            {error && (
                <div style={{ padding: 12, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, fontSize: 13, color: '#f87171' }}>
                    {error}
                </div>
            )}

            {result && (
                <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    style={{ maxWidth: 600 }}
                >
                    {/* Risk score */}
                    {score != null && (
                        <div style={{
                            padding: '24px 28px',
                            background: isHighRisk ? 'rgba(239,68,68,0.08)' : 'rgba(16,185,129,0.08)',
                            border: `2px solid ${isHighRisk ? 'rgba(239,68,68,0.4)' : 'rgba(16,185,129,0.4)'}`,
                            borderRadius: 14,
                            marginBottom: 16,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 20,
                        }}>
                            {isHighRisk
                                ? <AlertOctagon size={40} color="#f87171" />
                                : <CheckCircle size={40} color="#10b981" />
                            }
                            <div>
                                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4, textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.5px' }}>Abuse Confidence Score</div>
                                <div style={{ fontSize: 36, fontWeight: 900, fontFamily: 'JetBrains Mono, monospace', color: isHighRisk ? '#f87171' : '#10b981' }}>
                                    {score}%
                                </div>
                                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                                    {isHighRisk ? '⚠️ High risk — this IP has been reported for abuse'
                                        : isClearIP ? '✅ Clean — no abuse reports found'
                                            : '⚡ Moderate — some reports present'}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Details grid */}
                    <div className="card">
                        <div className="card-header">
                            <span className="card-title"><Shield size={14} style={{ display: 'inline', marginRight: 6 }} /> IP Report: {result.ip || ip}</span>
                        </div>
                        <div>
                            {[
                                ['ISP', result.data?.isp || result.isp || result.org],
                                ['Domain', result.data?.domain || result.domain],
                                ['Country', result.data?.countryCode || result.countryCode || result.country],
                                ['Usage Type', result.data?.usageType || result.usageType],
                                ['Total Reports', result.data?.totalReports ?? result.totalReports],
                                ['Last Reported', result.data?.lastReportedAt || result.lastReportedAt],
                                ['ASN', result.as],
                                ['City', result.city],
                            ].filter(([, v]) => v != null && v !== '' && v !== undefined).map(([k, v]) => (
                                <div className="info-row" key={String(k)}>
                                    <span className="info-key">{k}</span>
                                    <span className="info-val">{String(v)}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </motion.div>
            )}

            {!result && !loading && (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: 'var(--text-muted)' }}>
                    <Shield size={48} style={{ opacity: 0.1 }} />
                    <div style={{ fontWeight: 500 }}>Enter an IP to check its reputation</div>
                    <div style={{ fontSize: 12 }}>Powered by AbuseIPDB &amp; ip-api.com</div>
                </div>
            )}
        </div>
    );
}
