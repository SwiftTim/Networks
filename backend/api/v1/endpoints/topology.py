"""Topology API endpoints."""
from fastapi import APIRouter
from backend.services.discovery_service import discovery_service

router = APIRouter()


@router.get("")
async def get_topology():
    """Return current network topology graph (Cytoscape format)."""
    topo = discovery_service.get_topology()
    if not topo:
        # Trigger a fresh discovery
        await discovery_service.refresh_topology()
        topo = discovery_service.get_topology()
    return topo


@router.get("/interfaces")
async def get_interfaces():
    """Return all detected local network interfaces."""
    from backend.services.discovery_service import get_local_interfaces
    import asyncio
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, get_local_interfaces)


@router.get("/gateway")
async def get_gateway():
    from backend.services.discovery_service import get_default_gateway
    import asyncio
    loop = asyncio.get_event_loop()
    gw = await loop.run_in_executor(None, get_default_gateway)
    return {"gateway": gw}


@router.get("/traceroute/{host}")
async def get_traceroute(host: str = "8.8.8.8"):
    """Run traceroute to host and return hop list with geo data."""
    from backend.services.discovery_service import run_traceroute
    import asyncio
    loop = asyncio.get_event_loop()
    hops = await loop.run_in_executor(None, run_traceroute, host, 20)
    return {"host": host, "hops": hops}
