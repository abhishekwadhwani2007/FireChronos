# FIRECHRONOS — Semi-Final Engineering Task List

**Project:** FIRECHRONOS (NASA Space Apps Semi-Finals)  
**Target Completion:** 17 December 2026  
**Status Tracker:** Living Document (Updated per Phase)  
**Core Invariant:** Strictly plan and audit first; execute in disciplined phases with verified evidence.

---

## Progress Overview

| Phase | Focus Area | Tasks Total | Completed | Pending | Status |
|---|---|---|---|---|---|
| **Phase 0** | Audit, Provenance Reconciliation & Plan Artifacts | 8 | 8 | 0 | **COMPLETE ✅** |
| **Phase 1** | Data Truth, Provenance Metadata & NASA Ingestion Engine | 10 | 0 | 10 | **READY TO START ⏳** |
| **Phase 2** | Product Shell, Tactical Command Center & Design System | 11 | 0 | 11 | **QUEUED 📋** |
| **Phase 3** | Harmonized Calendar, Predictive Outlook & Sensor Lab | 11 | 0 | 11 | **QUEUED 📋** |
| **Phase 4** | Situational Alerts Engine, Subscriptions & Data Center | 9 | 0 | 9 | **QUEUED 📋** |
| **Phase 5** | Automated Testing, Verification, Demo & Release | 10 | 0 | 10 | **QUEUED 📋** |

---

## Phase 0: Audit, Truth Lock & Architectural Planning (COMPLETE ✅)

- [x] **TASK-0.1:** Map workspace and link physical repository (`C:\Users\abhis\Projects\FIRECHRONOS`) to configured workspace path.
- [x] **TASK-0.2:** Read all legacy documentation (`README.md`, `PROJECT_STATUS.md`, `docs/01_PRD.md` through `docs/06_Implementation_Plan.md`).
- [x] **TASK-0.3:** Conduct file-level audit of all 8 raw NASA FIRMS CSVs (20,935,359 total rows verified).
- [x] **TASK-0.4:** Reconcile data conflicts (4.29M legacy India vs. 20.9M Pan-Asia; identify synthetic country scaling factors in `backend/main.py`).
- [x] **TASK-0.5:** Audit ML model evaluation report (`models/evaluation_report.json`) and flag unsupported metrics (e.g., "92.3% precision" and "100% precision" claims).
- [x] **TASK-0.6:** Test live public preview (`https://cosmos-v2--7xi9okcb.preview.emergentagent.com`) and confirm HTTP 502 Bad Gateway status.
- [x] **TASK-0.7:** Generate `docs/DATA_TRUTH_AUDIT.md` capturing all findings and scientific directives.
- [x] **TASK-0.8:** Generate `docs/SEMI_FINAL_IMPLEMENTATION_PLAN.md` establishing the 5-area product architecture.

---

## Phase 1: Data Truth, Provenance & NASA Ingestion Engine

- [ ] **TASK-1.1:** Update `backend/main.py` and `backend/data_store.py` to expose honest provenance metadata on all endpoints (`source`, `product`, `sensor`, `generated_at`, `data_as_of`, `processing_version`, `is_stale`, `data_quality`).
- [ ] **TASK-1.2:** Update MODIS endpoints in `backend/main.py` to serve actual observed MODIS C6.1 counts (2.03M rows) and clearly distinguish direct observations from calibrated equivalent calculations.
- [ ] **TASK-1.3:** Remove or explicitly label synthetic regional scaling: tag simulated country numbers as `"Derived analytical estimate based on regional share — not direct boundary observation"`.
- [ ] **TASK-1.4:** Implement `GET /api/ingestion/status` returning last ingestion timestamp, status code, rows accepted, rows rejected, and staleness flag.
- [ ] **TASK-1.5:** Implement `GET /api/provenance` returning the complete manifest of ingested NASA files with checksums, date ranges, and citation details.
- [ ] **TASK-1.6:** Build the NASA FIRMS Area API adapter (`backend/firms_adapter.py`) with secure environment variable boundary (`FIRMS_MAP_KEY`).
- [ ] **TASK-1.7:** Add automatic redaction of `MAP_KEY` from all backend logs, error messages, and URL representations.
- [ ] **TASK-1.8:** Implement retry logic, timeout handling, and exponential backoff for NASA FIRMS HTTP 429 and 5xx responses.
- [ ] **TASK-1.9:** Distinguish "zero active fires detected" from "no data / API connection failure" in backend response models.
- [ ] **TASK-1.10:** Write unit tests for the data parser and ingestion adapter verifying CSV header validation, coordinate ranges, and FRP parsing.

---

## Phase 2: Product Shell, Tactical Command Center & Design System

