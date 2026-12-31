"""
FIRECHRONOS - In-memory analytical store + SQLite alert state store.
Uses the verified local NASA FIRMS-derived dataset in data/processed/.
"""

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

# Search multiple candidate directories for data/processed
CANDIDATE_BASES = [
    Path(__file__).resolve().parent / "data" / "processed",
    Path(__file__).resolve().parent.parent / "data" / "processed",
    Path.cwd() / "data" / "processed",
    Path.cwd() / "api" / "data" / "processed",
    Path("/var/task/api/data/processed"),
    Path("/var/task/data/processed"),
]

BASE = CANDIDATE_BASES[0]
for p in CANDIDATE_BASES:
    if p.exists() and (p / "india_daily_calendar.json").exists():
        BASE = p
        break

MODELS = Path(__file__).resolve().parent.parent / "models"
if not MODELS.exists():
    alt_m = Path.cwd() / "models"
    if alt_m.exists():
        MODELS = alt_m

APP_STATE_DB = BASE / "app_state.db"

_calendar: list[dict[str, Any]] = []
_calendar_by_date: dict[str, dict[str, Any]] = {}
_monthly_baseline: dict[str, dict[str, Any]] = {}
_grid: list[dict[str, Any]] = []
_metadata: dict[str, Any] = {}
_forecast: dict[str, Any] = {}
_evaluation: dict[str, Any] = {}
_aggregates: dict[str, Any] = {}
_loaded = False


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _init_app_state_db() -> None:
    """Create separate SQLite DB for alerts/notifications so fire_events.db stays untouched."""
    try:
        conn = sqlite3.connect(str(APP_STATE_DB))
        cur = conn.cursor()
        cur.execute("""
            CREATE TABLE IF NOT EXISTS alert_subscriptions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                region_id TEXT NOT NULL,
                alert_type TEXT NOT NULL,
                name TEXT NOT NULL,
                hai_threshold REAL,
                anomaly_threshold REAL,
                probability_threshold REAL,
                sensor_scope TEXT NOT NULL DEFAULT 'harmonized',
                channel TEXT NOT NULL DEFAULT 'in_app',
                cooldown_hours INTEGER NOT NULL DEFAULT 12,
                enabled INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                last_triggered_at TEXT
            )
        """)
        cur.execute("""
            CREATE TABLE IF NOT EXISTS notification_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                alert_id INTEGER,
                region_id TEXT NOT NULL,
                alert_type TEXT NOT NULL,
                channel TEXT NOT NULL,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                status TEXT NOT NULL,
                is_test INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            )
        """)
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"[DataStore] app_state.db init error: {e}")


def _compute_aggregates() -> dict[str, Any]:
    if not _calendar:
        return {}

    total_detections = 0
    total_frp_mw = 0.0
    modis_total = 0
    modis_frp_total = 0.0
    viirs_n20_total = 0
    viirs_n20_frp_total = 0.0
    viirs_n21_total = 0
    viirs_n21_frp_total = 0.0
    n21_first_date: str | None = None
    anomaly_counts = {"HIGH": 0, "ELEVATED": 0, "NORMAL": 0, "LOW": 0}

    for d in _calendar:
        modis = d.get("modis") if isinstance(d.get("modis"), dict) else {}
        n20 = d.get("viirs_n20") if isinstance(d.get("viirs_n20"), dict) else {}
        n21 = d.get("viirs_n21") if isinstance(d.get("viirs_n21"), dict) else {}

        mc = int(modis.get("count", 0))
        nc20 = int(n20.get("count", 0))
        nc21 = int(n21.get("count", 0))

        modis_total += mc
        modis_frp_total += float(modis.get("frp_sum", 0.0))
        viirs_n20_total += nc20
        viirs_n20_frp_total += float(n20.get("frp_sum", 0.0))
        viirs_n21_total += nc21
        viirs_n21_frp_total += float(n21.get("frp_sum", 0.0))

        if nc21 > 0 and n21_first_date is None:
            n21_first_date = d.get("date")

        total_detections += int(d.get("total_detections", d.get("count", mc + nc20 + nc21)))
        total_frp_mw += float(d.get("total_frp_mw", d.get("frp_sum", 0.0)))

        code = str(d.get("anomaly_code", "NORMAL"))
        if code in anomaly_counts:
            anomaly_counts[code] += 1

    start_date = _calendar[0].get("date")
    end_date = _calendar[-1].get("date")

    return {
        "calendar_days": len(_calendar),
        "start_date": start_date,
        "end_date": end_date,
        "total_detections": total_detections,
        "total_frp_mw": round(total_frp_mw, 1),
        "modis_total": modis_total,
        "modis_frp_total": round(modis_frp_total, 1),
        "viirs_n20_total": viirs_n20_total,
        "viirs_n20_frp_total": round(viirs_n20_frp_total, 1),
        "viirs_n21_total": viirs_n21_total,
        "viirs_n21_frp_total": round(viirs_n21_frp_total, 1),
        "n21_first_date": n21_first_date,
        "anomaly_counts": anomaly_counts,
        "latest_day": _calendar[-1],
    }


