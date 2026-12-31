# FIRECHRONOS — Comprehensive Data Truth & Scientific Provenance Audit

**Document Version:** 1.0.0  
**Audit Date:** 29 November 2026  
**Auditor:** Principal Product Architect & Scientific Data Engineer  
**Purpose:** Pre-semi-final comprehensive audit of all data, sensor pipelines, regional claims, model artifacts, and UI metrics in the FIRECHRONOS repository to establish scientific truth, eliminate false claims, and anchor all future improvements in verifiable NASA FIRMS evidence.

---

## Executive Summary

FIRECHRONOS was conceived for the NASA Space Apps Challenge 2026. Across the repository, documentation, backend, and frontend, significant discrepancies exist between early hackathon prototypes (Stage 1: India-only VIIRS NOAA-20) and subsequent pan-Asian expansions (Stage 2: Pan-Asia multi-sensor). 

This audit resolves every conflicting claim in the repository by inspecting raw CSV archives, database records, Python scripts, serialized models, and frontend code.

### Summary of Core Truths
1. **Total Authentic NASA Observations:** Exactly **20,935,359 rows** exist in `data/raw/` across 3 satellite sensor configurations (MODIS C6.1, VIIRS NOAA-20, VIIRS NOAA-21) spanning 2020-01-01 to 2026-11-13.
2. **Origin of the "4,290,395" number:** This was the row count of an earlier, India-only download (`fire_archive_J1V-C2_845119.csv` + `fire_nrt_J1V-C2_845119.csv`) containing only VIIRS NOAA-20 observations.
3. **Sensor Ingestion Status:** Raw files for MODIS C6.1, VIIRS NOAA-20, and VIIRS NOAA-21 **do exist** on disk. However, the serving backend (`backend/main.py`) retained legacy code that reported MODIS as "not yet directly ingested" and computed MODIS counts using a synthetic `count / 3.8` divisor.
4. **Regional Fire Numbers (China, Pakistan, Iran, Malaysia, etc.):** In the current backend, these values are **100% synthetic**. They were produced by multiplying the single Pan-Asian daily calendar by hardcoded `COUNTRY_FACTORS` (e.g., India = 41.9%, China = 35.2%, Pakistan = 8.0%) and monthly multipliers.
5. **Model Evaluation Metrics:** The verified model performance from `models/evaluation_report.json` on the 494-day out-of-time test set (2025-07-01 to 2026-11-06) is:
   - Regression: 1-day MAE = **1.5026**, RMSE = **3.3373**, $R^2$ = **0.953** (95.3%); 3-day MAE = **2.3301**, $R^2$ = **0.8918**; 7-day MAE = **2.5891**, $R^2$ = **0.857**.
   - Classification (elevated activity): ROC-AUC = **0.8681**; at threshold 0.50, Precision = **65.52%**, Recall = **30.65%**; at threshold 0.65, Precision = **88.89%**, Recall = **25.81%**.
   - Claims in the README/UI of "100.0% precision" or "65.5%–92.3% precision" are **unsupported** by the official evaluation artifact.
6. **Public Preview Health:** The preview URL `https://cosmos-v2--7xi9okcb.preview.emergentagent.com` is currently **failing with HTTP 502 Bad Gateway**.
7. **Frontend Fallbacks:** `frontend/src/api.ts` silently falls back to local static JSON imports on network error, generating synthetic data while maintaining a deceptive "LIVE" / "Tri-Satellite Array ONLINE" badge in the UI.

---

## 1. Raw NASA FIRMS Inventory & File-Level Audit

The following table documents every raw CSV file present in `data/raw/`, verified by direct row counts, header inspection, and acquisition date ranges:

