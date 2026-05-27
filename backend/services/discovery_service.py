"""
NetVision AI — Network Discovery Service
Updated for HIERARCHICAL TOPOLOGIES and COMPOUND NODES.
"""
from __future__ import annotations
import asyncio
import socket
import subprocess
import ipaddress
from typing import List, Dict, Optional
from datetime import datetime
from loguru import logger

import psutil
import netifaces
import requests

from backend.core.config import settings
from backend.core.websocket_manager import ws_manager
from backend.services.neighbor_discovery import neighbor_discovery

# ---------------------------------------------------------------------------#
#  Discovery Implementation                                                     #
# ---------------------------------------------------------------------------#

def get_active_interface() -> Optional[str]:
    try:
        gws = netifaces.gateways()
        return gws.get("default", {}).get(netifaces.AF_INET, (None, None))[1]
    except Exception:
        return None

def get_public_ip_info() -> Dict:
    try:
        resp = requests.get("http://ip-api.com/json/?fields=66846719", timeout=5)
        if resp.ok: return resp.json()
    except Exception: pass
    return {}

def get_local_interfaces() -> List[Dict]:
    interfaces = []
    stats = psutil.net_if_stats()
    addrs = psutil.net_if_addrs()
    for iface, addr_list in addrs.items():
        if iface not in stats or not stats[iface].isup: continue
        IPv4 = None
        for a in addr_list:
            if a.family == socket.AF_INET: IPv4 = {"address": a.address, "netmask": a.netmask}
        interfaces.append({"name": iface, "ipv4": IPv4})
    return interfaces

def run_traceroute(target: str = "8.8.8.8") -> List[Dict]:
    hops = []
    try:
        res = subprocess.run(["traceroute", "-n", "-m", "12", "-w", "1", target], capture_output=True, text=True, timeout=30)
        for line in res.stdout.strip().split("\n")[1:]:
            parts = line.split()
            if len(parts) < 2: continue
            ip = next((p for p in parts if re_ip.match(p)), None)
            if ip:
                hops.append({"hop": parts[0], "ip": ip, "rtt": parts[parts.index(ip)+1] if len(parts) > parts.index(ip)+1 else "0"})
    except Exception as e: logger.error(f"Trace error: {e}")
    return hops

import re
re_ip = re.compile(r"^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$")

# ---------------------------------------------------------------------------#
#  Hierarchical Topology Builder                                               #
# ---------------------------------------------------------------------------#

def build_hierarchical_topology(
    interfaces: List[Dict],
    gateway: Optional[str],
    neighbors: List[Dict],
    tracehops: List[Dict]
) -> Dict:
    nodes = []
    edges = []
    added_ids = set()

    # 1. Global Hierarchy Nodes (Compound Parents)
    nodes.append({"data": {"id": "lan_zone", "label": "LOCAL NETWORK", "type": "zone"}})
    nodes.append({"data": {"id": "isp_zone", "label": "ISP INFRASTRUCTURE", "type": "zone"}})

    # 2. Local Machine
    local_name = socket.gethostname()
    nodes.append({
        "data": {
            "id": "local_pc", "parent": "lan_zone", "label": local_name, 
            "type": "local", "icon": "laptop"
        }
    })
    added_ids.add("local_pc")

    # 3. Router (The Parent for the LAN)
    if gateway:
        nodes.append({
            "data": {
                "id": gateway, "parent": "lan_zone", "label": f"GATEWAY\n{gateway}",
                "ip": gateway, "type": "router", "icon": "router"
            }
        })
        edges.append({"data": {"id": f"e_pc_gw", "source": "local_pc", "target": gateway, "type": "lan"}})
        added_ids.add(gateway)

        # 4. LAN Neighbors (Children of the Gateway)
        for dev in neighbors:
            if dev["ip"] == gateway: continue
            nodes.append({
                "data": {
                    "id": dev["id"], "parent": gateway, "label": dev["vendor"] or dev["ip"],
                    "ip": dev["ip"], "mac": dev["mac"], "type": dev["type"], "icon": dev["icon"]
                }
            })
            edges.append({
                "data": {"id": f"e_gw_{dev['id']}", "source": gateway, "target": dev["id"], "type": "neighbor"}
            })

    # 5. ISP Hops (Path Visualization)
    prev_id = gateway or "local_pc"
    for hop in tracehops:
        ip = hop["ip"]
        if ip in added_ids or ip == "*": continue
        nodes.append({
            "data": {
                "id": ip, "parent": "isp_zone", "label": f"ISP HOP\n{ip}",
                "ip": ip, "type": "isp-hop", "icon": "cloud"
            }
        })
        edges.append({"data": {"id": f"e_{prev_id}_{ip}", "source": prev_id, "target": ip, "type": "wan"}})
        prev_id = ip
        added_ids.add(ip)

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
            try:
                await self.refresh_topology()
            except Exception as e:
                logger.error(f"Hierarchical discovery error: {e}")
            await asyncio.sleep(settings.TOPOLOGY_REFRESH_INTERVAL)

    async def refresh_topology(self):
        loop = asyncio.get_event_loop()
        
        # Detect active interface
        iface = await loop.run_in_executor(None, get_active_interface)
        
        # Run specialized scans
        neighbors = []
        if iface:
            neighbors = await loop.run_in_executor(None, neighbor_discovery.scan_lan, iface)
        
        gateway = await loop.run_in_executor(None, self._get_gw)
        tracehops = await loop.run_in_executor(None, run_traceroute, "8.8.8.8")

        topology = build_hierarchical_topology([], gateway, neighbors, tracehops)
        self._topology = topology
        
        await ws_manager.broadcast("topology:update", topology)
        logger.info(f"Hierarchical Topology Updated: {len(neighbors)} neighbors found")

    def _get_gw(self) -> Optional[str]:
        try:
            gws = netifaces.gateways()
            return gws["default"][netifaces.AF_INET][0]
        except: return None

    def get_topology(self) -> Dict:
        return self._topology

discovery_service = DiscoveryService()
