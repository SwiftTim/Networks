from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from backend.services.intelligence import DigitalTwin
from backend.services.discovery_service import discovery_service

router = APIRouter()
twin_engine = DigitalTwin(discovery_service)

class SimulationRequest(BaseModel):
    node_id: str

@router.post("/simulate")
async def run_simulation(req: SimulationRequest):
    """Phase 6: Run a failure simulation on the Digital Twin."""
    try:
        report = twin_engine.simulate_failure(req.node_id)
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/state")
async def get_twin_state():
    """Return the current logical state of the network twin."""
    topo = discovery_service.get_topology() or {}
    return {
        "status": "synchronized",
        "last_sync": topo.get("timestamp"),
        "active_simulations": len(twin_engine.active_simulations)
    }