| Filename | Product / Sensor | Satellite | FIRMS Req ID | Type | File Size | Actual Row Count | Verified Date Range | Spatial Bounding Box (Lat, Lon) |
|---|---|---|---|---|---|---|---|---|
| `fire_archive_J1V-C2_845119.csv` | VIIRS 375m (VNP14IMGTDL) | NOAA-20 (JPSS-1) | 845119 | Archive (Standard) | 324.25 MB | 4,236,541 | 2020-01-01 to 2026-05-23 | Lat [10.10, 30.75], Lon [71.85, 95.39] (India) |
| `fire_nrt_J1V-C2_845119.csv` | VIIRS 375m NRT | NOAA-20 (JPSS-1) | 845119 | NRT | 4.28 MB | 53,854 | 2026-08-01 to 2026-08-01 | Lat [10.96, 10.96], Lon [79.74, 79.74] (India) |
| **Subtotal (India-Only Legacy)** | **VIIRS NOAA-20** | | **845119** | | **328.53 MB** | **4,290,395** | **2020-01-01 to 2026-08-01** | **India Subcontinent** |
| `fire_archive_M-C61_847193.csv` | MODIS C6.1 (MOD14/MYD14) | Terra & Aqua | 847193 | Archive (Standard) | 151.33 MB | 2,014,667 | 2020-01-01 to 2026-06-12 | Lat [12.79, 40.15], Lon [67.89, 109.57] (Pan-Asia) |
| `fire_nrt_M-C61_847193.csv` | MODIS C6.1 NRT | Terra & Aqua | 847193 | NRT | 1.84 MB | 22,574 | 2026-09-01 to 2026-09-01 | Lat [27.50, 27.50], Lon [52.65, 52.65] (Pan-Asia) |
| **Subtotal (MODIS C6.1)** | **MODIS Terra/Aqua** | | **847193** | | **153.17 MB** | **2,037,241** | **2020-01-01 to 2026-09-01** | **Pan-Asia AOI** |
| `fire_archive_J1V-C2_847194.csv` | VIIRS 375m (VNP14IMGTDL) | NOAA-20 (JPSS-1) | 847194 | Archive (Standard) | 950.35 MB | 12,370,249 | 2020-01-01 to 2026-06-06 | Lat [5.22, 37.50], Lon [53.15, 108.14] (Pan-Asia) |
| `fire_nrt_J1V-C2_847194.csv` | VIIRS 375m NRT | NOAA-20 (JPSS-1) | 847194 | NRT | 12.41 MB | 155,975 | 2026-08-01 to 2026-10-22 | Lat [4.89, 28.40], Lon [96.99, 97.56] (Pan-Asia) |
| **Subtotal (VIIRS NOAA-20)** | **VIIRS NOAA-20** | | **847194** | | **962.76 MB** | **12,526,224** | **2020-01-01 to 2026-10-22** | **Pan-Asia AOI** |
| `fire_archive_J2V-C2_847195.csv` | VIIRS 375m (VJ114IMGTDL) | NOAA-21 (JPSS-2) | 847195 | Archive (Standard) | 478.29 MB | 6,224,284 | 2023-03-01 to 2026-07-07 | Lat [9.80, 39.51], Lon [52.17, 108.38] (Pan-Asia) |
| `fire_nrt_J2V-C2_847195.csv` | VIIRS 375m NRT | NOAA-21 (JPSS-2) | 847195 | NRT | 11.74 MB | 147,610 | 2026-08-01 to 2026-10-24 | Lat [10.38, 23.58], Lon [78.85, 108.36] (Pan-Asia) |
| **Subtotal (VIIRS NOAA-21)** | **VIIRS NOAA-21** | | **847195** | | **490.03 MB** | **6,371,894** | **2023-03-01 to 2026-10-24** | **Pan-Asia AOI** |
| **GRAND TOTAL (Pan-Asia Multi-Sensor)** | **All 3 Sensor Systems** | | | | **1,605.96 MB** | **20,935,359** | **2020-01-01 to 2026-11-13** | **[52.1°E–109.9°E, 4.7°N–40.9°N]** |

