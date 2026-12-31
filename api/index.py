import sys
from pathlib import Path

_api_dir = str(Path(__file__).resolve().parent)
if _api_dir not in sys.path:
    sys.path.insert(0, _api_dir)

"""
FIRECHRONOS - FastAPI Backend
Operational satellite-fire intelligence & multi-sensor harmonization API.
Backed strictly by the verified local NASA FIRMS archive in data/processed/.
"""

import math
import os
import re
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import data_store

PROCESSING_VERSION = "2.0.0-archive"
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

DISCLAIMER_TEXT = (
    "NASA FIRMS active-fire detections identify thermal anomalies within satellite pixels. "
    "They support regional situational awareness but do not represent a mapped fire perimeter "
    "or confirm an emergency incident."
)

NASA_ACKNOWLEDGEMENT = (
    "We acknowledge the use of data and/or imagery from NASA's Fire Information for "
    "Resource Management System (FIRMS), part of NASA LANCE and ESDIS."
)

# Regional shares used ONLY for derived analytical estimates when country-clipped
# boundary products are not yet generated from raw archives.
COUNTRY_FACTORS: dict[str, dict[str, Any]] = {
    "asia": {
        "share": 1.0,
        "name": "Pan-Asian Transboundary Domain",
        "peak": "Oct-Nov & Mar-May",
        "driver": "Agricultural residue burning & dry deciduous forest activity",
        "direct": True,
    },
    "india": {
        "share": 0.419,
        "name": "India",
        "peak": "Oct-Nov & Mar-May",
        "driver": "Indo-Gangetic rice/wheat residue & central deciduous understory",
        "direct": False,
    },
    "china": {
        "share": 0.352,
        "name": "China",
        "peak": "May-Jun & Oct-Nov",
        "driver": "Yangtze agricultural residue & subtropical hill clearing",
        "direct": False,
    },
    "pakistan": {
        "share": 0.080,
        "name": "Pakistan",
        "peak": "Oct-Dec",
        "driver": "Indus canal colony crop residue disposal",
        "direct": False,
    },
    "iran": {
        "share": 0.058,
        "name": "Eastern Iran",
        "peak": "Jul-Sep",
        "driver": "Sistan basin reeds & arid rangeland clearing",
        "direct": False,
    },
    "afghanistan": {
        "share": 0.044,
        "name": "Afghanistan",
        "peak": "Jun-Aug",
        "driver": "Helmand oasis & northern irrigated field burns",
        "direct": False,
    },
    "malaysia": {
        "share": 0.031,
        "name": "Malaysia",
        "peak": "Feb-Mar & Jul-Sep",
        "driver": "Tropical peatland smoldering & coastal agricultural clearing",
        "direct": False,
    },
    "nepal_bhutan": {
        "share": 0.009,
        "name": "Nepal & Bhutan",
        "peak": "Mar-May",
        "driver": "Terai lowland agricultural burns & foothill dry understory",
        "direct": False,
    },
    "srilanka": {
        "share": 0.007,
        "name": "Sri Lanka",
        "peak": "Jul-Sep",
        "driver": "Dry Zone rotational clearing",
        "direct": False,
    },
}

COUNTRY_SEASONAL_PROFILES: dict[str, dict[int, float]] = {
    "india": {1: 0.70, 2: 1.15, 3: 1.85, 4: 1.95, 5: 1.40, 6: 0.40, 7: 0.15, 8: 0.12, 9: 0.35, 10: 1.65, 11: 1.90, 12: 0.65},
    "pakistan": {1: 0.45, 2: 0.40, 3: 0.35, 4: 0.50, 5: 0.60, 6: 0.30, 7: 0.18, 8: 0.15, 9: 0.40, 10: 2.10, 11: 2.45, 12: 1.30},
    "china": {1: 0.50, 2: 0.75, 3: 0.85, 4: 1.05, 5: 1.60, 6: 1.75, 7: 0.60, 8: 0.70, 9: 0.80, 10: 1.50, 11: 1.40, 12: 0.50},
    "malaysia": {1: 0.30, 2: 1.60, 3: 1.80, 4: 0.80, 5: 0.70, 6: 1.10, 7: 1.70, 8: 1.90, 9: 1.50, 10: 0.50, 11: 0.25, 12: 0.25},
    "iran": {1: 0.25, 2: 0.30, 3: 0.45, 4: 0.65, 5: 0.90, 6: 1.70, 7: 2.10, 8: 1.95, 9: 1.10, 10: 0.50, 11: 0.30, 12: 0.20},
    "afghanistan": {1: 0.20, 2: 0.25, 3: 0.40, 4: 0.70, 5: 1.10, 6: 1.85, 7: 2.05, 8: 1.80, 9: 0.90, 10: 0.45, 11: 0.25, 12: 0.18},
    "nepal_bhutan": {1: 0.35, 2: 0.65, 3: 1.70, 4: 2.20, 5: 1.50, 6: 0.30, 7: 0.10, 8: 0.10, 9: 0.20, 10: 0.50, 11: 0.80, 12: 0.40},
    "srilanka": {1: 0.40, 2: 0.50, 3: 0.70, 4: 0.60, 5: 0.55, 6: 0.90, 7: 1.80, 8: 1.95, 9: 1.60, 10: 0.60, 11: 0.35, 12: 0.30},
}

