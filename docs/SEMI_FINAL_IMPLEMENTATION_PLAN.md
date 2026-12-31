# FIRECHRONOS — NASA Space Apps Semi-Final Implementation Plan

**Product Vision:**  
*An operational satellite-fire intelligence system that helps emergency teams and researchers understand current active-fire activity, identify abnormal activity, review historical patterns, evaluate short-term predicted activity, configure alerts, and verify every result against NASA FIRMS evidence.*

**Central Narrative Arc:**  
`NASA satellite observations` → `sensor harmonization` → `historical anomaly detection` → `predictive fire-activity outlook` → `configurable situational alerts` → `transparent scientific evidence`.

**Document Status:** Approved Architectural Blueprint  
**Target Release:** 17 December 2026  
**Audience:** Product Architect, Full-Stack Engineers, ML Validation Engineers, UI/UX Designers, NASA Semi-Final Judges  

---

## 1. Architectural Baseline & Technical Constraints

### 1.1 Preserved Technology Stack
- **Frontend:** React 19, TypeScript 5.0+, Vite, Tailwind CSS 4.0, Leaflet 1.9+, Recharts 3.10+, Lucide Icons.
- **Backend:** FastAPI (Python 3.11+), Uvicorn, Pydantic v2 schemas.
- **Storage & Data Processing:** SQLite (`fire_events.db`), optimized analytical JSON caches (`data/processed/`), pandas/numpy ETL pipelines.
- **Machine Learning Runtime:** scikit-learn / XGBoost serialized pipelines (`models/artifacts/`), strict temporal holdout evaluation report (`models/evaluation_report.json`).

### 1.2 Engineering & Implementation Rules
1. **No Framework Rewrites:** Preserve the existing React + Vite + FastAPI foundation. Incremental, disciplined refactoring only.
2. **Strict TypeScript:** All frontend code under `frontend/src/` must remain strictly typed `.ts` or `.tsx`. Zero `.js` or `.jsx` permitted in `frontend/src/`.
3. **Zero Fake APIs & No Silent Fallbacks:** The application must never silently mask backend errors with local hardcoded fake data. If the backend fails or demo data is loaded, the UI must explicitly display a **"Demo Fixture Mode"** or **"Data Unavailable"** status.
4. **Credential & Secret Protection:** The NASA FIRMS `MAP_KEY` and third-party credentials must reside strictly on the backend via environment variables (`FIRMS_MAP_KEY`). Never expose keys to client bundles, API response payloads, or query strings.
5. **Universal Test Automation IDs:** Every interactive element and user-facing data card must carry a unique kebab-case `data-testid` (e.g., `data-testid="command-center-map"`, `data-testid="calendar-sensor-mode-select"`).
6. **Accessible & Motion-Aware UI:** Support `prefers-reduced-motion`, high-contrast WCAG 2.1 AA compliance, accessible keyboard focus rings, and screen-reader labels. Avoid excessive full-screen animations and purple AI gradients.

---

## 2. Product Architecture & 5-Area Navigation