def load_all() -> None:
    global _calendar, _calendar_by_date, _monthly_baseline, _grid, _metadata
    global _forecast, _evaluation, _aggregates, _loaded

    if _loaded and _calendar:
        return

    _init_app_state_db()

    cal_file = BASE / "asia_daily_calendar.json"
    if not cal_file.exists():
        cal_file = BASE / "india_daily_calendar.json"

    if cal_file.exists():
        try:
            with open(cal_file, encoding="utf-8") as f:
                _calendar = json.load(f)
            _calendar_by_date = {d["date"]: d for d in _calendar if "date" in d}
            _aggregates = _compute_aggregates()
            print(f"[DataStore] Loaded {len(_calendar)} calendar days from {cal_file.name}")
        except Exception as e:
            print(f"[DataStore] Calendar read error: {e}")
    else:
        print(f"[DataStore] Calendar file not found at {cal_file}")

    base_file = BASE / "india_monthly_baseline.json"
    if base_file.exists():
        try:
            with open(base_file, encoding="utf-8") as f:
                _monthly_baseline = json.load(f)
        except Exception as e:
            print(f"[DataStore] Baseline read error: {e}")

    grid_file = BASE / "india_grid_top_hotspots.json"
    if grid_file.exists():
        try:
            with open(grid_file, encoding="utf-8") as f:
                _grid = json.load(f)
            print(f"[DataStore] Loaded {len(_grid)} grid cells")
        except Exception as e:
            print(f"[DataStore] Grid read error: {e}")

    meta_file = BASE / "metadata.json"
    if meta_file.exists():
        try:
            with open(meta_file, encoding="utf-8") as f:
                _metadata = json.load(f)
        except Exception as e:
            print(f"[DataStore] Metadata read error: {e}")

    fc_path = BASE / "forecast_7day.json"
    if fc_path.exists():
        try:
            with open(fc_path, encoding="utf-8") as f:
                _forecast = json.load(f)
        except Exception as e:
            print(f"[DataStore] Forecast read error: {e}")

    ev_path = MODELS / "evaluation_report.json"
    if ev_path.exists():
        try:
            with open(ev_path, encoding="utf-8") as f:
                _evaluation = json.load(f)
        except Exception as e:
            print(f"[DataStore] Evaluation read error: {e}")

    _loaded = True


try:
    load_all()
except Exception as e:
    print(f"[DataStore] Safe eager load notice: {e}")


def get_calendar_range(start: str, end: str) -> list[dict[str, Any]]:
    if not _calendar:
        load_all()
    return [d for d in _calendar if start <= d.get("date", "") <= end]


def get_day(date: str) -> dict[str, Any] | None:
    if not _calendar_by_date:
        load_all()
    return _calendar_by_date.get(date)


def get_all_days() -> list[dict[str, Any]]:
    if not _calendar:
        load_all()
    return _calendar


def get_aggregates() -> dict[str, Any]:
    if not _aggregates:
        load_all()
    return _aggregates


def get_grid() -> list[dict[str, Any]]:
    if not _grid:
        load_all()
    return _grid


def get_baseline() -> dict[str, Any]:
    if not _monthly_baseline:
        load_all()
    return _monthly_baseline


def get_metadata() -> dict[str, Any]:
    if not _metadata:
        load_all()
    return _metadata


def get_forecast() -> dict[str, Any]:
    if not _forecast:
        load_all()
    return _forecast


def get_evaluation() -> dict[str, Any]:
    if not _evaluation:
        load_all()
    return _evaluation


def has_hotspot_db() -> bool:
    return (BASE / "fire_events.db").exists()


def get_hotspot_db_count() -> int:
    db_path = BASE / "fire_events.db"
    if not db_path.exists():
        return 0
    try:
        conn = sqlite3.connect(str(db_path))
        cur = conn.cursor()
        cur.execute("SELECT COUNT(*) FROM daily_hotspots")
        count = int(cur.fetchone()[0])
        conn.close()
        return count
    except Exception:
        return 0


def get_hotspots_from_db(date: str, limit: int = 100) -> list[dict[str, Any]]:
    """Return individual high-FRP hotspots from the local NASA SQLite archive."""
    db_path = BASE / "fire_events.db"
    if not db_path.exists():
        return []
    try:
        conn = sqlite3.connect(str(db_path))
        conn.row_factory = sqlite3.Row
        cur = conn.cursor()
        cur.execute(
            "SELECT latitude, longitude, acq_time, satellite, instrument, confidence, frp, brightness, daynight "
            "FROM daily_hotspots WHERE acq_date = ? ORDER BY frp DESC LIMIT ?",
            (date, limit),
        )
        rows = [dict(r) for r in cur.fetchall()]
        conn.close()
        return rows
    except Exception as e:
        print(f"[DataStore] SQLite error: {e}")
        return []


