"""
NetVision AI — Passive Observation Engine
Sniffs ARP, DNS, and HTTP traffic to build delta updates without active scanning.
"""
from __future__ import annotations
import threading
from scapy.all import sniff, ARP, DNS, IP
from loguru import logger
from datetime import datetime

class PassiveSniffer:
    def __init__(self, ws_manager, discovery_service):
        self.ws_manager = ws_manager
        self.discovery_service = discovery_service
        self._thread = None
        self._stop_event = threading.Event()
        self.observed_metadata = {} # IP -> {last_seen, info}

    def start(self, interface: str = "eth0"):
        self._thread = threading.Thread(target=self._run, args=(interface,), daemon=True)
        self._thread.start()
        logger.info(f"Passive Sniffer started on {interface}")

    def _run(self, interface: str):
        try:
            sniff(iface=interface, prn=self._process_packet, store=0, stop_filter=lambda x: self._stop_event.is_set())
        except Exception as e:
            logger.error(f"Sniffer error: {e}")

    def _process_packet(self, pkt):
        # 1. ARP Discovery (Passive)
        if pkt.haslayer(ARP):
            ip = pkt[ARP].psrc
            mac = pkt[ARP].hwsrc
            if ip != "0.0.0.0":
                self._handle_discovery(ip, mac, "arp_announcement")

        # 2. DNS Inference (Hostname Mapping)
        if pkt.haslayer(DNS) and pkt[DNS].qr == 0: # Query
            try:
                qname = pkt[DNS].qd.qname.decode('utf-8').rstrip('.')
                src_ip = pkt[IP].src
                self.observed_metadata[src_ip] = {"last_dns": qname, "time": datetime.utcnow()}
            except: pass

    def _handle_discovery(self, ip: str, mac: str, source: str):
        # Notify discovery service of a new target if it's new
        # This will trigger a delta update (future phase)
        # For now, we update internal metadata
        self.observed_metadata[ip] = {"mac": mac, "last_seen": datetime.utcnow().isoformat()}
        # logger.debug(f"[Passive] Detected {ip} ({mac}) via {source}")

    def get_metadata(self, ip: str) -> dict:
        return self.observed_metadata.get(ip, {})

sniffer = None # Initialized in main.py
