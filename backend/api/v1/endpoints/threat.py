"""Threat Intelligence API endpoints."""
from fastapi import APIRouter
import requests, os

router = APIRouter()

ABUSEIPDB_KEY = os.getenv("ABUSEIPDB_API_KEY", "")


@router.get("/{ip}")
async def check_threat(ip: str):
    """Check an IP against AbuseIPDB threat feed."""
    if not ABUSEIPDB_KEY:
        # Fallback: basic geo lookup
        try:
            r = requests.get(f"http://ip-api.com/json/{ip}?fields=66846719", timeout=5)
            data = r.json() if r.ok else {}
            return {"ip": ip, "source": "ip-api", "data": data, "abuse_score": None}
        except Exception:
            return {"ip": ip, "error": "No threat API key configured"}

    headers = {"Key": ABUSEIPDB_KEY, "Accept": "application/json"}
    params = {"ipAddress": ip, "maxAgeInDays": 30, "verbose": True}
    try:
        r = requests.get(
            "https://api.abuseipdb.com/api/v2/check",
            headers=headers, params=params, timeout=5
        )
        return r.json()
    except Exception as e:
        return {"ip": ip, "error": str(e)}