### Reconciliation of Row Count Discrepancies
- **The 4,290,395 figure:** Exactly equals 4,236,541 + 53,854, representing only the India regional download from VIIRS NOAA-20 (FIRMS request 845119).
- **The 20,935,359 figure:** Exactly equals 2,037,241 (MODIS) + 12,526,224 (VIIRS N20) + 6,371,894 (VIIRS N21), representing the complete Pan-Asian multi-sensor dataset across FIRMS requests 847193, 847194, and 847195.
- **Verdict:** Both figures are real, but they represent different geographic scopes. Stage 1 was India-only (4.29M). Stage 2 was Pan-Asia (20.9M).

---

## 2. Processed Analytical Artifacts Audit

An audit of `data/processed/` revealed:

| File | Size | Verification Finding |
|---|---|---|
| `asia_daily_calendar.json` | 1,598,203 bytes | 2,509 daily records (2020-01-01 to 2026-11-13). Hash: `9f2576...` |
| `india_daily_calendar.json` | 1,598,203 bytes | **Byte-identical copy of `asia_daily_calendar.json`** (Hash: `9f2576...`). Generated by `scripts/etl_asia_multisensor.py` lines 375-383. |
| `india_monthly_baseline.json` | 1,632 bytes | 12 monthly climatological means and standard deviations computed from the 2020–2025 multi-year record. |
| `india_grid_top_hotspots.json` | 158,025 bytes | Top 2,500 active 0.1° × 0.1° analytical grid cells across Asia, sorted by detection density. |
| `fire_events.db` | 12,369,920 bytes | SQLite database containing `daily_hotspots` table with **124,324 high-intensity rows** (FRP ≥ 150 MW or top daily events) with actual latitude, longitude, UTC acquisition time, satellite, instrument, confidence, FRP, brightness, and day/night flags. |
| `metadata.json` | 691 bytes | Records total authentic observations as 20,935,359, spatial bounding box `[52.1, 4.7, 109.9, 40.9]`, and scaling factor 6.91. |
| `ml_features.csv` | 2,384,515 bytes | 2,472 daily rows with 87 engineered astronomical, climatological, and multi-sensor lag features. |
| `forecast_7day.json` | 44,313 bytes | Generated forecast artifact anchored to `2026-11-06` for horizons `2026-11-07` to `2026-11-13`. |

---

## 3. Sensor Ingestion & Harmonization Reality Check

### The MODIS Ingestion Conflict
- **Source Data Status:** Real authentic MODIS C6.1 data (`2,037,241` rows) was downloaded from FIRMS and ingested by `scripts/etl_asia_multisensor.py`.
- **Backend Serving Disconnect:** In `backend/main.py`:
  - Lines 214-215 report: `"MODIS C6.1 not yet directly ingested - shown as calibrated equivalent"`.
  - Line 271 calculates MODIS counts as: `round(modis_info.get("count", 0) * 3.8)`.
  - Line 438 claims: `"Calibrated equivalent via Schroeder et al. 2014 ratio (VIIRS/3.8)"`.
  - Line 495 computes correlation between VIIRS and MODIS as $r=0.997$, which was a mathematical tautology because MODIS was derived from VIIRS!
- **Data Truth Resolution:** 
  - `scripts/etl_asia_multisensor.py` did aggregate real MODIS data into `daily_map[date_str]["modis_count"]`.
  - The backend was written prior to Stage 2 and never updated to read the actual MODIS fields (`modis_count`, `modis_frp_sum`) from the calendar JSON.
  - The backend must be updated to serve **actual observed MODIS counts** alongside actual VIIRS counts, and clearly distinguish between **direct MODIS observations** and **calibrated equivalent representations**.

### VIIRS NOAA-20 vs NOAA-21
- **Status:** Both satellites are present in `data/raw/` (NOAA-20 from 2020, NOAA-21 from 2023-03-01 launch/operational validation).
- **Data Truth Resolution:** NOAA-21 data begins in March 2023. The UI must explicitly present this timeline so judges understand why NOAA-21 has zero detections between 2020 and February 2023.

---

## 4. Regional Scaling Audit (Synthetic Country Factors)