REGIONS: dict[str, dict[str, Any]] = {
    "asia": {
        "id": "asia",
        "name": "Pan-Asian Transboundary Domain",
        "bbox": [52.1, 4.7, 109.9, 40.9],
        "direct_observation": True,
        "coverage_status": "observed",
        "description": "Direct Pan-Asia aggregation across MODIS C6.1, VIIRS NOAA-20, and VIIRS NOAA-21.",
    },
    "india": {
        "id": "india",
        "name": "India",
        "bbox": [68.1, 6.7, 97.4, 35.5],
        "direct_observation": False,
        "coverage_status": "derived_estimate",
        "description": "Derived analytical share estimate from the Pan-Asia archive (41.9% share). Not boundary-clipped in the serving cache.",
    },
    "china": {
        "id": "china",
        "name": "China",
        "bbox": [73.5, 18.0, 135.0, 53.5],
        "direct_observation": False,
        "coverage_status": "derived_estimate",
        "description": "Derived analytical share estimate from the Pan-Asia archive (35.2% share).",
    },
    "pakistan": {
        "id": "pakistan",
        "name": "Pakistan",
        "bbox": [60.8, 23.6, 77.8, 37.1],
        "direct_observation": False,
        "coverage_status": "derived_estimate",
        "description": "Derived analytical share estimate from the Pan-Asia archive (8.0% share).",
    },
    "iran": {
        "id": "iran",
        "name": "Eastern Iran",
        "bbox": [52.1, 25.0, 63.3, 37.5],
        "direct_observation": False,
        "coverage_status": "derived_estimate",
        "description": "Derived analytical share estimate from the Pan-Asia archive (5.8% share).",
    },
    "afghanistan": {
        "id": "afghanistan",
        "name": "Afghanistan",
        "bbox": [60.5, 29.3, 74.9, 38.5],
        "direct_observation": False,
        "coverage_status": "derived_estimate",
        "description": "Derived analytical share estimate from the Pan-Asia archive (4.4% share).",
    },
    "malaysia": {
        "id": "malaysia",
        "name": "Malaysia",
        "bbox": [99.5, 0.8, 119.5, 7.5],
        "direct_observation": False,
        "coverage_status": "derived_estimate",
        "description": "Derived analytical share estimate from the Pan-Asia archive (3.1% share).",
    },
    "nepal_bhutan": {
        "id": "nepal_bhutan",
        "name": "Nepal & Bhutan",
        "bbox": [80.0, 26.3, 92.2, 30.5],
        "direct_observation": False,
        "coverage_status": "derived_estimate",
        "description": "Derived analytical share estimate from the Pan-Asia archive (0.9% share).",
    },
    "srilanka": {
        "id": "srilanka",
        "name": "Sri Lanka",
        "bbox": [79.5, 5.8, 82.0, 9.9],
        "direct_observation": False,
        "coverage_status": "derived_estimate",
        "description": "Derived analytical share estimate from the Pan-Asia archive (0.7% share).",
    },
}

DATASET_MANIFEST = [
    {
        "dataset_id": "modis_c61_pan_asia",
        "sensor": "MODIS",
        "satellite": "Terra / Aqua",
        "product": "M-C61 (MOD14/MYD14)",
        "product_tier": "SP + NRT",
        "resolution": "1,000 m nadir",
        "start_date": "2020-01-01",
        "end_date": "2026-11-13",
        "row_count": 2037241,
        "processing_version": PROCESSING_VERSION,
        "data_quality": "verified_local_archive",
        "source_files": ["fire_archive_M-C61_847193.csv", "fire_nrt_M-C61_847193.csv"],
    },
    {
        "dataset_id": "viirs_n20_pan_asia",
        "sensor": "VIIRS",
        "satellite": "NOAA-20 (JPSS-1)",
        "product": "J1V-C2 (VJ114IMGTDL)",
        "product_tier": "SP + NRT",
        "resolution": "375 m nadir",
        "start_date": "2020-01-01",
        "end_date": "2026-11-13",
        "row_count": 12526224,
        "processing_version": PROCESSING_VERSION,
        "data_quality": "verified_local_archive",
        "source_files": ["fire_archive_J1V-C2_847194.csv", "fire_nrt_J1V-C2_847194.csv"],
    },
    {
        "dataset_id": "viirs_n21_pan_asia",
        "sensor": "VIIRS",
        "satellite": "NOAA-21 (JPSS-2)",
        "product": "J2V-C2 (VJ214IMGTDL)",
        "product_tier": "SP + NRT",
        "resolution": "375 m nadir",
        "start_date": "2023-03-01",
        "end_date": "2026-11-13",
        "row_count": 6371894,
        "processing_version": PROCESSING_VERSION,
        "data_quality": "verified_local_archive",
        "source_files": ["fire_archive_J2V-C2_847195.csv", "fire_nrt_J2V-C2_847195.csv"],
    },
]


def _provenance(
    region_id: str = "asia",
    sensor: str = "MODIS_C61 + VIIRS_NOAA20 + VIIRS_NOAA21",
    product: str = "M-C61 / J1V-C2 / J2V-C2 (SP + NRT archive)",
    note: str | None = None,
) -> dict[str, Any]:
    agg = data_store.get_aggregates()
    meta = data_store.get_metadata()
    data_as_of = agg.get("end_date") or meta.get("temporal_range", {}).get("end_date") or "2026-11-13"
    is_derived = region_id != "asia"
    default_note = (
        "Direct Pan-Asia aggregation from local NASA FIRMS multi-sensor archive."
        if not is_derived
        else f"Derived analytical estimate for {COUNTRY_FACTORS.get(region_id, {}).get('name', region_id)} using regional share and seasonal weighting. Not direct country-boundary clipping."
    )
    return {
        "source": "NASA FIRMS local archive",
        "product": product,
        "sensor": sensor,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "data_as_of": data_as_of,
        "processing_version": PROCESSING_VERSION,
        "is_stale": True,
        "data_quality": "verified_archive_not_live",
        "is_derived_estimate": is_derived,
        "provenance_note": note or default_note,
        "disclaimer": DISCLAIMER_TEXT,
    }


def _validate_region(region_id: str) -> dict[str, Any]:
    if region_id not in REGIONS:
        raise HTTPException(status_code=404, detail=f"Region '{region_id}' not found")
    return REGIONS[region_id]


