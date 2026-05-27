// NetVision AI — Sidebar Navigation
import {
    Network, BarChart2, AlertTriangle, Search,
    Shield, Globe, Info,
} from 'lucide-react';
import { useStore } from '../store/useStore';

const NAV_ITEMS = [
    { id: 'topology', icon: Network, label: 'Topology', group: 'VISUALIZE' },
    { id: 'metrics', icon: BarChart2, label: 'Live Metrics', group: 'VISUALIZE' },
    { id: 'isp', icon: Globe, label: 'ISP Path', group: 'VISUALIZE' },
    { id: 'anomalies', icon: AlertTriangle, label: 'Anomalies', group: 'INTELLIGENCE' },
    { id: 'scanner', icon: Search, label: 'Scanner', group: 'INTELLIGENCE' },
    { id: 'threat', icon: Shield, label: 'Threat Intel', group: 'INTELLIGENCE' },
] as const;

export function Sidebar() {
    const activeView = useStore((s) => s.activeView);
    const setActiveView = useStore((s) => s.setActiveView);
    const anomalies = useStore((s) => s.anomalies);
    const unread = anomalies.filter((a) => a.severity === 'high' || a.severity === 'critical').length;

    let lastGroup = '';

    return (
        <nav className="sidebar">
            {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const showGroup = item.group !== lastGroup;
                lastGroup = item.group;

                return (
                    <div key={item.id}>
                        {showGroup && (
                            <div className="sidebar-section-label">{item.group}</div>
                        )}
                        <div
                            className={`nav-item ${activeView === item.id ? 'active' : ''}`}
                            onClick={() => setActiveView(item.id)}
                        >
                            <Icon size={16} />
                            {item.label}
                            {item.id === 'anomalies' && unread > 0 && (
                                <span className="badge-count">{unread}</span>
                            )}
                        </div>
                    </div>
                );
            })}

            <div style={{ marginTop: 'auto', paddingTop: 20 }}>
                <div className="sidebar-section-label">SYSTEM</div>
                <div className="nav-item">
                    <Info size={16} />
                    About
                </div>
            </div>
        </nav>
    );
}
