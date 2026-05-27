// NetVision AI — Node Info Panel (glass card)
import { X, ExternalLink } from 'lucide-react';
import { useStore, Node } from '../store/useStore';
import { api } from '../services/api';
import { useState } from 'react';

interface Props {
    node: Node;
    onClose: () => void;
}

const TYPE_ICONS: Record<string, string> = {
    local: '💻', gateway: '🔀', 'isp-hop': '☁️', internet: '🌐', device: '📡',
};

export function NodeInfoPanel({ node, onClose }: Props) {
    const { data } = node;
    const [threatData, setThreatData] = useState<Record<string, unknown> | null>(null);
    const [checking, setChecking] = useState(false);

    const checkThreat = async () => {
        if (!data.ip || data.ip === '127.0.0.1') return;
        setChecking(true);
        try {
            const result = await api.getThreat(data.ip) as Record<string, unknown>;
            setThreatData(result);
        } catch (e) { console.error(e); }
        finally { setChecking(false); }
    };

    const rows = [
        ['IP', data.ip],
        ['Type', data.type],
        ['Hop', data.hop != null ? `#${data.hop}` : null],
        ['RTT', data.rtt_ms != null ? `${data.rtt_ms.toFixed(1)} ms` : null],
        ['ASN', data.asn],
        ['Country', data.country],
        ['ISP', data.isp],
        ['Coords', data.lat != null ? `${data.lat?.toFixed(2)}, ${data.lon?.toFixed(2)}` : null],
    ].filter(([, v]) => v != null && v !== '');

    const abuseScore = (threatData as { abuseConfidenceScore?: number } | null)?.abuseConfidenceScore;

    return (
        <div className="node-info-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div className="node-type-icon">{TYPE_ICONS[data.type] || '●'}</div>
                    <div>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{data.label?.split('\n')[0]}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'capitalize' }}>{data.type}</div>
                    </div>
                </div>
                <button className="btn btn-ghost" onClick={onClose} style={{ padding: '4px 8px' }}>
                    <X size={14} />
                </button>
            </div>

            <div>
                {rows.map(([key, val]) => (
                    <div className="info-row" key={key}>
                        <span className="info-key">{key}</span>
                        <span className="info-val">{val as string}</span>
                    </div>
                ))}
            </div>

            {abuseScore != null && (
                <div style={{
                    marginTop: 12, padding: '8px 12px',
                    borderRadius: 6,
                    background: abuseScore > 50 ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)',
                    border: `1px solid ${abuseScore > 50 ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)'}`,
                    fontSize: 12,
                }}>
                    <strong>Abuse Score: {abuseScore}%</strong>
                    <div style={{ color: 'var(--text-muted)', fontSize: 11, marginTop: 2 }}>
                        Source: AbuseIPDB
                    </div>
                </div>
            )}

            <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {data.ip && data.type !== 'local' && (
                    <button
                        className="btn btn-ghost"
                        onClick={checkThreat}
                        disabled={checking}
                        style={{ fontSize: 12, padding: '6px 12px' }}
                    >
                        <ExternalLink size={12} />
                        {checking ? 'Checking…' : 'Threat Check'}
                    </button>
                )}
            </div>
        </div>
    );
}
