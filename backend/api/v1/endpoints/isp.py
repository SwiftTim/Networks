"""ISP / ASN information endpoint."""
from fastapi import APIRouter
from backend.services.discovery_service import get_public_ip_info
import asyncio

router = APIRouter()


@router.get("")
async def get_isp_info():
    """Return current public IP, ISP, ASN, and geo information."""
    loop = asyncio.get_event_loop()
    data = await loop.run_in_executor(None, get_public_ip_info)
    return data