- [ ] **TASK-2.1:** Load Google Fonts in `frontend/index.html` (Barlow Condensed / Outfit for headers, Inter for body, JetBrains Mono for telemetry).
- [ ] **TASK-2.2:** Update Tailwind CSS tokens in `frontend/src/index.css` to implement the Swiss Tactical Command Center palette (`#040711` void, `#090E1D` surface, `#10182E` card, `#18233C` border, thermal orange, VIIRS cyan, MODIS green).
- [ ] **TASK-2.3:** Replace the long blocking canvas landing animation with a fast, purposeful executive entry screen with clear primary CTA ("Open Command Center") and secondary CTA ("Explore Harmonized Calendar").
- [ ] **TASK-2.4:** Build the top telemetry bar: FIRECHRONOS logo, region selector, Tactical/Research mode switch, Data Freshness status badge, and user account pill.
- [ ] **TASK-2.5:** Replace the 6-item sidebar with clean 5-area navigation: Command Center, Harmonized Calendar, Predictive Outlook, Evidence & Sensor Lab, and NASA Data Center & Alerts.
- [ ] **TASK-2.6:** Construct the **Command Center** as the default landing view with a full-bleed interactive Leaflet map.
- [ ] **TASK-2.7:** Implement map layers for MODIS (1km), VIIRS NOAA-20 (375m), VIIRS NOAA-21 (375m), harmonized grid, and anomaly clusters.
- [ ] **TASK-2.8:** Display priority candidate high-activity zones with regional shares and primary fire drivers.
- [ ] **TASK-2.9:** Build the responsive slide-over **Evidence Drawer** triggered by clicking any map hotspot or calendar day.
- [ ] **TASK-2.10:** Add mandatory NASA disclaimer to map and alert footers: *"NASA FIRMS active-fire detections identify thermal anomalies within satellite pixels. They support regional situational awareness but do not represent a mapped fire perimeter or confirm an emergency incident."*
- [ ] **TASK-2.11:** Assign unique kebab-case `data-testid` attributes to all interactive elements and metrics cards in the shell.

---

## Phase 3: Harmonized Calendar, Predictive Outlook & Sensor Lab

- [ ] **TASK-3.1:** Refactor **Harmonized Calendar** to support 4 explicit sensor modes: Harmonized Index (HAI), Raw VIIRS NOAA-20, Raw MODIS C6.1, and Calibrated MODIS Equivalent.
- [ ] **TASK-3.2:** Add anomaly filter buttons to calendar: All Days, Critical Anomaly ($Z \ge +2.0$), Elevated ($Z \ge +1.0$), Nominal, and Suppressed.
- [ ] **TASK-3.3:** Add multi-year selector (2020–2026) and month quick-navigation controls with data completeness indicators per day cell.
- [ ] **TASK-3.4:** Wire calendar day click to the slide-over Evidence Drawer showing UTC pass times, satellite names, confidence ratings, and FRP.
- [ ] **TASK-3.5:** Rename forecast experience to **"Predictive Fire-Activity Outlook"** and purge all unsupported "wildfire spread" claims.
- [ ] **TASK-3.6:** Visualize 1-day, 3-day, and 7-day predicted HAI horizons with 90% uncertainty/confidence envelopes.
- [ ] **TASK-3.7:** Add seasonal baseline comparison curve showing expected monthly climatology vs. predicted values.
- [ ] **TASK-3.8:** Build the interactive **Model Card** displaying verified holdout metrics from `models/evaluation_report.json` ($R^2=0.953$, MAE=1.50, ROC-AUC=0.868, Precision 65.5% at T=0.50, 88.9% at T=0.65).
- [ ] **TASK-3.9:** Consolidate **Evidence & Sensor Lab** with side-by-side MODIS 1km vs. VIIRS 375m pixel footprint diagrams.
- [ ] **TASK-3.10:** Present the harmonization equations and empirical scaling ratios ($lpha = 6.91	imes$, $\gamma = 0.88$) with expandable technical explanations.
- [ ] **TASK-3.11:** Add sensor coverage timeline showing when MODIS, VIIRS N20, and VIIRS N21 were active.

---

## Phase 4: Operational Alerts & NASA Data Center

- [ ] **TASK-4.1:** Build the Alert Management interface under the NASA Data Center module.
- [ ] **TASK-4.2:** Implement Alert Subscription modal supporting Observed Activity, Predicted Activity, and Data Quality alerts.
- [ ] **TASK-4.3:** Implement configurable thresholds (HAI cutoff, anomaly Z-score, forecast probability).
- [ ] **TASK-4.4:** Build in-app notification center and delivery status tracking.
- [ ] **TASK-4.5:** Build test alert trigger with mandatory disclaimer: *"Test delivery — not a NASA emergency alert."*
- [ ] **TASK-4.6:** Build notification history log displaying past alerts, delivery channel, timestamp, and status.
- [ ] **TASK-4.7:** Implement alert deduplication and configurable cooldown periods (e.g., 12h) to prevent alert fatigue.
- [ ] **TASK-4.8:** Display formal NASA FIRMS citations and acknowledgements.
- [ ] **TASK-4.9:** Implement CSV export for harmonized historical time series with provenance headers.

---

## Phase 5: Verification, Testing & Public Release

- [ ] **TASK-5.1:** Write and run backend pytest test suite covering all REST endpoints, invalid dates, malformed inputs, and API key protection.
- [ ] **TASK-5.2:** Run frontend TypeScript typecheck (`tsc -b`) and resolve all compilation warnings or errors.
- [ ] **TASK-5.3:** Run production build (`npm run build`) and verify zero bundle errors.
- [ ] **TASK-5.4:** Fix serverless function entrypoint (`api/index.py`) and CORS configuration to resolve HTTP 502 on public preview.
- [ ] **TASK-5.5:** Execute complete end-to-end browser walkthrough across the 15-step core user journey.
- [ ] **TASK-5.6:** Verify mobile responsiveness and keyboard navigation across all 5 product areas.
- [ ] **TASK-5.7:** Verify all `data-testid` attributes are discoverable by automated testing tools.
- [ ] **TASK-5.8:** Capture screenshots of Command Center, Harmonized Calendar, Evidence Drawer, Predictive Outlook, and Data Center.
- [ ] **TASK-5.9:** Write the final comprehensive release walkthrough and demo guide (3-minute judging script).
- [ ] **TASK-5.10:** Prepare post-semi-final roadmap documentation.