Replace the legacy 6-tab menu (`Calendar`, `Forecast`, `Map`, `Sensor Lab`, `Trends`, `Data Center`) with 5 cohesive operational product areas. Account management and the Tactical/Research mode switch move to the top telemetry bar.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ TOP BAR: [Logo] FIRECHRONOS  [Region Selector]  [Tactical / Research]  [Data Freshness]  [User] │
├───────────────┬────────────────────────────────────────────────────────────────────────┤
│ NAVIGATION    │ 1. COMMAND CENTER (Default Operational View)                            │
│               │    - Real-time/latest map, active anomalies, priority zones, drawer     │
│               │ 2. HARMONIZED CALENDAR (Scientific Hero)                               │
│               │    - 2,503-day matrix, HAI/VIIRS/MODIS modes, Z-score filters, evidence │
│               │ 3. PREDICTIVE OUTLOOK (1d/3d/7d Horizons)                              │
│               │    - Regressed HAI, uncertainty intervals, anomaly probability, card   │
│               │ 4. EVIDENCE & SENSOR LAB (Harmonization Validation)                    │
│               │    - Resolution comparison, cross-sensor equations, empirical bias     │
│               │ 5. NASA DATA CENTER & ALERTS (Operational Intelligence)                │
│               │    - Ingestion provenance, FIRMS citation, subscription flow & alerts  │
└───────────────┴────────────────────────────────────────────────────────────────────────┘
```

### Module Mapping & Migration Strategy
- **Command Center:** Consolidates the former `GeospatialMap` with real-time situational summaries, active candidate zones, and quick alert entrypoints.
- **Harmonized Calendar:** Remains the central scientific hero. Refactored to support direct observed MODIS counts (from `data/raw/` M-C61) alongside VIIRS N20/N21 and calibrated equivalents.
- **Predictive Outlook:** Replaces `ForecastPanel`. Renamed from "Wildfire Forecast" to "Predictive Fire-Activity Outlook". Stripped of unsupported claims and anchored to verified metrics from `evaluation_report.json`.
- **Evidence & Sensor Lab:** Merges `SensorLab` and `HistoricalTrends` into a unified scientific validation laboratory explaining spatial resolution ratios and harmonization equations.
- **NASA Data Center & Alerts:** Merges the data provenance records with an operational Alert Management Engine supporting observed, predicted, and data-quality subscriptions.

---

## 3. Detailed Area Specifications

### Area 1: Command Center (Default Operational View)
- **Primary Questions Answered:** What thermal activity is occurring right now? Where is it concentrated? How fresh is the satellite pass? Is it statistically abnormal?
- **Layout & Components:**
  - `Top Operational Banner`: Real-time data freshness indicator (`LIVE`, `STALE`, `DEMO FIXTURE`), latest satellite ingestion timestamp, active anomaly count.
  - `Interactive Leaflet GIS Map`: Full-bleed tactical Leaflet map with dark cartography, rendering active 0.1° grid cells, candidate high-activity zones, and direct hotspot points.
  - `Layer Switcher`: Toggle MODIS (1km), VIIRS NOAA-20 (375m), VIIRS NOAA-21 (375m), Harmonized Grid, and Anomaly Clusters.
  - `Priority Activity Zones`: Ranked list of active burning corridors with regional shares and primary fire drivers.
  - `Evidence Drawer Trigger`: Clicking any grid cell or hotspot immediately opens the slide-over Evidence Drawer showing exact UTC timestamps, coordinates, satellite IDs, confidence levels, and FRP.
  - `Mandatory Science Disclaimer`: Visible on map footer: *"NASA FIRMS active-fire detections identify thermal anomalies within satellite pixels. They support regional situational awareness but do not represent a mapped fire perimeter or confirm an emergency incident."*

### Area 2: Harmonized Burning Activity Calendar (Scientific Hero)
- **Core Capability:** Interactive multi-year matrix covering all 2,503 calendar days (2020–2026).
- **Control Toolbar:**
  - `Sensor Mode Selector`: `[ Harmonized Activity Index (HAI) ] [ Raw VIIRS NOAA-20 ] [ Raw MODIS C6.1 ] [ Calibrated MODIS Equivalent ]`.
  - `Anomaly Filter`: `[ All Days ] [ Critical Anomaly (Z ≥ +2.0) ] [ Elevated (Z ≥ +1.0) ] [ Nominal ] [ Suppressed ]`.
  - `Temporal Navigator`: Multi-year selector (2020 through 2026) and month jump buttons.
- **Day Cell Semantics:**
  - Visual color tokens: thermal orange/red for critical anomalies, cyan for normal VIIRS passes, emerald for MODIS, muted slate for baseline.
  - Data completeness indicator: Dot icon indicating whether both VIIRS and MODIS had valid overpasses on that date.
- **Slide-Over Evidence Drawer:**
  - Complete daily breakdown: total detections, raw sensor counts, total FRP in MW, day/night pass ratio, satellite overpass times (UTC).
  - Top individual thermal hotspots table with coordinates, satellite name, confidence class, brightness temperature, and FRP.
  - Direct baseline comparison: daily value vs. the 2020–2025 monthly climatological normal ($\mu \pm 1\sigma$).

### Area 3: Predictive Fire-Activity Outlook
- **Core Capability:** 1-day, 3-day, and 7-day ahead regional activity outlook powered by the dual-head ensemble model.
- **Mandatory Scientific Framing:**
  - Title: *Predictive Fire-Activity Outlook* (strictly avoiding "wildfire spread prediction").
  - Target: Continuous daily Harmonized Activity Index (HAI 0–100) and probability of exceeding the historical anomaly threshold ($Z \ge +2.0$).
- **Visual Visualizations:**
  - `Dual Horizon Curve`: Historical 14-day observed trend leading into 1d, 3d, and 7d forecasted HAI.
  - `Uncertainty Envelope`: Visualized 90% confidence / prediction intervals.
  - `Seasonal Baseline Reference`: Superimposed monthly expected normal to indicate whether forecasted activity is seasonally expected or abnormal.
- **Embedded Model Card (Interactive Drawer or Tab):**
  - Architecture: Extreme Gradient Boosting + HistGradientBoosting ensemble.
  - Features: 87 astronomical, seasonal, and cross-sensor lag features.
  - Temporal Split: Train (2020-01-01 to 2025-06-30, 1,978 days); Holdout Test (2025-07-01 to 2026-11-06, 494 days).
  - Verified Metrics:
    - 1-day Horizon: MAE = 1.5026 HAI, RMSE = 3.3373, $R^2 = 0.953$.
    - 3-day Horizon: MAE = 2.3301 HAI, RMSE = 5.0600, $R^2 = 0.8918$.
    - 7-day Horizon: MAE = 2.5891 HAI, RMSE = 5.8122, $R^2 = 0.8570$.
    - Classification: ROC-AUC = 0.8681; Precision at T=0.50 is 65.52% (Recall 30.65%); Precision at T=0.65 is 88.89% (Recall 25.81%).
  - Known Model Limitations: Cloud cover attenuation, lack of real-time wind/fuel moisture data in the base satellite stream.

### Area 4: Evidence & Sensor Lab
- **Core Capability:** Transparent scientific demonstration of sensor harmonization and resolution discrepancy.
- **Educational Narrative:**
  - *"Putting detections on the same grid makes comparison easier, but it does not make the underlying sensors physically identical."*
- **Key Visualizations:**
  - `Resolution Comparison`: Graphic depicting a single 1,000m MODIS pixel ($1.00 	ext{ km}^2$) containing ~7.1 VIIRS 375m pixels ($0.14 	ext{ km}^2$), explaining why VIIRS detects small agricultural and understory burns missed by MODIS.
  - `Empirical Cross-Sensor Transfer`: Scatter plots of concurrent MODIS vs. VIIRS passes across identical 0.1° cells.
  - `Harmonization Formula`: Interactive math breakdown showing how count ratios ($lpha = 6.91	imes$ Asian regional empirical, or $3.80	imes$ Schroeder et al.) and energy ratios ($\gamma = 0.88	imes$) yield the unified Harmonized Activity Index:
    $$	ext{HAI} = 0.65 \cdot 	ext{NormCount} + 0.35 \cdot 	ext{NormFRP}$$
  - `Constellation Timeline`: Clear visual Gantt chart showing MODIS (2020–present), VIIRS NOAA-20 (2020–present), and VIIRS NOAA-21 (March 2023–present).

### Area 5: NASA Data Center & Alerts
- **Core Capability:** Complete provenance tracking, open-data citations, and operational situational alert subscriptions.
- **Data Provenance & Acknowledgements:**
  - Formal NASA FIRMS citation: *"We acknowledge the use of data and/or imagery from NASA's Fire Information for Resource Management System (FIRMS), part of NASA LANCE and ESDIS."*
  - Complete list of ingested products: `M-C61`, `J1V-C2`, `J2V-C2`.
  - Ingestion Run Log: Displays last ingestion run timestamp, total rows processed, rows accepted, rows rejected, duplicate count, and latency.
- **Alert Subscription Flow:**
  - Create Alert Subscription modal:
    - Scope: Region or geographical corridor.
    - Alert Type: `Observed Activity Alert` (recent detections exceed threshold), `Predicted Activity Alert` (forecast probability exceeds threshold), or `Data Quality Alert` (stale/missing ingestion).
    - Threshold Config: Customizable HAI cutoff or Anomaly Z-score.
    - Delivery Channel: In-App Notification (default) and Email (configurable).
    - Cooldown period: Prevents alert fatigue (e.g., minimum 12 hours between notifications).
  - Test Alert Trigger: Button that generates an immediate test notification with a mandatory disclaimer: *"Test delivery — not a NASA emergency alert."*
  - Notification History Log: Visual audit trail of all triggered alerts with timestamp, payload, and delivery status.

---

## 4. UI/UX Visual Direction & Design Tokens

### 4.1 Design Philosophy: Swiss Tactical Command Center
- Dark, restrained, high-contrast, uncluttered mission console.
- Zero decorative purple AI glows; high visual signal-to-noise ratio.
- Solid background backing for all cards and modals to guarantee readability over map layers.

### 4.2 Color System
- **Void Background (`--bg-void`):** `#040711`
- **Elevated Console Surface (`--bg-surface`):** `#090E1D`
- **Card Surface (`--bg-card`):** `#10182E`
- **Border / Divider (`--border-subtle`):** `#18233C`
- **Thermal Fire Orange (`--thermal-orange`):** `#FF4500`
- **Critical Anomaly Red (`--critical-red`):** `#EF4444`
- **Elevated Warning Amber (`--warning-amber`):** `#F59E0B`
- **VIIRS 375m Cyan (`--sensor-viirs`):** `#38BDF8`
- **MODIS 1km Green (`--sensor-modis`):** `#10B981`
- **Harmonized Composite Gold (`--sensor-harmonized`):** `#FBBF24`
- **Muted Telemetry Text (`--text-muted`):** `#94A3B8`
- **Faint Microcopy Text (`--text-faint`):** `#64748B`

