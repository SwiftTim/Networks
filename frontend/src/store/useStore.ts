// NetVision AI — Zustand Global State Store
import { create } from 'zustand';

export interface Node {
    data: {
        id: string;
        label: string;
        ip?: string;
        type: 'local' | 'gateway' | 'isp-hop' | 'internet' | 'device';
        icon?: string;
        hop?: number;
        asn?: string;
        country?: string;
        rtt_ms?: number;
        lat?: number;
        lon?: number;
        isp?: string;
    };
}

export interface Edge {
    data: {
        id: string;
        source: string;
        target: string;
        type: 'lan' | 'isp' | 'wan';
        rtt_ms?: number;
    };
}

export interface Topology {
    nodes: Node[];
    edges: Edge[];
    timestamp?: string;
}

export interface LiveMetrics {
    timestamp: string;
    total_sent_mbps: number;
    total_recv_mbps: number;
    latency_ms: number | null;
    jitter_ms: number | null;
    cpu_pct: number;
    mem_pct: number;
    interfaces: Array<{
        name: string;
        sent_mbps: number;
        recv_mbps: number;
        packets_sent_pps: number;
        packets_recv_pps: number;
    }>;
}

export interface Anomaly {
    timestamp: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    category: string;
    description: string;
    score: number;
    metrics_snapshot?: Record<string, number>;
}

export interface ISPInfo {
    query?: string;
    isp?: string;
    org?: string;
    as?: string;
    country?: string;
    city?: string;
    regionName?: string;
    lat?: number;
    lon?: number;
}

type View = 'topology' | 'metrics' | 'anomalies' | 'scanner' | 'threat' | 'isp';

interface NetVisionState {
    // Connection
    wsConnected: boolean;
    setWsConnected: (v: boolean) => void;

    // View
    activeView: View;
    setActiveView: (v: View) => void;

    // Topology
    topology: Topology;
    setTopology: (t: Topology) => void;

    // Metrics history
    metricsHistory: LiveMetrics[];
    latestMetrics: LiveMetrics | null;
    pushMetrics: (m: LiveMetrics) => void;

    // Anomalies
    anomalies: Anomaly[];
    pushAnomaly: (a: Anomaly) => void;
    clearAnomalies: () => void;

    // ISP
    ispInfo: ISPInfo | null;
    setIspInfo: (info: ISPInfo) => void;

    // Selected node
    selectedNode: Node | null;
    setSelectedNode: (n: Node | null) => void;

    // Scan output
    scanOutput: string;
    appendScanOutput: (s: string) => void;
    clearScanOutput: () => void;
}

export const useStore = create<NetVisionState>((set) => ({
    wsConnected: false,
    setWsConnected: (v) => set({ wsConnected: v }),

    activeView: 'topology',
    setActiveView: (v) => set({ activeView: v }),

    topology: { nodes: [], edges: [] },
    setTopology: (t) => set({ topology: t }),

    metricsHistory: [],
    latestMetrics: null,
    pushMetrics: (m) =>
        set((s) => ({
            latestMetrics: m,
            metricsHistory: [...s.metricsHistory.slice(-119), m],
        })),

    anomalies: [],
    pushAnomaly: (a) =>
        set((s) => ({ anomalies: [a, ...s.anomalies].slice(0, 100) })),
    clearAnomalies: () => set({ anomalies: [] }),

    ispInfo: null,
    setIspInfo: (info) => set({ ispInfo: info }),

    selectedNode: null,
    setSelectedNode: (n) => set({ selectedNode: n }),

    scanOutput: '',
    appendScanOutput: (s) =>
        set((state) => ({ scanOutput: state.scanOutput + s })),
    clearScanOutput: () => set({ scanOutput: '' }),
}));
