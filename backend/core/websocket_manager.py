"""
NetVision AI — WebSocket Manager
Handles all connected clients and event broadcasting.
"""
from __future__ import annotations
import asyncio
import json
from typing import Dict, Set
from fastapi import WebSocket
from loguru import logger


class WebSocketManager:
    def __init__(self):
        self.active_connections: Set[WebSocket] = set()
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        async with self._lock:
            self.active_connections.add(websocket)
        logger.info(f"WS client connected. Total: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        self.active_connections.discard(websocket)
        logger.info(f"WS client disconnected. Total: {len(self.active_connections)}")

    async def broadcast(self, event: str, data: dict):
        """Broadcast an event to all connected clients."""
        message = json.dumps({"event": event, "data": data})
        dead = set()
        for ws in list(self.active_connections):
            try:
                await ws.send_text(message)
            except Exception:
                dead.add(ws)
        for ws in dead:
            self.disconnect(ws)

    async def handle_message(self, websocket: WebSocket, raw: str):
        """Handle incoming client messages."""
        try:
            msg = json.loads(raw)
            event = msg.get("event")
            if event == "ping":
                await websocket.send_text(json.dumps({"event": "pong"}))
        except Exception as e:
            logger.warning(f"WS message error: {e}")


ws_manager = WebSocketManager()