### 4.3 Typography Architecture
- **Headings & Key Metrics:** Barlow Condensed or Outfit (bold, crisp, operational).
- **Body & Explanations:** Inter or modern system sans-serif.
- **Data Values & Telemetry:** JetBrains Mono (fixed-width, high tabular readability).
- **All web fonts explicitly linked in `index.html` via Google Fonts to prevent missing-font layout shift.**

---

## 5. Backend Architecture & NASA FIRMS Ingestion Engine

### 5.1 FastAPI Route Hierarchy
```
GET    /api/health                             -> System health, DB stats, memory store status
GET    /api/ingestion/status                   -> Last FIRMS ingestion, row counts, stale flag
GET    /api/regions                            -> List of supported regions with provenance metadata
GET    /api/regions/{id}/overview              -> Operational summary (latest HAI, active anomalies)
GET    /api/regions/{id}/calendar              -> 2,503-day matrix with mode=harmonized|viirs|modis
GET    /api/regions/{id}/day/{date}            -> Specific day details + high-intensity hotspots
GET    /api/regions/{id}/forecast              -> 1d/3d/7d outlook with confidence intervals
GET    /api/regions/{id}/model-card            -> Verified evaluation metrics & model metadata
GET    /api/regions/{id}/sensor-comparison     -> Concurrent passes, scatter points, resolution stats
GET    /api/provenance                         -> Manifest of ingested raw files & processing steps
GET    /api/alerts                             -> List user alert subscriptions
POST   /api/alerts                             -> Create an alert subscription
PATCH  /api/alerts/{id}                        -> Enable/disable/update an alert
DELETE /api/alerts/{id}                        -> Delete subscription
GET    /api/notifications                      -> Recent notification history
POST   /api/notifications/test                 -> Trigger immediate test alert
```