### The Underlying Issue
In `backend/main.py`, lines 43–90 define:
```python
COUNTRY_FACTORS = {
    "asia": {"share": 1.0, ...},
    "india": {"share": 0.419, ...},
    "china": {"share": 0.352, ...},
    "pakistan": {"share": 0.080, ...},
    "iran": {"share": 0.058, ...},
    "afghanistan": {"share": 0.044, ...},
    "malaysia": {"share": 0.031, ...},
    "nepal_bhutan": {"share": 0.009, ...},
    "srilanka": {"share": 0.007, ...},
}
```
In `get_calendar()`:
```python
c_count = int(round(raw_c * factor * m_mult))
c_frp = round(raw_frp * factor * m_mult, 1)
```

### Scientific Evaluation
1. **India & Pan-Asia:** 
   - Pan-Asia is the direct spatial aggregation of the 20,935,359 detections within `[52.1°E–109.9°E, 4.7°N–40.9°N]`.
   - The Stage 1 India dataset has 4,290,395 authentic direct observations.
2. **Other Countries:**
   - China, Pakistan, Eastern Iran, Afghanistan, Malaysia, Nepal/Bhutan, and Sri Lanka fire numbers are **mathematically simulated estimates**, not direct spatial queries on country boundary polygons.
3. **Mandatory Scientific Correction:**
   - The UI must NOT present these derived country breakdowns as "direct national satellite observations".
   - They must be explicitly labeled: *"Derived analytical estimate based on regional climatological share — not direct boundary-clipped observation"*.
   - Where possible, direct spatial queries should be prioritized for primary operational zones (e.g., India and the Pan-Asian domain).

---

## 5. Predictive Model Metrics Audit

The model evaluation report at `models/evaluation_report.json` was generated via strict temporal holdout on 494 days (2025-07-01 to 2026-11-06).

### Verified Metrics vs False UI Claims

| Metric Area | Value in `models/evaluation_report.json` | Claim in Current UI / README | Audit Finding |
|---|---|---|---|
| **Regressor 1-Day $R^2$** | **0.953 (95.3%)** | "95.3% $R^2$ Fit" | **VERIFIED TRUE** |
| **Regressor 1-Day MAE** | **1.5026 HAI pts** | "±1.50 HAI" | **VERIFIED TRUE** |
| **Regressor 1-Day RMSE** | **3.3373** | Not displayed | **VERIFIED TRUE** |
| **Regressor 3-Day $R^2$** | **0.8918 (89.2%)** | Not displayed | **VERIFIED TRUE** |
| **Regressor 3-Day MAE** | **2.3301 HAI pts** | Not displayed | **VERIFIED TRUE** |
| **Regressor 7-Day $R^2$** | **0.8570 (85.7%)** | Not displayed | **VERIFIED TRUE** |
| **Regressor 7-Day MAE** | **2.5891 HAI pts** | Not displayed | **VERIFIED TRUE** |
| **Classifier ROC-AUC** | **0.8681** | "0.868 ROC-AUC" | **VERIFIED TRUE** |
| **Classifier Precision (T=0.50)** | **0.6552 (65.5%)** | "65.5%–92.3%" | **PARTIALLY MISLEADING** (65.5% is true; 92.3% does not exist in the report) |
| **Classifier Recall (T=0.50)** | **0.3065 (30.7%)** | Not displayed | **HIDDEN LIMITATION** (Must be transparently disclosed) |
| **Classifier Precision (T=0.65)** | **0.8889 (88.9%)** | Claimed as "100.0% at T=0.70" | **FALSE / UNSUPPORTED** (Highest evaluated threshold in report is 0.65 with 88.9% precision) |
| **Holdout Accuracy** | **0.8927 (89.3%)** | "90.3% overall accuracy" | **SLIGHT DISCREPANCY** (Actual holdout accuracy is 89.3%, 441/494 days) |

