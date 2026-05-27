// NetVision AI — Scanner Panel
import { useState } from 'react';
import { Search, Wifi, Terminal } from 'lucide-react';
import { api } from '../services/api';
import { useStore } from '../store/useStore';
import { motion } from 'framer-motion';

export function ScannerView() {
    const [target, setTarget] = useState('192.168.1.0/24');
    const [ports, setPorts] = useState('22,80,443,8080,8443');
    const [mode, setMode] = useState<'fast' | 'full' | 'stealth'>('fast');
    const [scanning, setScanning] = useState(false);
    const [arpResults, setArpResults] = useState<Array<{ ip: string; mac: string; vendor: string }>>([]);

    const scanOutput = useStore((s) => s.scanOutput);
    const clearScanOutput = useStore((s) => s.clearScanOutput);

    const runNmap = async () => {
        setScanning(true);
        clearScanOutput();
        useStore.getState().appendScanOutput(`[+] Starting Nmap scan on ${target}\n\n`);
        try {
            await api.scanNmap(target, ports, mode);
            // Results arrive via WebSocket: scan:result event
        } catch (e) {
            useStore.getState().appendScanOutput(`[-] Error: ${e}\n`);
        }
        setScanning(false);
    };

    const runArp = async () => {
        setScanning(true);
        try {
            const res = await api.scanARP() as { devices: typeof arpResults };
            setArpResults(res.devices || []);
        } catch (e) { console.error(e); }
        setScanning(false);
    };

    return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: 20, gap: 20 }}>
            <div>
                <h2 style={{ fontSize: 16, fontWeight: 700 }}>Network Scanner</h2>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    Nmap port scanning · ARP LAN discovery · Results streamed via WebSocket
                </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                {/* Nmap panel */}
                <div className="card">
                    <div className="card-header">
                        <span className="card-title"><Search size={14} style={{ display: 'inline', marginRight: 6 }} />Nmap Scan</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <div>
                            <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.5px', textTransform: 'uppercase' }}>Target</label>
                            <input
                                value={target}
                                onChange={(e) => setTarget(e.target.value)}
                                style={{ width: '100%', marginTop: 4, padding: '8px 12px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--text-primary)', fontFamily: 'JetBrains Mono, monospace', fontSize: 13, outline: 'none' }}
                            />
                        </div>
                        <div>
                            <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.5px', textTransform: 'uppercase' }}>Ports</label>
                            <input
                                value={ports}
                                onChange={(e) => setPorts(e.target.value)}
                                style={{ width: '100%', marginTop: 4, padding: '8px 12px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--text-primary)', fontFamily: 'JetBrains Mono, monospace', fontSize: 13, outline: 'none' }}
                            />
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                            {(['fast', 'full', 'stealth'] as const).map((m) => (
                                <button
                                    key={m}
                                    className={`btn ${mode === m ? 'btn-primary' : 'btn-ghost'}`}
                                    onClick={() => setMode(m)}
                                    style={{ flex: 1, fontSize: 12, textTransform: 'capitalize' }}
                                >
                                    {m}
                                </button>
                            ))}
                        </div>
                        <button
                            className="btn btn-primary"
                            onClick={runNmap}
                            disabled={scanning}
                            style={{ marginTop: 4 }}
                        >
                            <Search size={14} />
                            {scanning ? 'Scanning…' : 'Run Nmap'}
                        </button>
                    </div>
                </div>

                {/* ARP panel */}
                <div className="card">
                    <div className="card-header">
                        <span className="card-title"><Wifi size={14} style={{ display: 'inline', marginRight: 6 }} />ARP LAN Discovery</span>
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
                        Discovers all devices on local network using ARP broadcast.
                        Requires root/sudo on Linux.
                    </p>
                    <button
                        className="btn btn-primary"
                        onClick={runArp}
                        disabled={scanning}
                    >
                        <Wifi size={14} />
                        {scanning ? 'Scanning…' : 'Scan LAN'}
                    </button>

                    {arpResults.length > 0 && (
                        <table style={{ width: '100%', marginTop: 16, borderCollapse: 'collapse', fontSize: 12 }}>
                            <thead>
                                <tr style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border)' }}>
                                    {['IP', 'MAC', 'Vendor'].map((h) => (
                                        <th key={h} style={{ textAlign: 'left', padding: '4px 8px', fontWeight: 600, fontSize: 10, textTransform: 'uppercase' }}>{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {arpResults.map((d, i) => (
                                    <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
                                        <td style={{ padding: '6px 8px', fontFamily: 'JetBrains Mono, monospace', color: 'var(--accent-primary)' }}>{d.ip}</td>
                                        <td style={{ padding: '6px 8px', fontFamily: 'JetBrains Mono, monospace', fontSize: 11 }}>{d.mac}</td>
                                        <td style={{ padding: '6px 8px', color: 'var(--text-secondary)' }}>{d.vendor}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* Scan output terminal */}
            {scanOutput && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    style={{ flex: 1, minHeight: 0 }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        <Terminal size={14} style={{ color: 'var(--accent-success)' }} />
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>SCAN OUTPUT</span>
                        <button className="btn btn-ghost" onClick={clearScanOutput} style={{ marginLeft: 'auto', fontSize: 11, padding: '4px 8px' }}>Clear</button>
                    </div>
                    <div className="scan-output">{scanOutput}</div>
                </motion.div>
            )}
        </div>
    );
}
