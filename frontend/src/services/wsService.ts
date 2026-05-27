// NetVision AI — WebSocket Service
// Persistent WS with auto-reconnect and event dispatch to Zustand store.

import { useStore } from '../store/useStore';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8000/ws';
const RECONNECT_DELAY = 3000;

class NetVisionWS {
    private ws: WebSocket | null = null;
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    private shouldReconnect = true;

    connect() {
        this.shouldReconnect = true;
        this._open();
    }

    disconnect() {
        this.shouldReconnect = false;
        this.ws?.close();
    }

    private _open() {
        try {
            this.ws = new WebSocket(WS_URL);

            this.ws.onopen = () => {
                useStore.getState().setWsConnected(true);
                console.log('[WS] Connected to NetVision AI backend');
                // Start heartbeat
                this._heartbeat();
            };

            this.ws.onmessage = (evt) => {
                try {
                    const { event, data } = JSON.parse(evt.data);
                    this._dispatch(event, data);
                } catch (e) {
                    console.warn('[WS] Parse error', e);
                }
            };

            this.ws.onclose = () => {
                useStore.getState().setWsConnected(false);
                console.warn('[WS] Disconnected');
                if (this.shouldReconnect) {
                    this.reconnectTimer = setTimeout(() => this._open(), RECONNECT_DELAY);
                }
            };

            this.ws.onerror = (e) => {
                console.error('[WS] Error', e);
                this.ws?.close();
            };
        } catch (e) {
            console.error('[WS] Failed to open', e);
            if (this.shouldReconnect) {
                this.reconnectTimer = setTimeout(() => this._open(), RECONNECT_DELAY);
            }
        }
    }

    private _dispatch(event: string, data: unknown) {
        const store = useStore.getState();
        switch (event) {
            case 'topology:update':
                store.setTopology(data as Parameters<typeof store.setTopology>[0]);
                break;
            case 'metrics:live':
                store.pushMetrics(data as Parameters<typeof store.pushMetrics>[0]);
                break;
            case 'anomaly:detected':
                store.pushAnomaly(data as Parameters<typeof store.pushAnomaly>[0]);
                break;
            case 'scan:result':
                store.appendScanOutput((data as { output: string }).output + '\n');
                break;
            case 'scan:error':
                store.appendScanOutput(`ERROR: ${(data as { error: string }).error}\n`);
                break;
            default:
                break;
        }
    }

    private _heartbeat() {
        setInterval(() => {
            if (this.ws?.readyState === WebSocket.OPEN) {
                this.ws.send(JSON.stringify({ event: 'ping' }));
            }
        }, 15000);
    }
}

export const wsService = new NetVisionWS();
