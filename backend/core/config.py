"""
NetVision AI — Configuration
"""
from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    APP_NAME: str = "NetVision AI"
    DEBUG: bool = True

    # Database
    DATABASE_URL: str = "sqlite+aiosqlite:///./netvision.db"
    REDIS_URL: str = "redis://localhost:6379"

    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
    ]

    # Discovery intervals (seconds)
    TOPOLOGY_REFRESH_INTERVAL: int = 30
    METRICS_INTERVAL: int = 3
    TRACEROUTE_INTERVAL: int = 60

    # Threat intel
    ABUSEIPDB_API_KEY: str = ""
    OTX_API_KEY: str = ""

    # AI
    ANOMALY_WINDOW_SIZE: int = 100
    ANOMALY_THRESHOLD: float = 0.7

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