### Spatial Corridor Predictions
In `frontend/src/data/forecast_7day.json`, corridors such as "Indo-Gangetic Residue Plains (44.0%)" and "China Yangtze & Southern Basin (23.0%)" are **static analytical templates with pre-selected sample coordinates**, not dynamically predicted perimeters.
- **Correction:** Must be labeled as *"Candidate High-Activity Regional Zones"* and never as *"Predicted Fire Perimeters"* or *"Wildfire Spread Paths"*.

---

## 6. Public Preview & API Health Audit

### Test Results on Public Preview URL
A network probe of `https://cosmos-v2--7xi9okcb.preview.emergentagent.com` conducted on 29 November 2026 yielded:
- `GET /` -> **HTTP 502 Bad Gateway**
- `GET /api/health` -> **HTTP 502 Bad Gateway**
- `GET /api/regions` -> **HTTP 502 Bad Gateway**
- `GET /api/meta/sources` -> **HTTP 502 Bad Gateway**
- `GET /api/regions/india/calendar` -> **HTTP 502 Bad Gateway**

### Diagnosis
The container or proxy backing `cosmos-v2--7xi9okcb.preview.emergentagent.com` is completely down or failing to bind to port 8000/3000. 
- In Phase 1 and 2, local development verification and automated smoke tests must run against the local backend (`localhost:8000`) and Vite dev server (`localhost:5173`), followed by fixing the serverless entrypoint (`api/index.py`) and deployment configuration to restore public preview availability.

---

## 7. Frontend Fallback & Honest Failure Audit

### Discovered Behavior in `frontend/src/api.ts`
When the backend API fails or is unreachable:
1. `fetchCalendar()` catches the error, issues a console warning, and falls back to bundling and processing `src/data/india_daily_calendar.json` in the browser, multiplying values by synthetic country factors.
2. `fetchDayDetail()` catches the error and fabricates fake hotspot counts (`Math.round(total * 0.72)` for VIIRS and `Math.round(total * 0.28)` for MODIS).
3. The UI continues to display `Tri-Satellite Array ONLINE` and `LIVE` telemetry indicators.

### Required Resolution
1. **Eliminate silent fallback.** If an API call fails, the UI must show an honest error state or an explicit **"Demo Fixture Mode"** banner explaining that live backend connectivity is unavailable.
2. **Distinct System States:**
   - `LIVE`: Verified fresh data from API
   - `LAST_KNOWN`: Cached data from previous successful fetch
   - `STALE`: Data timestamp exceeds freshness window (> 24 hours without update)
   - `DEMO_FIXTURE`: Offline demonstration dataset with explicit date anchor
   - `UNAVAILABLE`: Error or missing coverage

---

## 8. Summary of Truth Directives for Implementation

| Feature / Domain | Old Misleading Behavior | New Scientifically Honest Truth Standard |
|---|---|---|
| **Satellite Array Status** | "Tri-Satellite Array ONLINE" | Actual ingestion status per sensor: MODIS (Archived 2020–2026), VIIRS N20 (Archived 2020–2026), VIIRS N21 (Operational from Mar 2023). |
| **Observation Counts** | Mixing 4.29M and 20.9M without context | Clarified: 4.29M = India VIIRS N20; 20.93M = Pan-Asia (MODIS + N20 + N21). |
| **Country Breakdown** | Presenting synthetic factors as direct observations | Explicitly labeled as *"Derived analytical share estimate"* unless directly queried. |
| **Prediction Language** | "Predictive Wildfire Intelligence", "Fire Spread" | "Predictive Fire-Activity Outlook", "Candidate Activity Zones". |
| **Forecast Model Metrics** | "100.0% precision at T=0.70", "92.3% precision" | Report verified metrics from evaluation artifact: 65.5% at T=0.50, 88.9% at T=0.65, ROC-AUC 0.8681, $R^2 = 0.953$. Transparently document recall tradeoffs. |
| **API Errors** | Silent fallback to fake local data | Honest failure states: error badges, fallback disclosure, and actionable retry. |