### 5.2 Real NASA FIRMS Ingestion Adapter
- Modular client under `backend/firms_adapter.py`.
- Integrates with official NASA FIRMS Area API: `https://firms.modaps.eosdis.nasa.gov/api/area/csv/{MAP_KEY}/{SOURCE}/{AREA}/{DAYS}`.
- Supports source identifiers: `VIIRS_SNPP_NRT`, `VIIRS_NOAA20_NRT`, `VIIRS_NOAA21_NRT`, `MODIS_NRT`.
- Security Boundary:
  - `FIRMS_MAP_KEY` stored exclusively in environment variables.
  - Automatic redaction of key from URLs, logging, and error traces.
- Robust Failure Handling:
  - Handles HTTP 429 (rate limits) with exponential backoff.
  - Distinguishes "Zero Active Fires in AOI" from "HTTP 500 Network Failure".
  - Ingestion status table tracking `last_attempt_at`, `last_success_at`, `status_code`, and `error_message`.

---

## 6. Phase-by-Phase Execution Plan

### Phase 0: Audit & Truth Lock (CURRENT PHASE)
- [x] Read all existing documentation, backend code, frontend code, and model artifacts.
- [x] Complete comprehensive file-level raw data audit (`docs/DATA_TRUTH_AUDIT.md`).
- [x] Reconcile 4.29M vs 20.9M row count discrepancies and document synthetic country scaling.
- [x] Verify public preview health (HTTP 502 Bad Gateway identified and documented).
- [x] Formulate master semi-final implementation plan (`docs/SEMI_FINAL_IMPLEMENTATION_PLAN.md`).
- [x] Generate living engineering task list (`docs/SEMI_FINAL_TASK_LIST.md`).

