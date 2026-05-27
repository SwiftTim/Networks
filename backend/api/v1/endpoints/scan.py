"""Scanner API endpoints."""
from fastapi import APIRouter, BackgroundTasks
from pydantic import BaseModel
import subprocess, asyncio

router = APIRouter()


class ScanRequest(BaseModel):
    target: str = "192.168.1.0/24"
    ports: str = "22,80,443,8080,8443"
    mode: str = "fast"   # fast | full | stealth


@router.post("/nmap")
async def run_nmap_scan(req: ScanRequest, background_tasks: BackgroundTasks):
    """Trigger an Nmap scan in the background."""
    background_tasks.add_task(_do_nmap, req.target, req.ports, req.mode)
    return {"status": "scan_started", "target": req.target}


async def _do_nmap(target: str, ports: str, mode: str):
    from backend.core.websocket_manager import ws_manager
    flags = ["-T4", "--open"]
    if mode == "full":
        flags += ["-sV", "-O"]
    elif mode == "stealth":
        flags = ["-sS", "-T2"]

    try:
        result = subprocess.run(
            ["nmap", *flags, "-p", ports, "--host-timeout", "30s", target],
            capture_output=True, text=True, timeout=120
        )
        await ws_manager.broadcast("scan:result", {
            "target": target,
            "output": result.stdout[-4000:],
        })
    except Exception as e:
        await ws_manager.broadcast("scan:error", {"error": str(e)})


@router.get("/arp")
async def run_arp_scan():
    """Run arp-scan on local network."""
    loop = asyncio.get_event_loop()
    result = await loop.run_in_executor(None, _do_arp_scan)
    return {"devices": result}


def _do_arp_scan():
    devices = []
    try:
        result = subprocess.run(
            ["arp-scan", "--localnet", "--retry=2"],
            capture_output=True, text=True, timeout=30
        )
        for line in result.stdout.strip().split("\n"):
            parts = line.split("\t")
            if len(parts) >= 2:
                devices.append({
                    "ip": parts[0].strip(),
                    "mac": parts[1].strip() if len(parts) > 1 else "",
                    "vendor": parts[2].strip() if len(parts) > 2 else "",
                })
    except Exception as e:
        return [{"error": str(e)}]
    return devices
