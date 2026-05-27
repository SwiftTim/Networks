"""
NetVision AI — Network Discovery Service
Discovers interfaces, gateway, ISP path, and local devices.
Includes Phase 7: Threat Intelligence Overlay.
"""
from __future__ import annotations
import asyncio
import json
import socket
import subprocess
import ipaddress
from typing import List, Dict, Any, Optional
from datetime import datetime

import psutil
import netifaces
import requests
from loguru import logger

from backend.core.config import settings
from backend.core.websocket_manager import ws_manager


# ---------------------------------------------------------------------------#
#  Threat Intel Helper (Phase 7)                                               #
# ---------------------------------------------------------------------------#

def check_threat_reputation(ip: str, geo: Dict) -> Dict:
    """Flag suspicious IPs based on heuristics or API data."""
    is_suspicious = False
    reasons = []
    
    # Heuristic 1: Data center / Hosting provider
    org = geo.get("org", "").lower()
    if any(x in org for x in ["digitalocean", "linode", "m247", "ovh", "choopa"]):
        is_suspicious = True
        reasons.append("Hosting/Proxy Node")
    
    # Heuristic 2: Suspicious Countries (configurable)
    if geo.get("countryCode") in ("RU", "CN", "KP", "IR"):
        is_suspicious = True
        reasons.append(f"Geopolitical Risk ({geo.get('countryCode')})")

    return {
        "is_suspicious": is_suspicious,
        "threat_reasons": reasons,
        "score": 50 if is_suspicious else 0 
    }


# ---------------------------------------------------------------------------#
#  Interface & Gateway Discovery                                               #
# ---------------------------------------------------------------------------#

def get_local_interfaces() -> List[Dict]:
    interfaces = []
    stats = psutil.net_if_stats()
    addrs = psutil.net_if_addrs()
    for iface, addr_list in addrs.items():
        if iface not in stats or not stats[iface].isup: continue
        IPv4 = None
        MAC = None
        for a in addr_list:
            if a.family == socket.AF_INET: IPv4 = {"address": a.address, "netmask": a.netmask}
            elif a.family == psutil.AF_LINK: MAC = a.address
        interfaces.append({
            "name": iface, "mac": MAC, "ipv4": IPv4,
            "speed_mbps": stats[iface].speed, "duplex": str(stats[iface].duplex), "mtu": stats[iface].mtu,
        })
    return interfaces

def get_default_gateway() -> Optional[str]:
    try:
        gws = netifaces.gateways()
        return gws.get("default", {}).get(netifaces.AF_INET, [None])[0]
    except Exception: return None

def get_public_ip_info() -> Dict:
    try:
        resp = requests.get("http://ip-api.com/json/?fields=66846719", timeout=5)
        if resp.ok: return resp.json()
    except Exception: pass
    return {}

def run_traceroute(target: str = "8.8.8.8", max_hops: int = 15) -> List[Dict]:
    hops = []
    try:
        result = subprocess.run(["traceroute", "-n", "-m", str(max_hops), "-w", "1", target], capture_output=True, text=True, timeout=40)
        lines = result.stdout.strip().split("\n")[1:]
        for i, line in enumerate(lines):
            parts = line.split()
            if len(parts) < 2: continue
            ip = None
            for p in parts[1:]:
                try: ipaddress.ip_address(p); ip = p; break
                except ValueError: pass
            if ip and ip != "*":
                geo = enrich_ip(ip)
                threat = check_threat_reputation(ip, geo) # Phase 7
                hops.append({
                    "hop": i+1, "ip": ip, "hostname": geo.get("hostname", ""),
                    "rtt_ms": float(parts[parts.index(ip)+1]) if len(parts) > parts.index(ip)+1 and parts[parts.index(ip)+1].replace('.','').isdigit() else 0,
                    "asn": geo.get("as", ""), "org": geo.get("org", ""), "country": geo.get("country", ""),
                    "lat": geo.get("lat"), "lon": geo.get("lon"),
                    "threat": threat
                })
            else: hops.append({"hop": i+1, "ip": "*", "rtt_ms": None})
    except Exception as e: logger.error(f"Traceroute error: {e}")
    return hops

def enrich_ip(ip: str) -> Dict:
    try:
        r = requests.get(f"http://ip-api.com/json/{ip}?fields=66846719", timeout=2)
        if r.ok: return r.json()
    except Exception: pass
    return {}

def build_topology(interfaces: List[Dict], gateway: Optional[str], tracehops: List[Dict], public_info: Dict) -> Dict:
    nodes = []; edges = []; added_ips = set()
    local_ip = next((iface["ipv4"]["address"] for iface in interfaces if iface.get("ipv4") and iface["name"] != "lo"), "127.0.0.1")
    
    nodes.append({"data": {"id": "local", "label": socket.gethostname(), "ip": local_ip, "type": "local", "icon": "laptop"}})
    added_ips.add("local")

    prev_id = "local"
    if gateway:
        nodes.append({"data": {"id": gateway, "label": f"Gateway\n{gateway}", "ip": gateway, "type": "gateway", "icon": "router"}})
        edges.append({"data": {"id": f"e-local-{gateway}", "source": "local", "target": gateway, "type": "lan"}})
        added_ips.add(gateway); prev_id = gateway

    for hop in tracehops:
        ip = hop.get("ip")
        if not ip or ip == "*" or ip in added_ips: continue
        threat = hop.get("threat", {})
        nodes.append({"data": {
            "id": ip, "label": f"{hop.get('org') or ip}", "ip": ip, "type": "isp-hop",
            "country": hop.get("country"), "threat_level": "high" if threat.get("is_suspicious") else "low",
            "threat_reasons": threat.get("threat_reasons", []), "icon": "shield" if threat.get("is_suspicious") else "cloud"
        }})
        edges.append({"data": {"id": f"e-{prev_id}-{ip}", "source": prev_id, "target": ip, "type": "isp"}})
        added_ips.add(ip); prev_id = ip

    return {"nodes": nodes, "edges": edges, "timestamp": datetime.utcnow().isoformat()}

class DiscoveryService:
    def __init__(self): self._topology = {}
    async def run_continuous(self):
        while True:
            try: await self.refresh_topology()
            except Exception as e: logger.error(f"Discovery error: {e}")
            await asyncio.sleep(settings.TOPOLOGY_REFRESH_INTERVAL)

    async def refresh_topology(self):
        loop = asyncio.get_event_loop()
        interfaces = await loop.run_in_executor(None, get_local_interfaces)
        gateway = await loop.run_in_executor(None, get_default_gateway)
        public_info = await loop.run_in_executor(None, get_public_ip_info)
        tracehops = await loop.run_in_executor(None, run_traceroute, "8.8.8.8")
        topology = build_topology(interfaces, gateway, tracehops, public_info)
        self._topology = topology
        await ws_manager.broadcast("topology:update", topology)

    def get_topology(self) -> Dict: return self._topology

discovery_service = DiscoveryService()