### Phase 1: Data Truth, Provenance & Backend Modernization
- Update `backend/main.py` and `backend/data_store.py` to expose honest data provenance.
- Remove misleading copy ("MODIS not yet directly ingested").
- Clearly label derived country factor estimates vs direct regional aggregations.
- Implement `/api/ingestion/status` and `/api/provenance` endpoints.
- Build the `NASA FIRMS Area API` ingestion adapter with secure credential handling and rate-limiting.
- Implement the Alert Engine data models in SQLite (subscriptions, cooldowns, logs).

### Phase 2: Product Shell, Design Tokens & Operational Command Center
- Integrate modern fonts (Barlow Condensed, Inter, JetBrains Mono) in `index.html`.
- Update Tailwind CSS design tokens with tactical dark palette.
- Replace the long blocking canvas landing sequence with a fast, purposeful executive entry page.
- Build the top telemetry bar: Logo, Region Selector, Tactical/Research mode switch, Data Freshness status, Account pill.
- Construct the new **Command Center** combining full-screen Leaflet GIS mapping, priority candidate zones, and the interactive Evidence Drawer.
- Add unique `data-testid` attributes across all interactive components.

### Phase 3: Scientific Modules (Calendar, Predictive Outlook, Sensor Lab)
- Refactor **Harmonized Calendar** to support honest multi-sensor modes (HAI, VIIRS N20, VIIRS N21, observed MODIS C6.1, calibrated equivalent).
- Enhance the Day Detail Modal into a responsive slide-over Evidence Drawer with direct SQLite hotspot querying.
- Redesign **Predictive Outlook** into a scientifically defensible interface:
  - 1d, 3d, 7d horizons with prediction intervals.
  - Anomaly probability curves.
  - Interactive Model Card with verified holdout metrics.
  - Removal of all "wildfire spread" terminology.
- Consolidate **Evidence & Sensor Lab** with clear explanations of spatial resolution biases and empirical equations.

### Phase 4: Operational Alerts & Data Center
- Build the **Alerts & Subscriptions** UI in the NASA Data Center.
- Implement subscription creation: Observed Activity, Predicted Activity, and Data Quality alerts.
- Build the test notification trigger with required disclaimers.
- Build the visual Notification History log.
- Include formal NASA FIRMS citations and limitations documentation.

### Phase 5: Verification, Testing & Public Release
- Execute backend automated test suite covering endpoints, invalid dates, malformed inputs, and API key protection.
- Run frontend TypeScript typechecks (`tsc -b`) and production build (`vite build`).
- Fix serverless entrypoint (`api/index.py`) and deployment configuration to resolve HTTP 502 on the public preview.
- Conduct complete end-to-end browser walkthrough.
- Draft the final release report and demonstration guide.
