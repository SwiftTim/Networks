// NetVision AI — REST API client
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

async function get<T>(path: string): Promise<T> {
    const r = await fetch(`${BASE}${path}`);
    if (!r.ok) throw new Error(`API ${path} → ${r.status}`);
    return r.json();
}

async function post<T>(path: string, body: unknown): Promise<T> {
    const r = await fetch(`${BASE}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error(`API ${path} → ${r.status}`);
    return r.json();
}

export const api = {
    getTopology: () => get('/api/v1/topology'),
    getInterfaces: () => get('/api/v1/topology/interfaces'),
    getGateway: () => get('/api/v1/topology/gateway'),
    getTraceroute: (host: string) => get(`/api/v1/topology/traceroute/${host}`),
    getLiveMetrics: () => get('/api/v1/metrics/live'),
    getAnomalies: () => get('/api/v1/anomalies'),
    getISP: () => get('/api/v1/isp'),
    getThreat: (ip: string) => get(`/api/v1/threat/${ip}`),
    scanNmap: (target: string, ports = '22,80,443', mode = 'fast') =>
        post('/api/v1/scan/nmap', { target, ports, mode }),
    scanARP: () => get('/api/v1/scan/arp'),
    trainAnomalyModel: () => post('/api/v1/anomalies/train', {}),
};
