"""
NetVision AI — Network Discovery Service (Actual vs Observed Evolution)
Supports Recursive Inference, WiFi mapping, and Interface Decomposition.
"""
from __future__ import annotations
import asyncio
import socket
import subprocess
import ipaddress
import re
from typing import List, Dict, Optional
from datetime import datetime
from loguru import logger

import psutil
import netifaces
import requests

from backend.core.config import settings
from backend.core.websocket_manager import ws_manager
from backend.services.neighbor_discovery import neighbor_discovery
from backend.services.inference_engine import inference_engine

RE_IP = re.compile(r"^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$")

# ---------------------------------------------------------------------------#
#  Advanced Utilities                                                        #
# ---------------------------------------------------------------------------#

def get_public_ip_info() -> Dict:
    try:
        resp = requests.get("http://ip-api.com/json/?fields=66846719", timeout=5)
        if resp.ok: return resp.json()
    except Exception: pass
    return {}

def run_traceroute(target: str = "8.8.8.8") -> List[Dict]:
    hops = []
    try:
        # Use -n for numeric, -q 1 for speed
        res = subprocess.run(["traceroute", "-n", "-m", "15", "-w", "1", "-q", "1", target], capture_output=True, text=True, timeout=30)
        for line in res.stdout.strip().split("\n")[1:]:
            parts = line.split()
            if len(parts) < 2: continue
            ip = next((p for p in parts if RE_IP.match(p)), None)
            if ip:
                rtt = parts[parts.index(ip)+1] if len(parts) > parts.index(ip)+1 else "0"
                hops.append({"hop": parts[0], "ip": ip, "rtt_ms": rtt})
    except Exception as e: logger.error(f"Trace error: {e}")
    return hops

# ---------------------------------------------------------------------------#
#  Inferred Topology Builder                                                  #
# ---------------------------------------------------------------------------#

def build_actual_topology(
    neighbors: List[Dict],
    tracehops: List[Dict],
    wifi_aps: List[Dict],
    public_info: Dict
) -> Dict:
    nodes = []
    edges = []
    added_ids = set()

    # 1. Global Containers
    nodes.append({"data": {"id": "lan_zone", "label": "OBSERVED LAN", "type": "zone"}})
    nodes.append({"data": {"id": "wifi_zone", "label": "AIRSPACE (WIFI)", "type": "zone"}})
    nodes.append({"data": {"id": "isp_zone", "label": "ACTUAL UPSTREAM", "type": "zone"}})

    # 2. Wireless Mapping
    for ap in wifi_aps:
        nodes.append({
            "data": {
                "id": ap["id"], "parent": "wifi_zone", "label": f"{ap['ssid']}\n{ap['signal']}%",
                "type": "access-point", "icon": "wifi", "bssid": ap["bssid"], "signal": ap["signal"]
            }
        })

    # 3. Recursive Gateway Path (Actual Path)
    prev_id = "local_pc"
    nodes.append({"data": {"id": "local_pc", "parent": "lan_zone", "label": socket.gethostname(), "type": "local", "icon": "laptop"}})
    added_ids.add("local_pc")

    for i, hop in enumerate(tracehops):
        ip = hop["ip"]
        if ip in added_ids: continue
        
        # Interface Decomposition Inference
        is_private = any(ip.startswith(x) for x in ["192.168.", "10.", "172."])
        node_type = "router" if is_private else "isp-hop"
        parent = "lan_zone" if i == 0 else "isp_zone"
        
        nodes.append({
            "data": {
                "id": ip, "parent": parent, "label": f"GATEWAY ({ip})" if is_private else f"ISP ({ip})",
                "ip": ip, "type": node_type, "icon": "shield" if is_private else "cloud",
                "confidence": 0.9 if is_private else 0.7
            }
        })
        edges.append({
            "data": {
                "id": f"e_{prev_id}_{ip}", "source": prev_id, "target": ip, 
                "type": "wan" if not is_private else "lan", "inferred": True
            }
        })
        prev_id = ip
        added_ids.add(ip)

    # 4. LAN Clients (Observed)
    # The first private hop is usually the immediate gateway
    immediate_gw = next((h["ip"] for h in tracehops if any(h["ip"].startswith(x) for x in ["192.168.", "10.", "172."])), None)
    
    for dev in neighbors:
        if dev["id"] in added_ids or dev["ip"] == immediate_gw: continue
        nodes.append({
            "data": {
                "id": dev["id"], "parent": immediate_gw or "lan_zone", "label": dev["vendor"] or dev["ip"],
                "ip": dev["ip"], "type": dev["type"], "icon": dev["icon"], "confidence": 1.0
            }
        })
        edges.append({"data": {"id": f"e_gw_{dev['id']}", "source": immediate_gw or "local_pc", "target": dev["id"]}})

    return {
        "nodes": nodes,
        "edges": edges,
        "timestamp": datetime.utcnow().isoformat()
    }

class DiscoveryService:
    def __init__(self):
        self._topology = {}

    async def run_continuous(self):
        while True:
            try: await self.refresh_topology()
            except Exception as e: logger.error(f"Inference discovery error: {e}")
            await asyncio.sleep(settings.TOPOLOGY_REFRESH_INTERVAL)

    async def refresh_topology(self):
        loop = asyncio.get_event_loop()
        
        # 1. Active Interface
        iface = await loop.run_in_executor(None, self._get_iface)
        
        # 2. Parallel Data Collection
        neighbors = []
        if iface:
            neighbors = await loop.run_in_executor(None, neighbor_discovery.scan_lan, iface)
            
        tracehops = await loop.run_in_executor(None, run_traceroute, "8.8.8.8")
        wifi_aps = await loop.run_in_executor(None, inference_engine.scan_wifi_infrastructure)
        public_info = await loop.run_in_executor(None, get_public_ip_info)

        # 2.5 Merge Passive Discoveries
        from backend.services import sniffer
        if sniffer.sniffer:
            passive_ips = sniffer.sniffer.discovered_ips
            existing_ips = {n["ip"] for n in neighbors}
            for ip, mac in passive_ips.items():
                if ip not in existing_ips:
                    neighbors.append({
                        "id": f"dev-{ip.replace('.', '_')}", "ip": ip, "mac": mac, 
                        "vendor": "Inferred (Passive)", "type": "endpoint", "icon": "monitor"
                    })

        # 3. Build Truth
        topology = build_actual_topology(neighbors, tracehops, wifi_aps, public_info)
        self._topology = topology
        
        await ws_manager.broadcast("topology:update", topology)
        logger.info(f"Actual Topology Inferred: {len(topology['nodes'])} nodes mapped.")

    def _get_iface(self):
        try: return netifaces.gateways()["default"][netifaces.AF_INET][1]
        except: return None

    def get_topology(self) -> Dict: return self._topology

discovery_service = DiscoveryService()
