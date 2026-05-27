"""
NetVision AI — Neighbor Discovery & Device Profiling
Scans LAN for devices, fingerprints them, and maps hierarchy.
"""
from __future__ import annotations
import subprocess
import re
import socket
from typing import List, Dict, Optional
from loguru import logger

class NeighborDiscovery:
    """Discovers LAN devices and profiles them using ARP and Nmap."""
    
    def __init__(self):
        self.vendors = {
            "00:0c:29": "VMware", "08:00:27": "VirtualBox",
            "b8:27:eb": "Raspberry Pi", "dc:a6:32": "Raspberry Pi",
            "00:11:32": "Synology", "e4:5f:01": "Raspberry Pi",
            "00:1c:42": "Parallels", "00:05:cd": "Apple",
            "ac:87:a3": "Apple", "00:25:00": "Apple",
            "60:fb:42": "Apple", "d8:07:b6": "Apple",
            "fc:ec:da": "Ubiquiti", "74:ac:b9": "TP-Link",
            "00:14:22": "Dell", "00:26:b9": "Dell",
            "3c:d9:2b": "Hewlett Packard", "00:24:81": "Huawei"
        }

    def scan_lan(self, interface: str = "eth0") -> List[Dict]:
        """Run arp-scan to find active neighbors."""
        devices = []
        try:
            # -l for local network on the interface
            result = subprocess.run(
                ["sudo", "arp-scan", "-l", "-I", interface],
                capture_output=True, text=True, timeout=30
            )
            lines = result.stdout.split("\n")
            
            for line in lines:
                # Match IP \t MAC \t Manufacturer
                match = re.search(r"(\d+\.\d+\.\d+\.\d+)\s+([0-9a-f:]{17})\s+(.*)", line, re.I)
                if match:
                    ip, mac, manufacturer = match.groups()
                    dev_type = self._infer_type(mac, manufacturer)
                    devices.append({
                        "id": f"dev-{mac.replace(':', '')}",
                        "ip": ip,
                        "mac": mac,
                        "vendor": manufacturer.strip() or self._lookup_vendor(mac),
                        "type": dev_type,
                        "hostname": self._resolve_hostname(ip),
                        "status": "online",
                        "icon": self._get_icon(dev_type)
                    })
        except Exception as e:
            logger.error(f"ARP Scan error: {e}")
        return devices

    def _lookup_vendor(self, mac: str) -> str:
        prefix = mac.lower()[:8]
        return self.vendors.get(prefix, "Unknown Vendor")

    def _infer_type(self, mac: str, manufacturer: str) -> str:
        m = manufacturer.lower()
        if any(x in m for x in ["apple", "samsung", "huawei", "mobile", "google"]): return "phone"
        if any(x in m for x in ["cisco", "tp-link", "ubiquiti", "netgear", "d-link", "router"]): return "router"
        if any(x in m for x in ["synology", "nas", "qnap"]): return "nas"
        if any(x in m for x in ["hewlett", "dell", "lenovo", "asus", "desktop"]): return "laptop"
        if "printer" in m: return "printer"
        return "endpoint"

    def _get_icon(self, dev_type: str) -> str:
        icons = {
            "phone": "smartphone", "router": "router", "laptop": "laptop",
            "nas": "database", "printer": "printer", "endpoint": "monitor"
        }
        return icons.get(dev_type, "help-circle")

    def _resolve_hostname(self, ip: str) -> str:
        try:
            return socket.gethostbyaddr(ip)[0]
        except Exception:
            return "unknown-host"

neighbor_discovery = NeighborDiscovery()
