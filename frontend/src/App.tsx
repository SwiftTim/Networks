// NetVision AI — Root App
import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Topbar } from './components/Topbar';
import { Sidebar } from './components/Sidebar';
import { TopologyView } from './components/TopologyView';
import { MetricsView } from './components/MetricsView';
import { AnomaliesView } from './components/AnomaliesView';
import { ScannerView } from './components/ScannerView';
import { ISPView } from './components/ISPView';
import { ThreatView } from './components/ThreatView';
import { useStore } from './store/useStore';
import { wsService } from './services/wsService';
import { api } from './services/api';
import './index.css';

const PAGE_TRANSITION = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.18 },
};

function MainContent() {
  const activeView = useStore((s) => s.activeView);

  return (
    <main className="main-content">
      <AnimatePresence mode="wait">
        <motion.div
          key={activeView}
          {...PAGE_TRANSITION}
          style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', height: '100%' }}
        >
          {activeView === 'topology' && <TopologyView />}
          {activeView === 'metrics' && <MetricsView />}
          {activeView === 'anomalies' && <AnomaliesView />}
          {activeView === 'scanner' && <ScannerView />}
          {activeView === 'isp' && <ISPView />}
          {activeView === 'threat' && <ThreatView />}
        </motion.div>
      </AnimatePresence>
    </main>
  );
}

export default function App() {
  const setIspInfo = useStore((s) => s.setIspInfo);
  const setTopology = useStore((s) => s.setTopology);

  useEffect(() => {
    // Connect WebSocket
    wsService.connect();

    // Seed initial data via REST
    api.getISP().then((data) => setIspInfo(data as Parameters<typeof setIspInfo>[0])).catch(console.error);
    api.getTopology().then((data) => setTopology(data as Parameters<typeof setTopology>[0])).catch(console.error);

    return () => wsService.disconnect();
  }, []);

  return (
    <div className="app-shell">
      <Topbar />
      <Sidebar />
      <MainContent />
    </div>
  );
}