# ---------------------------------------------------------------------------
# Alerts & Notifications CRUD (stored in app_state.db)
# ---------------------------------------------------------------------------
def list_alerts() -> list[dict[str, Any]]:
    _init_app_state_db()
    conn = sqlite3.connect(str(APP_STATE_DB))
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    cur.execute("SELECT * FROM alert_subscriptions ORDER BY id DESC")
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    for r in rows:
        r["enabled"] = bool(r["enabled"])
    return rows


def create_alert(payload: dict[str, Any]) -> dict[str, Any]:
    _init_app_state_db()
    now = _utc_now_iso()
    conn = sqlite3.connect(str(APP_STATE_DB))
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO alert_subscriptions
        (region_id, alert_type, name, hai_threshold, anomaly_threshold,
         probability_threshold, sensor_scope, channel, cooldown_hours, enabled, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            payload["region_id"],
            payload["alert_type"],
            payload["name"],
            payload.get("hai_threshold"),
            payload.get("anomaly_threshold"),
            payload.get("probability_threshold"),
            payload.get("sensor_scope", "harmonized"),
            payload.get("channel", "in_app"),
            int(payload.get("cooldown_hours", 12)),
            1 if payload.get("enabled", True) else 0,
            now,
        ),
    )
    new_id = cur.lastrowid
    conn.commit()
    cur.execute("SELECT * FROM alert_subscriptions WHERE id = ?", (new_id,))
    row = dict(cur.fetchone())
    conn.close()
    row["enabled"] = bool(row["enabled"])
    return row


def update_alert(alert_id: int, updates: dict[str, Any]) -> dict[str, Any] | None:
    _init_app_state_db()
    allowed = {
        "name", "hai_threshold", "anomaly_threshold", "probability_threshold",
        "sensor_scope", "channel", "cooldown_hours", "enabled",
    }
    fields = []
    values = []
    for k, v in updates.items():
        if k in allowed and v is not None:
            fields.append(f"{k} = ?")
            values.append(1 if (k == "enabled" and v) else 0 if (k == "enabled" and not v) else v)
    if not fields:
        conn = sqlite3.connect(str(APP_STATE_DB))
        conn.row_factory = sqlite3.Row
        cur = conn.cursor()
        cur.execute("SELECT * FROM alert_subscriptions WHERE id = ?", (alert_id,))
        row = cur.fetchone()
        conn.close()
        if not row:
            return None
        d = dict(row)
        d["enabled"] = bool(d["enabled"])
        return d

    values.append(alert_id)
    conn = sqlite3.connect(str(APP_STATE_DB))
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    cur.execute(f"UPDATE alert_subscriptions SET {', '.join(fields)} WHERE id = ?", values)
    conn.commit()
    cur.execute("SELECT * FROM alert_subscriptions WHERE id = ?", (alert_id,))
    row = cur.fetchone()
    conn.close()
    if not row:
        return None
    d = dict(row)
    d["enabled"] = bool(d["enabled"])
    return d


def delete_alert(alert_id: int) -> bool:
    _init_app_state_db()
    conn = sqlite3.connect(str(APP_STATE_DB))
    cur = conn.cursor()
    cur.execute("DELETE FROM alert_subscriptions WHERE id = ?", (alert_id,))
    deleted = cur.rowcount > 0
    conn.commit()
    conn.close()
    return deleted


def list_notifications(limit: int = 50) -> list[dict[str, Any]]:
    _init_app_state_db()
    conn = sqlite3.connect(str(APP_STATE_DB))
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    cur.execute("SELECT * FROM notification_history ORDER BY id DESC LIMIT ?", (limit,))
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    for r in rows:
        r["is_test"] = bool(r["is_test"])
    return rows


def record_notification(
    alert_id: int | None,
    region_id: str,
    alert_type: str,
    channel: str,
    title: str,
    message: str,
    status: str = "delivered_in_app",
    is_test: bool = False,
) -> dict[str, Any]:
    _init_app_state_db()
    now = _utc_now_iso()
    conn = sqlite3.connect(str(APP_STATE_DB))
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO notification_history
        (alert_id, region_id, alert_type, channel, title, message, status, is_test, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (alert_id, region_id, alert_type, channel, title, message, status, 1 if is_test else 0, now),
    )
    new_id = cur.lastrowid
    if alert_id is not None:
        cur.execute("UPDATE alert_subscriptions SET last_triggered_at = ? WHERE id = ?", (now, alert_id))
    conn.commit()
    cur.execute("SELECT * FROM notification_history WHERE id = ?", (new_id,))
    row = dict(cur.fetchone())
    conn.close()
    row["is_test"] = bool(row["is_test"])
    return row
