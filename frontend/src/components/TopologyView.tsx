// NetVision AI — Cytoscape Topology View
import { useEffect, useRef, useCallback } from 'react';
import cytoscape from 'cytoscape';
import { RefreshCw, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { useStore } from '../store/useStore';
import { api } from '../services/api';
import { NodeInfoPanel } from './NodeInfoPanel';
import { motion, AnimatePresence } from 'framer-motion';

// Node icon map
const TYPE_EMOJI: Record<string, string> = {
    local: '💻',
    gateway: '🔀',
    'isp-hop': '☁️',
    internet: '🌐',
    device: '📡',
};

const CYTO_STYLE: cytoscape.Stylesheet[] = [
    {
        selector: 'node',
        style: {
            label: 'data(label)',
            'text-wrap': 'wrap',
            'text-max-width': '100px',
            'text-valign': 'bottom',
            'text-margin-y': 6,
            'font-family': 'Inter, sans-serif',
            'font-size': '10px',
            color: '#94a3b8',
            'background-color': '#0d1f3c',
            'border-width': 2,
            'border-color': '#00d4ff',
            width: 36,
            height: 36,
        } as cytoscape.Css.Node,
    },
    {
        selector: 'node[type="local"]',
        style: {
            'background-color': '#0d1f3c',
            'border-color': '#00d4ff',
            'border-width': 3,
            width: 48,
            height: 48,
            'font-weight': '700',
            color: '#e2e8f0',
        } as cytoscape.Css.Node,
    },
    {
        selector: 'node[type="gateway"]',
        style: {
            'background-color': '#1a0f3c',
            'border-color': '#7c3aed',
            'border-width': 2,
        } as cytoscape.Css.Node,
    },
    {
        selector: 'node[type="internet"]',
        style: {
            'background-color': '#0a2a1a',
            'border-color': '#10b981',
            'border-width': 2,
            width: 44,
            height: 44,
            color: '#e2e8f0',
        } as cytoscape.Css.Node,
    },
    {
        selector: 'node:selected',
        style: {
            'border-color': '#f59e0b',
            'border-width': 3,
            'shadow-blur': 20,
            'shadow-color': '#f59e0b',
            'shadow-opacity': 0.8,
            'shadow-offset-x': 0,
            'shadow-offset-y': 0,
        } as cytoscape.Css.Node,
    },
    {
        selector: 'edge',
        style: {
            width: 2,
            'line-color': 'rgba(0, 212, 255, 0.25)',
            'target-arrow-color': 'rgba(0, 212, 255, 0.4)',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
        } as cytoscape.Css.Edge,
    },
    {
        selector: 'edge[type="lan"]',
        style: {
            'line-color': 'rgba(124, 58, 237, 0.5)',
            'target-arrow-color': 'rgba(124, 58, 237, 0.7)',
            width: 3,
        } as cytoscape.Css.Edge,
    },
    {
        selector: 'edge[type="isp"]',
        style: {
            'line-color': 'rgba(0, 212, 255, 0.3)',
            'line-style': 'dashed',
            'line-dash-pattern': [6, 4],
        } as cytoscape.Css.Edge,
    },
];

export function TopologyView() {
    const cyRef = useRef<cytoscape.Core | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const topology = useStore((s) => s.topology);
    const selectedNode = useStore((s) => s.selectedNode);
    const setSelectedNode = useStore((s) => s.setSelectedNode);

    // Initialize Cytoscape
    useEffect(() => {
        if (!containerRef.current) return;
        cyRef.current = cytoscape({
            container: containerRef.current,
            elements: [],
            style: CYTO_STYLE,
            layout: { name: 'preset' },
            minZoom: 0.3,
            maxZoom: 3,
        });

        cyRef.current.on('tap', 'node', (evt) => {
            const node = evt.target;
            setSelectedNode({ data: node.data() });
        });
        cyRef.current.on('tap', (evt) => {
            if (evt.target === cyRef.current) setSelectedNode(null);
        });

        return () => { cyRef.current?.destroy(); };
    }, []);

    // Update elements when topology changes
    useEffect(() => {
        const cy = cyRef.current;
        if (!cy || !topology.nodes.length) return;

        cy.batch(() => {
            cy.elements().remove();

            // Add label with emoji
            const nodes = topology.nodes.map((n) => ({
                data: {
                    ...n.data,
                    label: `${TYPE_EMOJI[n.data.type] || '●'} ${n.data.label}`,
                },
            }));

            cy.add([...nodes, ...topology.edges]);
        });

        // Auto-layout: straight line for ISP path, breadthfirst otherwise
        const hasPositions = topology.nodes.some((n) => n.data.lat);

        if (!hasPositions) {
            const layout = cy.layout({
                name: 'breadthfirst',
                directed: true,
                spacingFactor: 1.5,
                avoidOverlap: true,
            });
            layout.run();
        } else {
            // Position by hop order on a horizontal line
            const sorted = [...topology.nodes].sort(
                (a, b) => (a.data.hop ?? 99) - (b.data.hop ?? 99)
            );
            sorted.forEach((n, i) => {
                const node = cy.getElementById(n.data.id);
                node.position({ x: i * 160 + 100, y: 300 });
            });
        }

        cy.fit(undefined, 80);
        cy.center();
    }, [topology]);

    const handleRefresh = useCallback(async () => {
        try {
            const data = await api.getTopology();
            useStore.getState().setTopology(data as Parameters<typeof useStore.getState().setTopology > [0]);
        } catch (e) {
            console.error(e);
        }
    }, []);

    return (
        <div className="topology-container">
            <div className="topology-toolbar">
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
                    NETWORK TOPOLOGY
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace' }}>
                    {topology.nodes.length} nodes · {topology.edges.length} edges
                    {topology.timestamp && ` · ${new Date(topology.timestamp).toLocaleTimeString()}`}
                </span>

                <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                    <button className="btn btn-ghost" onClick={() => cyRef.current?.zoom(cyRef.current.zoom() * 1.25)}>
                        <ZoomIn size={14} />
                    </button>
                    <button className="btn btn-ghost" onClick={() => cyRef.current?.zoom(cyRef.current.zoom() * 0.8)}>
                        <ZoomOut size={14} />
                    </button>
                    <button className="btn btn-ghost" onClick={() => { cyRef.current?.fit(); cyRef.current?.center(); }}>
                        <Maximize2 size={14} />
                    </button>
                    <button className="btn btn-primary" onClick={handleRefresh}>
                        <RefreshCw size={14} /> Refresh
                    </button>
                </div>
            </div>

            <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
                <div ref={containerRef} style={{ width: '100%', height: '100%' }} id="cy" />

                {topology.nodes.length === 0 && (
                    <div style={{
                        position: 'absolute', inset: 0,
                        display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center',
                        gap: 12, color: 'var(--text-muted)',
                    }}>
                        <div style={{ fontSize: 48 }}>🌐</div>
                        <div style={{ fontSize: 14, fontWeight: 500 }}>Discovering network topology…</div>
                        <div style={{ fontSize: 12 }}>This may take 30–60 seconds on first load</div>
                        <button className="btn btn-primary" onClick={handleRefresh} style={{ marginTop: 8 }}>
                            <RefreshCw size={14} /> Trigger Discovery
                        </button>
                    </div>
                )}

                <AnimatePresence>
                    {selectedNode && (
                        <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            transition={{ duration: 0.2 }}
                            style={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)' }}
                        >
                            <NodeInfoPanel node={selectedNode} onClose={() => setSelectedNode(null)} />
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
}