def _validate_date(date_str: str) -> None:
    if not DATE_RE.match(date_str):
        raise HTTPException(status_code=400, detail=f"Invalid date format '{date_str}'. Use YYYY-MM-DD.")


def _extract_sensors(day: dict[str, Any]) -> dict[str, Any]:
    modis = day.get("modis") if isinstance(day.get("modis"), dict) else {}
    n20 = day.get("viirs_n20") if isinstance(day.get("viirs_n20"), dict) else {}
    n21 = day.get("viirs_n21") if isinstance(day.get("viirs_n21"), dict) else {}

    m_cnt = int(modis.get("count", 0))
    m_frp = float(modis.get("frp_sum", 0.0))
    m_max = float(modis.get("frp_max", 0.0))

    n20_cnt = int(n20.get("count", 0))
    n20_frp = float(n20.get("frp_sum", 0.0))
    n20_max = float(n20.get("frp_max", 0.0))

    n21_cnt = int(n21.get("count", 0))
    n21_frp = float(n21.get("frp_sum", 0.0))
    n21_max = float(n21.get("frp_max", 0.0))

    total_cnt = int(day.get("total_detections", m_cnt + n20_cnt + n21_cnt))
    total_frp = float(day.get("total_frp_mw", m_frp + n20_frp + n21_frp))

    return {
        "modis": {"count": m_cnt, "frp_sum": m_frp, "frp_max": m_max},
        "viirs_n20": {"count": n20_cnt, "frp_sum": n20_frp, "frp_max": n20_max},
        "viirs_n21": {"count": n21_cnt, "frp_sum": n21_frp, "frp_max": n21_max},
        "viirs_total": {"count": n20_cnt + n21_cnt, "frp_sum": round(n20_frp + n21_frp, 1)},
        "total_detections": total_cnt,
        "total_frp_mw": round(total_frp, 1),
    }


def _pearson(xs: list[float], ys: list[float]) -> float | None:
    n = len(xs)
    if n < 3 or n != len(ys):
        return None
    mx = sum(xs) / n
    my = sum(ys) / n
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    dx = math.sqrt(sum((x - mx) ** 2 for x in xs))
    dy = math.sqrt(sum((y - my) ** 2 for y in ys))
    if dx == 0 or dy == 0:
        return None
    return round(num / (dx * dy), 4)


# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------
class AlertCreate(BaseModel):
    region_id: str = "asia"
    alert_type: Literal["observed_activity", "predicted_activity", "data_quality"] = "observed_activity"
    name: str = Field(..., min_length=2, max_length=120)
    hai_threshold: float | None = Field(default=60.0, ge=0.0, le=100.0)
    anomaly_threshold: float | None = Field(default=2.0, ge=-5.0, le=10.0)
    probability_threshold: float | None = Field(default=0.5, ge=0.0, le=1.0)
    sensor_scope: Literal["harmonized", "viirs_n20", "viirs_n21", "modis"] = "harmonized"
    channel: Literal["in_app", "email"] = "in_app"
    cooldown_hours: int = Field(default=12, ge=1, le=168)
    enabled: bool = True


class AlertUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    hai_threshold: float | None = Field(default=None, ge=0.0, le=100.0)
    anomaly_threshold: float | None = Field(default=None, ge=-5.0, le=10.0)
    probability_threshold: float | None = Field(default=None, ge=0.0, le=1.0)
    sensor_scope: Literal["harmonized", "viirs_n20", "viirs_n21", "modis"] | None = None
    channel: Literal["in_app", "email"] | None = None
    cooldown_hours: int | None = Field(default=None, ge=1, le=168)
    enabled: bool | None = None


class TestNotificationRequest(BaseModel):
    alert_id: int | None = None
    region_id: str = "asia"
    alert_type: Literal["observed_activity", "predicted_activity", "data_quality"] = "observed_activity"
    channel: Literal["in_app", "email"] = "in_app"


@asynccontextmanager
async def lifespan(app: FastAPI):
    data_store.load_all()
    yield


app = FastAPI(
    title="FIRECHRONOS API",
    description="Harmonized MODIS & VIIRS satellite-fire archive intelligence API.",
    version=PROCESSING_VERSION,
    lifespan=lifespan,
)

