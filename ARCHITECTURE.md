# NetVision AI — Architecture Overview

## System Design

NetVision AI is a hybrid network intelligence platform combining real-time topology discovery,
AI-powered anomaly detection, and predictive routing analysis.

## Component Map

```
netvision-ai/
├── frontend/          # React + TypeScript + Cytoscape.js + D3.js
├── backend/           # FastAPI + WebSockets + Celery
├── ai_engine/         # ML models: Isolation Forest, LSTM, XGBoost
├── collectors/        # Packet capture, interface stats, bandwidth
├── scanners/          # Nmap, traceroute, arp-scan wrappers
├── topology/          # Graph builder, digital twin state
├── threat_intel/      # AbuseIPDB, AlienVault OTX integration
├── docker/            # Docker Compose, Nginx config
├── docs/              # API contracts, data flow diagrams
└── tests/             # Unit, integration, simulation tests
```

## Data Flow

1. Collectors → raw metrics → Redis queue
2. Scanners → topology JSON → PostgreSQL + Neo4j
3. AI Engine → anomaly scores → WebSocket broadcast
4. Frontend → live graph + alerts + geo map

## API Contracts (v1)

### REST Endpoints
- GET  /api/v1/topology          → full topology graph
- GET  /api/v1/interfaces        → local interface list
- GET  /api/v1/traceroute/{host} → hop chain
- GET  /api/v1/metrics/live      → current bandwidth/latency
- GET  /api/v1/anomalies         → recent anomaly events
- POST /api/v1/scan              → trigger Nmap scan
- GET  /api/v1/threat/{ip}       → IP reputation score
- GET  /api/v1/isp               → ISP/ASN info

### WebSocket Events
- topology:update    → node/edge delta
- metrics:live       → bandwidth/latency tick
- anomaly:detected   → alert payload
- packet:flow        → animated packet event

## Database Schema

### PostgreSQL Tables
- devices(id, ip, mac, vendor, hostname, type, first_seen, last_seen)
- routes(id, source_ip, dest_ip, latency_ms, hop_count, timestamp)
- traffic_metrics(id, timestamp, interface, bytes_sent, bytes_recv, packets)
- anomalies(id, timestamp, severity, description, affected_node, score)
- traceroute_hops(id, trace_id, hop_num, ip, hostname, rtt_ms, timestamp)

### Redis Keys
- metrics:live:{interface}   → latest stats (TTL 60s)
- topology:state             → serialized graph
- anomaly:scores             → rolling window scores

## Development Phases

| Phase | Focus                        | Status |
|-------|------------------------------|--------|
| 0     | Architecture + scaffold       | ✅      |
| 1     | Discovery engine + API        | ✅      |
| 2     | Visualization UI              | ✅      |
| 3     | Real-time monitoring          | ✅      |
| 4     | AI anomaly detection          | ✅      |
| 5     | Predictive intelligence       | ✅      |
| 6     | Digital twin engine           | ✅      |
| 7     | Threat intelligence           | ✅      |
| 8     | Autonomous AI assistant       | ✅      |
