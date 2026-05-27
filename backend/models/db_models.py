"""
NetVision AI — Database Models (SQLAlchemy)
"""
from sqlalchemy import Column, Integer, String, Float, DateTime, Text, func
from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    pass


class Device(Base):
    __tablename__ = "devices"
    id = Column(Integer, primary_key=True, index=True)
    ip = Column(String(45), unique=True, index=True)
    mac = Column(String(17))
    vendor = Column(String(128))
    hostname = Column(String(256))
    device_type = Column(String(64))
    os_guess = Column(String(128))
    open_ports = Column(Text)         # JSON array
    first_seen = Column(DateTime, server_default=func.now())
    last_seen = Column(DateTime, onupdate=func.now(), server_default=func.now())
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    is_gateway = Column(Integer, default=0)
    is_local = Column(Integer, default=1)


class Route(Base):
    __tablename__ = "routes"
    id = Column(Integer, primary_key=True, index=True)
    source_ip = Column(String(45))
    destination_ip = Column(String(45))
    latency_ms = Column(Float)
    hop_count = Column(Integer)
    timestamp = Column(DateTime, server_default=func.now())


class TracerouteHop(Base):
    __tablename__ = "traceroute_hops"
    id = Column(Integer, primary_key=True, index=True)
    trace_id = Column(String(64), index=True)
    hop_num = Column(Integer)
    ip = Column(String(45))
    hostname = Column(String(256))
    rtt_ms = Column(Float)
    asn = Column(String(32))
    org = Column(String(128))
    country = Column(String(64))
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    timestamp = Column(DateTime, server_default=func.now())


class TrafficMetric(Base):
    __tablename__ = "traffic_metrics"
    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, server_default=func.now(), index=True)
    interface = Column(String(32))
    bytes_sent = Column(Float)
    bytes_recv = Column(Float)
    packets_sent = Column(Float)
    packets_recv = Column(Float)
    latency_ms = Column(Float, nullable=True)
    jitter_ms = Column(Float, nullable=True)
    packet_loss_pct = Column(Float, nullable=True)


class Anomaly(Base):
    __tablename__ = "anomalies"
    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, server_default=func.now(), index=True)
    severity = Column(String(16))   # low / medium / high / critical
    description = Column(Text)
    affected_node = Column(String(45))
    score = Column(Float)
    category = Column(String(64))   # traffic / routing / security
    acknowledged = Column(Integer, default=0)