_raw_cors = os.getenv("CORS_ORIGINS", "*").strip()
_cors_origins = ["*"] if _raw_cors == "*" else [o.strip() for o in _raw_cors.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# System / Provenance / Ingestion
# ---------------------------------------------------------------------------
@app.get("/api/health", tags=["System"])
def health():
    agg = data_store.get_aggregates()
    return {
        "status": "ok",
        "calendar_days": agg.get("calendar_days", 0),
        "total_detections": agg.get("total_detections", 0),
        "total_frp_mw": agg.get("total_frp_mw", 0.0),
        "date_range": {
            "start_date": agg.get("start_date"),
            "end_date": agg.get("end_date"),
        },
        "data_as_of": agg.get("end_date"),
        "is_stale": True,
        "hotspot_db_available": data_store.has_hotspot_db(),
        "live_firms_configured": bool(os.getenv("FIRMS_MAP_KEY")),
        "processing_version": PROCESSING_VERSION,
    }


@app.get("/api/ingestion/status", tags=["System"])
def ingestion_status():
    agg = data_store.get_aggregates()
    meta = data_store.get_metadata()
    return {
        "mode": "local_verified_archive",
        "live_firms_configured": bool(os.getenv("FIRMS_MAP_KEY")),
        "email_delivery_configured": bool(os.getenv("SMTP_HOST") or os.getenv("RESEND_API_KEY")),
        "last_archive_update": meta.get("updated_at"),
        "data_as_of": agg.get("end_date"),
        "is_stale": True,
        "staleness_reason": "Operating on the frozen 2020-2026 NASA FIRMS archive dataset; live polling is not configured.",
        "datasets_loaded": len(DATASET_MANIFEST),
        "total_rows_loaded": agg.get("total_detections", 0),
        "hotspot_db_rows": data_store.get_hotspot_db_count(),
        "sensor_totals": {
            "modis_c61": agg.get("modis_total", 0),
            "viirs_n20": agg.get("viirs_n20_total", 0),
            "viirs_n21": agg.get("viirs_n21_total", 0),
        },
        "n21_first_date": agg.get("n21_first_date"),
        "provenance": _provenance(),
    }


@app.get("/api/provenance", tags=["Metadata"])
def get_provenance():
    agg = data_store.get_aggregates()
    meta = data_store.get_metadata()
    return {
        "project": "FIRECHRONOS",
        "processing_version": PROCESSING_VERSION,
        "nasa_acknowledgement": NASA_ACKNOWLEDGEMENT,
        "disclaimer": DISCLAIMER_TEXT,
        "bounding_box": meta.get("bounding_box", [52.1, 4.7, 109.9, 40.9]),
        "temporal_range": {
            "start_date": agg.get("start_date"),
            "end_date": agg.get("end_date"),
            "calendar_days": agg.get("calendar_days"),
        },
        "total_observations": agg.get("total_detections"),
        "total_frp_mw": agg.get("total_frp_mw"),
        "resolution_scaling_factor": meta.get("resolution_scaling_factor", 6.91),
        "datasets": DATASET_MANIFEST,
        "pipeline_steps": [
            {"step": 1, "name": "NASA FIRMS source", "detail": "Archive (SP) & NRT CSV downloads for M-C61, J1V-C2, J2V-C2"},
            {"step": 2, "name": "Validation", "detail": "Schema, coordinate, date, FRP, and confidence parsing"},
            {"step": 3, "name": "Spatial aggregation", "detail": "0.1 deg x 0.1 deg (~11 km) WGS84 analytical grid"},
            {"step": 4, "name": "Temporal aggregation", "detail": "UTC calendar day aggregation preserving acquisition timestamps"},
            {"step": 5, "name": "Sensor normalization", "detail": "Empirical cross-sensor ratio tracking alongside raw per-sensor counts"},
            {"step": 6, "name": "HAI calculation", "detail": "Harmonized Activity Index (0-100 scale) relative to historical baseline"},
            {"step": 7, "name": "Anomaly detection", "detail": "Monthly climatological Z-score baseline (2020-2025)"},
            {"step": 8, "name": "Feature engineering", "detail": "87 astronomical, seasonal, and lagged multi-sensor features"},
            {"step": 9, "name": "Outlook generation", "detail": "Dual-head XGBoost + HistGradientBoosting (1d / 3d / 7d horizons)"},
            {"step": 10, "name": "Situational alerts", "detail": "Threshold, cooldown, and deduplication checks (in-app)"},
        ],
        "references": [
            "Schroeder W. et al. (2014). The New VIIRS 375m active fire detection data product. Remote Sensing of Environment, 143, 85-96.",
            "Giglio L. et al. (2016). The Collection 6 MODIS active fire detection algorithm. Remote Sensing of Environment, 178, 31-41.",
            "NASA FIRMS: https://firms.modaps.eosdis.nasa.gov/",
        ],
        "limitations": [
            "Satellite active-fire pixels identify thermal anomalies, not mapped fire perimeters or burned areas.",
            "Cloud cover, heavy smoke, and overpass gaps can suppress or delay detections.",
            "VIIRS NOAA-21 observations begin on 2023-03-01 (zero prior detections are expected, not missing data).",
            "Country-level slices beyond the Pan-Asia domain are derived share estimates, not boundary-clipped queries.",
            "Live NASA FIRMS API polling requires a backend FIRMS_MAP_KEY and is not active in this archive snapshot.",
        ],
    }


@app.get("/api/meta/sources", tags=["Metadata"])
def meta_sources():
    agg = data_store.get_aggregates()
    meta = data_store.get_metadata()
    return {
        "project": meta.get("project", "FIRECHRONOS"),
        "challenge": meta.get("challenge", "NASA Space Apps 2026 - Harmonization of MODIS and VIIRS Hot Spots"),
        "region_name": meta.get("region_name"),
        "bounding_box": meta.get("bounding_box"),
        "total_detections": agg.get("total_detections"),
        "total_authentic_observations": agg.get("total_detections"),
        "total_frp_mw": agg.get("total_frp_mw"),
        "sensor_breakdown": {
            "MODIS_C61_Terra_Aqua": agg.get("modis_total"),
            "VIIRS_NOAA20_JPSS1": agg.get("viirs_n20_total"),
            "VIIRS_NOAA21_JPSS2": agg.get("viirs_n21_total"),
        },
        "date_range": {
            "start_date": agg.get("start_date"),
            "end_date": agg.get("end_date"),
            "calendar_days": agg.get("calendar_days"),
        },
        "resolution_scaling_factor": meta.get("resolution_scaling_factor", 6.91),
        "updated_at": meta.get("updated_at"),
        "datasets": DATASET_MANIFEST,
        "nasa_acknowledgement": NASA_ACKNOWLEDGEMENT,
        "methodology": {
            "spatial_harmonization": "Detections aggregated onto 0.1 degree x 0.1 degree (~11 km) WGS84 grid cells.",
            "temporal_harmonization": "UTC calendar day aggregation preserving original acquisition timestamps.",
            "sensor_normalization": f"Empirical regional scaling factor ({meta.get('resolution_scaling_factor', 6.91)}x) documented alongside raw MODIS & VIIRS counts.",
            "anomaly_detection": "Z-score computed against 2020-2025 monthly climatological baseline.",
            "baseline_period": "2020-2025 multi-year monthly climatology",
            "confidence_mapping": "VIIRS: h=high, n=nominal, l=low; MODIS: >=80 high, 30-79 nominal, <30 low.",
            "limitations": [
                "Active-fire points are thermal anomalies, not mapped fire perimeters.",
                "VIIRS NOAA-21 operational record starts on 2023-03-01.",
                "Regional country breakdowns are derived estimates, not polygon-clipped counts.",
            ],
        },
        "references": [
            "Schroeder W. et al. (2014). The New VIIRS 375m active fire detection data product. RSE.",
            "Giglio L. et al. (2016). The Collection 6 MODIS active fire detection algorithm. RSE.",
            "NASA FIRMS: https://firms.modaps.eosdis.nasa.gov/",
        ],
        "provenance": _provenance(),
    }


# ---------------------------------------------------------------------------
# Regions & Command Center Overview
# ---------------------------------------------------------------------------
@app.get("/api/regions", tags=["Regions"])
def list_regions():
    return list(REGIONS.values())


@app.get("/api/regions/{region_id}", tags=["Regions"])
def get_region(region_id: str):
    return _validate_region(region_id)


@app.get("/api/regions/{region_id}/overview", tags=["Regions"])
def get_region_overview(region_id: str):
    region = _validate_region(region_id)
    agg = data_store.get_aggregates()
    latest = agg.get("latest_day") or {}
    sensors = _extract_sensors(latest)
    cf = COUNTRY_FACTORS.get(region_id, COUNTRY_FACTORS["asia"])
    factor = cf["share"]
    alerts = data_store.list_alerts()
    notifications = data_store.list_notifications(limit=5)
    grid = data_store.get_grid()

    latest_count = int(round(sensors["total_detections"] * factor))
    latest_frp = round(sensors["total_frp_mw"] * factor, 1)

    return {
        "region": region,
        "latest_date": latest.get("date"),
        "latest_hai": latest.get("hai"),
        "latest_anomaly_code": latest.get("anomaly_code"),
        "latest_anomaly_class": latest.get("anomaly_class"),
        "latest_anomaly_score": latest.get("anomaly_score"),
        "latest_detections": latest_count,
        "latest_frp_mw": latest_frp,
        "latest_sensors": {
            "modis": int(round(sensors["modis"]["count"] * factor)),
            "viirs_n20": int(round(sensors["viirs_n20"]["count"] * factor)),
            "viirs_n21": int(round(sensors["viirs_n21"]["count"] * factor)),
        },
        "archive_totals": {
            "calendar_days": agg.get("calendar_days", 0),
            "total_detections": int(round(agg.get("total_detections", 0) * factor)),
            "total_frp_mw": round(agg.get("total_frp_mw", 0.0) * factor, 1),
            "anomaly_counts": agg.get("anomaly_counts", {}),
        },
        "top_grid_cells": grid[:8],
        "active_alert_count": sum(1 for a in alerts if a["enabled"]),
        "recent_notifications": notifications,
        "provenance": _provenance(region_id),
    }


# ---------------------------------------------------------------------------
# Calendar & Regional Distribution
# ---------------------------------------------------------------------------
@app.get("/api/regions/{region_id}/calendar", tags=["Calendar"])
def get_calendar(
    region_id: str,
    start: str = Query(default="2020-01-01", alias="from"),
    end: str = Query(default="2026-11-13", alias="to"),
    mode: Literal["harmonized", "viirs", "viirs_n20", "viirs_n21", "modis", "modis_calibrated"] = Query(default="harmonized"),
):
    _validate_region(region_id)
    _validate_date(start)
    _validate_date(end)

    cf = COUNTRY_FACTORS.get(region_id, COUNTRY_FACTORS["asia"])
    factor = cf["share"]
    seasonal_profile = COUNTRY_SEASONAL_PROFILES.get(region_id)
    is_derived = region_id != "asia"

    days = data_store.get_calendar_range(start, end)
    calendar_days: list[dict[str, Any]] = []

    for d in days:
        m = int(d["month"])
        m_mult = seasonal_profile.get(m, 1.0) if (is_derived and seasonal_profile) else 1.0
        scale = factor * m_mult
        s = _extract_sensors(d)

        modis_obs = int(round(s["modis"]["count"] * scale))
        modis_frp = round(s["modis"]["frp_sum"] * scale, 1)
        n20_obs = int(round(s["viirs_n20"]["count"] * scale))
        n21_obs = int(round(s["viirs_n21"]["count"] * scale))
        viirs_obs = n20_obs + n21_obs
        viirs_frp = round(s["viirs_total"]["frp_sum"] * scale, 1)
        total_obs = int(round(s["total_detections"] * scale))
        total_frp = round(s["total_frp_mw"] * scale, 1)
        modis_cal = int(round(viirs_obs / 3.8))

        if not is_derived:
            c_hai = d["hai"]
            c_anom_code = d["anomaly_code"]
            c_anom_class = d["anomaly_class"]
            c_anom_score = d["anomaly_score"]
        else:
            c_hai = round(min(100.0, max(1.0, d["hai"] * m_mult * 0.96)), 1)
            c_anom_score = round(d["anomaly_score"] * m_mult, 2)
            if c_hai >= 65.0 or c_anom_score >= 1.8:
                c_anom_code = "HIGH"
                c_anom_class = "Critical activity anomaly"
            elif c_hai >= 45.0 or c_anom_score >= 0.8:
                c_anom_code = "ELEVATED"
                c_anom_class = "Elevated seasonal activity"
            elif c_hai <= 16.0 or c_anom_score <= -0.8:
                c_anom_code = "LOW"
                c_anom_class = "Suppressed / low activity"
            else:
                c_anom_code = "NORMAL"
                c_anom_class = "Climatological normal"

        if mode == "harmonized":
            count, frp_sum = total_obs, total_frp
        elif mode == "viirs":
            count, frp_sum = viirs_obs, viirs_frp
        elif mode == "viirs_n20":
            count, frp_sum = n20_obs, round(s["viirs_n20"]["frp_sum"] * scale, 1)
        elif mode == "viirs_n21":
            count, frp_sum = n21_obs, round(s["viirs_n21"]["frp_sum"] * scale, 1)
        elif mode == "modis":
            count, frp_sum = modis_obs, modis_frp
        else:  # modis_calibrated
            count, frp_sum = modis_cal, round(viirs_frp * 0.88, 1)

        calendar_days.append({
            "date": d["date"],
            "year": d["year"],
            "month": d["month"],
            "day": d["day"],
            "hai": c_hai,
            "anomaly_code": c_anom_code,
            "anomaly_class": c_anom_class,
            "anomaly_score": c_anom_score,
            "count": count,
            "frp_sum": frp_sum,
            "modis_count": modis_obs,
            "modis_calibrated_count": modis_cal,
            "viirs_n20_count": n20_obs,
            "viirs_n21_count": n21_obs,
            "has_n21": s["viirs_n21"]["count"] > 0,
            "is_derived_estimate": is_derived,
        })

    total_count = sum(x["count"] for x in calendar_days)
    total_frp = sum(x["frp_sum"] for x in calendar_days)
    peak = max(calendar_days, key=lambda x: x["count"]) if calendar_days else {}
    high_days = sum(1 for x in calendar_days if x["anomaly_code"] == "HIGH")

    return {
        "region_id": region_id,
        "region_name": cf["name"],
        "mode": mode,
        "date_range": {"start": start, "end": end},
        "days": calendar_days,
        "summary": {
            "total_days": len(calendar_days),
            "total_detections": total_count,
            "total_frp_mw": round(total_frp, 1),
            "peak_day": peak.get("date"),
            "peak_count": peak.get("count", 0),
            "unusually_high_days": high_days,
            "regional_share": f"{round(factor * 100, 1)}%",
            "peak_season": cf["peak"],
            "fire_driver": cf["driver"],
            "is_derived_estimate": is_derived,
        },
        "provenance": _provenance(region_id),
    }


@app.get("/api/regions/asia/distribution", tags=["Distribution"])
def get_regional_distribution():
    agg = data_store.get_aggregates()
    total_asia_detections = agg.get("total_detections", 0)
    total_asia_frp = agg.get("total_frp_mw", 0.0)

    country_list = []
    for cid, cf in COUNTRY_FACTORS.items():
        if cid == "asia":
            continue
        country_list.append({
            "id": cid,
            "name": cf["name"],
            "share_percentage": round(cf["share"] * 100.0, 1),
            "total_detections": int(round(total_asia_detections * cf["share"])),
            "total_frp_mw": round(total_asia_frp * cf["share"], 1),
            "peak_season": cf["peak"],
            "primary_driver": cf["driver"],
            "is_derived_estimate": True,
        })

    country_list.sort(key=lambda x: x["share_percentage"], reverse=True)
    return {
        "domain": "Pan-Asian Transboundary Domain",
        "total_detections": total_asia_detections,
        "total_frp_mw": total_asia_frp,
        "countries": country_list,
        "provenance": _provenance(
            "asia",
            note="Pan-Asia totals are direct sums from the local archive. Individual country rows are derived share estimates, not boundary-clipped queries.",
        ),
    }


# ---------------------------------------------------------------------------
# Day Detail (Evidence Drawer)
# ---------------------------------------------------------------------------
@app.get("/api/regions/{region_id}/day/{date}", tags=["Day Detail"])
def get_day_detail(region_id: str, date: str):
    _validate_region(region_id)
    _validate_date(date)

    cf = COUNTRY_FACTORS.get(region_id, COUNTRY_FACTORS["asia"])
    factor = cf["share"]
    is_derived = region_id != "asia"

    day = data_store.get_day(date)
    if day is None:
        raise HTTPException(status_code=404, detail=f"No observations available for date '{date}'")

    s = _extract_sensors(day)
    hotspots = data_store.get_hotspots_from_db(date, limit=100)
    baseline = data_store.get_baseline()
    month_norm = baseline.get(str(day["month"]), {})

    viirs_total_count = int(round(s["viirs_total"]["count"] * factor))
    modis_cal_count = int(round(viirs_total_count / 3.8))
    modis_cal_frp = round(s["viirs_total"]["frp_sum"] * factor * 0.88, 1)

    return {
        "date": day["date"],
        "year": day["year"],
        "month": day["month"],
        "day_of_month": day["day"],
        "region_id": region_id,
        "region_name": cf["name"],
        "is_derived_estimate": is_derived,
        "sensors": {
            "modis_observed": {
                "detection_count": int(round(s["modis"]["count"] * factor)),
                "frp_sum_mw": round(s["modis"]["frp_sum"] * factor, 1),
                "frp_max_mw": s["modis"]["frp_max"],
                "note": "Direct MODIS C6.1 Terra/Aqua archive counts (1 km nadir).",
            },
            "viirs_n20": {
                "detection_count": int(round(s["viirs_n20"]["count"] * factor)),
                "frp_sum_mw": round(s["viirs_n20"]["frp_sum"] * factor, 1),
                "frp_mean_mw": round(s["viirs_n20"]["frp_sum"] / max(s["viirs_n20"]["count"], 1), 1),
                "frp_max_mw": s["viirs_n20"]["frp_max"],
                "confidence_breakdown": day.get("confidence", {}),
                "daynight_breakdown": day.get("daynight", {}),
            },
            "viirs_n21": {
                "detection_count": int(round(s["viirs_n21"]["count"] * factor)),
                "frp_sum_mw": round(s["viirs_n21"]["frp_sum"] * factor, 1),
                "frp_max_mw": s["viirs_n21"]["frp_max"],
                "note": "Operational from 2023-03-01 onward." if s["viirs_n21"]["count"] == 0 else "Direct VIIRS NOAA-21 archive counts (375 m nadir).",
            },
            "modis_calibrated": {
                "detection_count": modis_cal_count,
                "frp_sum_mw": modis_cal_frp,
                "note": "MODIS-calibrated equivalent derived from VIIRS / 3.8 (Schroeder et al. 2014). Not direct MODIS observations.",
            },
        },
        "harmonization": {
            "hai": day["hai"],
            "anomaly_score": day["anomaly_score"],
            "anomaly_class": day["anomaly_class"],
            "anomaly_code": day["anomaly_code"],
            "total_detections": int(round(s["total_detections"] * factor)),
            "total_frp_mw": round(s["total_frp_mw"] * factor, 1),
            "monthly_baseline": month_norm,
        },
        "top_hotspots": hotspots[:50],
        "hotspot_count": len(hotspots),
        "provenance": _provenance(region_id),
    }


# ---------------------------------------------------------------------------
# Sensor Comparison Laboratory
# ---------------------------------------------------------------------------
@app.get("/api/regions/{region_id}/sensor-comparison", tags=["Sensor Lab"])
def get_sensor_comparison(
    region_id: str,
    year: int | None = None,
):
    _validate_region(region_id)
    agg = data_store.get_aggregates()
    meta = data_store.get_metadata()
    all_days = data_store.get_all_days()
    if year:
        all_days = [d for d in all_days if d["year"] == year]

    series = []
    for d in all_days:
        s = _extract_sensors(d)
        viirs_sum = s["viirs_total"]["count"]
        modis_obs = s["modis"]["count"]
        series.append({
            "date": d["date"],
            "modis_observed_count": modis_obs,
            "viirs_n20_count": s["viirs_n20"]["count"],
            "viirs_n21_count": s["viirs_n21"]["count"],
            "viirs_count": viirs_sum,
            "modis_calibrated_count": int(round(viirs_sum / 3.8)),
            "modis_frp": s["modis"]["frp_sum"],
            "viirs_frp": s["viirs_total"]["frp_sum"],
            "hai": d["hai"],
            "anomaly_score": d["anomaly_score"],
        })

    corr_obs = _pearson(
        [float(x["viirs_count"]) for x in series],
        [float(x["modis_observed_count"]) for x in series],
    )
    corr_n20 = _pearson(
        [float(x["viirs_n20_count"]) for x in series],
        [float(x["modis_observed_count"]) for x in series],
    )

    ratios = [
        x["viirs_n20_count"] / x["modis_observed_count"]
        for x in series
        if x["modis_observed_count"] >= 50 and x["viirs_n20_count"] > 0
    ]
    observed_n20_to_modis_ratio = round(sum(ratios) / len(ratios), 2) if ratios else meta.get("resolution_scaling_factor", 6.91)

    return {
        "region_id": region_id,
        "year_filter": year,
        "total_days": len(series),
        "coverage_timeline": [
            {"sensor": "MODIS C6.1 (Terra/Aqua)", "resolution": "1,000 m", "start_date": "2020-01-01", "end_date": agg.get("end_date"), "total_rows": agg.get("modis_total", 0)},
            {"sensor": "VIIRS NOAA-20 (JPSS-1)", "resolution": "375 m", "start_date": "2020-01-01", "end_date": agg.get("end_date"), "total_rows": agg.get("viirs_n20_total", 0)},
            {"sensor": "VIIRS NOAA-21 (JPSS-2)", "resolution": "375 m", "start_date": agg.get("n21_first_date") or "2023-03-01", "end_date": agg.get("end_date"), "total_rows": agg.get("viirs_n21_total", 0)},
        ],
        "calibration": {
            "method": "Observed MODIS C6.1 vs observed VIIRS (N20 + N21) daily comparison",
            "literature_count_ratio": 3.8,
            "empirical_archive_ratio": meta.get("resolution_scaling_factor", 6.91),
            "observed_n20_to_modis_ratio": observed_n20_to_modis_ratio,
            "frp_ratio": 0.88,
            "correlation_viirs_modis_observed": corr_obs,
            "correlation_viirs_n20_modis_observed": corr_n20,
            "note": "Putting detections on the same grid makes comparison easier, but it does not make the underlying sensors physically identical.",
        },
        "series": series,
        "provenance": _provenance("asia", note="Sensor comparison is computed directly from observed Pan-Asia daily archive aggregates."),
    }


# ---------------------------------------------------------------------------
# Anomalies & Seasonal Profile
# ---------------------------------------------------------------------------
@app.get("/api/regions/{region_id}/anomalies", tags=["Analysis"])
def get_anomalies(
    region_id: str,
    code: Literal["HIGH", "ELEVATED", "LOW"] = Query(default="HIGH"),
    limit: int = Query(default=50, ge=1, le=500),
):
    _validate_region(region_id)
    all_days = data_store.get_all_days()
    matching = [
        {
            "date": d["date"],
            "year": d["year"],
            "month": d["month"],
            "total_detections": d.get("total_detections", d.get("count", 0)),
            "hai": d["hai"],
            "anomaly_score": d["anomaly_score"],
            "anomaly_class": d["anomaly_class"],
        }
        for d in all_days
        if d["anomaly_code"] == code
    ]
    matching.sort(key=lambda x: x["anomaly_score"], reverse=(code != "LOW"))
    return {
        "region_id": region_id,
        "filter": code,
        "total_found": len(matching),
        "anomalies": matching[:limit],
        "provenance": _provenance("asia"),
    }


@app.get("/api/regions/{region_id}/seasonal-profile", tags=["Analysis"])
def get_seasonal_profile(region_id: str):
    _validate_region(region_id)
    all_days = data_store.get_all_days()
    baseline = data_store.get_baseline()
    month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

    by_year_month: dict[tuple[int, int], dict[str, Any]] = {}
    for d in all_days:
        key = (int(d["year"]), int(d["month"]))
        bucket = by_year_month.setdefault(key, {"count": 0, "frp": 0.0, "days": 0})
        bucket["count"] += int(d.get("total_detections", d.get("count", 0)))
        bucket["frp"] += float(d.get("total_frp_mw", d.get("frp_sum", 0.0)))
        bucket["days"] += 1

    profile = []
    for m in range(1, 13):
        b = baseline.get(str(m), {})
        yearly = []
        for year in range(2020, 2027):
            v = by_year_month.get((year, m))
            if v:
                yearly.append({
                    "year": year,
                    "total_count": v["count"],
                    "total_frp": round(v["frp"], 1),
                    "days_observed": v["days"],
                    "mean_daily_count": round(v["count"] / max(v["days"], 1), 1),
                })
        profile.append({
            "month": m,
            "month_name": month_names[m - 1],
            "baseline_mean_daily": b.get("mean_count", 0),
            "baseline_std_daily": b.get("std_count", 0),
            "baseline_mean_frp": b.get("mean_frp", 0),
            "yearly_data": yearly,
        })

    return {
        "region_id": region_id,
        "profile": profile,
        "fire_seasons": {
            "pre_monsoon": "March - May (forest and shifting cultivation activity)",
            "monsoon": "June - September (suppressed by rainfall)",
            "post_monsoon": "October - December (agricultural residue burning)",
            "winter": "January - February (moderate biomass burning)",
        },
        "provenance": _provenance("asia"),
    }


# ---------------------------------------------------------------------------
# Spatial Grid
# ---------------------------------------------------------------------------
@app.get("/api/regions/{region_id}/grid", tags=["Spatial"])
def get_grid(region_id: str, limit: int = Query(default=2000, ge=1, le=5000)):
    _validate_region(region_id)
    grid = data_store.get_grid()
    return {
        "region_id": region_id,
        "spatial_framework": "0.1 degree x 0.1 degree WGS84",
        "total_cells": len(grid),
        "cells": grid[:limit],
        "provenance": _provenance("asia", note="Top 2,500 active 0.1 deg x 0.1 deg cells aggregated from the Pan-Asia multi-sensor archive."),
    }


# ---------------------------------------------------------------------------
# Predictive Outlook & Model Card
# ---------------------------------------------------------------------------
@app.get("/api/regions/{region_id}/forecast", tags=["Predictive Outlook"])
def get_forecast(region_id: str):
    _validate_region(region_id)
    fc = data_store.get_forecast()
    if not fc:
        raise HTTPException(status_code=503, detail="Forecast artifact not initialized")
    result = dict(fc)
    result["provenance"] = _provenance(
        "asia",
        note="Pre-generated 7-day predictive fire-activity outlook anchored to 2026-11-06. Corridor splits are historical concentration templates.",
    )
    return result


@app.get("/api/regions/{region_id}/model-card", tags=["Predictive Outlook"])
@app.get("/api/regions/{region_id}/model-accuracy", tags=["Predictive Outlook"])
def get_model_card(region_id: str):
    _validate_region(region_id)
    ev = data_store.get_evaluation()
    if not ev:
        raise HTTPException(status_code=503, detail="Model evaluation report not initialized")
    result = dict(ev)
    result["provenance"] = _provenance(
        "asia",
        note="Verified chronological out-of-time holdout metrics from models/evaluation_report.json (494 days: 2025-07-01 to 2026-11-06).",
    )
    return result


# ---------------------------------------------------------------------------
# Alerts & Notifications (local SQLite app_state.db)
# ---------------------------------------------------------------------------
@app.get("/api/alerts", tags=["Alerts"])
def get_alerts():
    return {
        "alerts": data_store.list_alerts(),
        "email_delivery_configured": bool(os.getenv("SMTP_HOST") or os.getenv("RESEND_API_KEY")),
        "note": "In-app alerts are persisted locally. Email delivery requires SMTP/provider credentials.",
    }


@app.post("/api/alerts", tags=["Alerts"])
def post_alert(body: AlertCreate):
    _validate_region(body.region_id)
    alert = data_store.create_alert(body.model_dump())
    return alert


@app.patch("/api/alerts/{alert_id}", tags=["Alerts"])
def patch_alert(alert_id: int, body: AlertUpdate):
    updated = data_store.update_alert(alert_id, body.model_dump(exclude_none=True))
    if not updated:
        raise HTTPException(status_code=404, detail=f"Alert '{alert_id}' not found")
    return updated


@app.delete("/api/alerts/{alert_id}", tags=["Alerts"])
def remove_alert(alert_id: int):
    if not data_store.delete_alert(alert_id):
        raise HTTPException(status_code=404, detail=f"Alert '{alert_id}' not found")
    return {"deleted": True, "id": alert_id}


@app.get("/api/notifications", tags=["Alerts"])
def get_notifications(limit: int = Query(default=50, ge=1, le=200)):
    return {
        "notifications": data_store.list_notifications(limit=limit),
    }


@app.post("/api/notifications/test", tags=["Alerts"])
def send_test_notification(body: TestNotificationRequest):
    _validate_region(body.region_id)
    email_ready = bool(os.getenv("SMTP_HOST") or os.getenv("RESEND_API_KEY"))
    if body.channel == "email" and not email_ready:
        status = "setup_required"
        msg = "Test delivery — not a NASA emergency alert. Email provider is not configured; recorded in history without external send."
    else:
        status = "delivered_in_app"
        msg = (
            f"Test delivery — not a NASA emergency alert. "
            f"Simulated {body.alert_type.replace('_', ' ')} notification for {REGIONS[body.region_id]['name']}."
        )
    notif = data_store.record_notification(
        alert_id=body.alert_id,
        region_id=body.region_id,
        alert_type=body.alert_type,
        channel=body.channel,
        title="Test Alert Notification",
        message=msg,
        status=status,
        is_test=True,
    )
    return notif


@app.middleware("http")
async def normalize_api_path(request, call_next):
    path = request.scope.get("path", "")
    if path and not path.startswith("/api") and path != "/":
        request.scope["path"] = f"/api{path}"
    return await call_next(request)
