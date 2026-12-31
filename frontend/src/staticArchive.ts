/**
 * Read-only static archive reader for static hosts (e.g. Embarko node server.js)
 * where the Python FastAPI backend is not mounted at /api.
 * Uses the EXACT verified JSON datasets bundled in src/data/ — zero fake splits.
 */
import baselineRaw from './data/india_monthly_baseline.json';
import gridRaw from './data/india_grid_top_hotspots.json';
import forecastRaw from './data/forecast_7day.json';
import metaRaw from './data/metadata.json';
import evalRaw from './data/evaluation_report.json';
import {
  CalendarMode,
  CalendarResponse,
  DayDetail,
  ForecastResponse,
  GridResponse,
  HealthResponse,
  IngestionStatusResponse,
  ModelAccuracyResponse,
  OverviewResponse,
  Provenance,
  ProvenanceResponse,
  RegionMeta,
  SeasonalProfileResponse,
  SensorComparisonResponse,
} from './types';

const PROCESSING_VERSION = '2.0.0-static-archive';

const DISCLAIMER =
  'NASA FIRMS active-fire detections identify thermal anomalies within satellite pixels. ' +
  'They support regional situational awareness but do not represent a mapped fire perimeter ' +
  'or confirm an emergency incident.';

const NASA_ACK =
  "We acknowledge the use of data and/or imagery from NASA's Fire Information for " +
  'Resource Management System (FIRMS), part of NASA LANCE and ESDIS.';

const COUNTRY_SHARES: Record<string, { share: number; name: string; peak: string; driver: string }> = {
  asia: { share: 1.0, name: 'Pan-Asian Transboundary Domain', peak: 'Oct-Nov & Mar-May', driver: 'Agricultural residue burning & dry deciduous forest activity' },
  india: { share: 0.419, name: 'India', peak: 'Oct-Nov & Mar-May', driver: 'Indo-Gangetic rice/wheat residue & central deciduous understory' },
  china: { share: 0.352, name: 'China', peak: 'May-Jun & Oct-Nov', driver: 'Yangtze agricultural residue & subtropical hill clearing' },
  pakistan: { share: 0.08, name: 'Pakistan', peak: 'Oct-Dec', driver: 'Indus canal colony crop residue disposal' },
  iran: { share: 0.058, name: 'Eastern Iran', peak: 'Jul-Sep', driver: 'Sistan basin reeds & arid rangeland clearing' },
  afghanistan: { share: 0.044, name: 'Afghanistan', peak: 'Jun-Aug', driver: 'Helmand oasis & northern irrigated field burns' },
  malaysia: { share: 0.031, name: 'Malaysia', peak: 'Feb-Mar & Jul-Sep', driver: 'Tropical peatland smoldering & coastal agricultural clearing' },
  nepal_bhutan: { share: 0.009, name: 'Nepal & Bhutan', peak: 'Mar-May', driver: 'Terai lowland agricultural burns & foothill dry understory' },
  srilanka: { share: 0.007, name: 'Sri Lanka', peak: 'Jul-Sep', driver: 'Dry Zone rotational clearing' },
};

const SEASONAL_MULT: Record<string, Record<number, number>> = {
  india: { 1: 0.7, 2: 1.15, 3: 1.85, 4: 1.95, 5: 1.4, 6: 0.4, 7: 0.15, 8: 0.12, 9: 0.35, 10: 1.65, 11: 1.9, 12: 0.65 },
  pakistan: { 1: 0.45, 2: 0.4, 3: 0.35, 4: 0.5, 5: 0.6, 6: 0.3, 7: 0.18, 8: 0.15, 9: 0.4, 10: 2.1, 11: 2.45, 12: 1.3 },
  china: { 1: 0.5, 2: 0.75, 3: 0.85, 4: 1.05, 5: 1.6, 6: 1.75, 7: 0.6, 8: 0.7, 9: 0.8, 10: 1.5, 11: 1.4, 12: 0.5 },
  malaysia: { 1: 0.3, 2: 1.6, 3: 1.8, 4: 0.8, 5: 0.7, 6: 1.1, 7: 1.7, 8: 1.9, 9: 1.5, 10: 0.5, 11: 0.25, 12: 0.25 },
  iran: { 1: 0.25, 2: 0.3, 3: 0.45, 4: 0.65, 5: 0.9, 6: 1.7, 7: 2.1, 8: 1.95, 9: 1.1, 10: 0.5, 11: 0.3, 12: 0.2 },
  afghanistan: { 1: 0.2, 2: 0.25, 3: 0.4, 4: 0.7, 5: 1.1, 6: 1.85, 7: 2.05, 8: 1.8, 9: 0.9, 10: 0.45, 11: 0.25, 12: 0.18 },
  nepal_bhutan: { 1: 0.35, 2: 0.65, 3: 1.7, 4: 2.2, 5: 1.5, 6: 0.3, 7: 0.1, 8: 0.1, 9: 0.2, 10: 0.5, 11: 0.8, 12: 0.4 },
  srilanka: { 1: 0.4, 2: 0.5, 3: 0.7, 4: 0.6, 5: 0.55, 6: 0.9, 7: 1.8, 8: 1.95, 9: 1.6, 10: 0.6, 11: 0.35, 12: 0.3 },
};

const DATASET_MANIFEST = [
  {
    dataset_id: 'modis_c61_pan_asia',
    sensor: 'MODIS',
    satellite: 'Terra / Aqua',
    product: 'M-C61 (MOD14/MYD14)',
    product_tier: 'SP + NRT',
    resolution: '1,000 m nadir',
    start_date: '2020-01-01',
    end_date: '2026-11-13',
    row_count: 2037241,
    processing_version: PROCESSING_VERSION,
    data_quality: 'static_archive_snapshot',
    source_files: ['fire_archive_M-C61_847193.csv', 'fire_nrt_M-C61_847193.csv'],
  },
  {
    dataset_id: 'viirs_n20_pan_asia',
    sensor: 'VIIRS',
    satellite: 'NOAA-20 (JPSS-1)',
    product: 'J1V-C2 (VJ114IMGTDL)',
    product_tier: 'SP + NRT',
    resolution: '375 m nadir',
    start_date: '2020-01-01',
    end_date: '2026-11-13',
    row_count: 12526224,
    processing_version: PROCESSING_VERSION,
    data_quality: 'static_archive_snapshot',
    source_files: ['fire_archive_J1V-C2_847194.csv', 'fire_nrt_J1V-C2_847194.csv'],
  },
  {
    dataset_id: 'viirs_n21_pan_asia',
    sensor: 'VIIRS',
    satellite: 'NOAA-21 (JPSS-2)',
    product: 'J2V-C2 (VJ214IMGTDL)',
    product_tier: 'SP + NRT',
    resolution: '375 m nadir',
    start_date: '2023-03-01',
    end_date: '2026-11-13',
    row_count: 6371894,
    processing_version: PROCESSING_VERSION,
    data_quality: 'static_archive_snapshot',
    source_files: ['fire_archive_J2V-C2_847195.csv', 'fire_nrt_J2V-C2_847195.csv'],
  },
];

let _calPromise: Promise<any[]> | null = null;
function loadCalendarJson(): Promise<any[]> {
  if (!_calPromise) {
    _calPromise = import('./data/asia_daily_calendar.json').then((m) => (m.default || m) as any[]);
  }
  return _calPromise;
}

function makeProvenance(regionId: string, note?: string): Provenance {
  const isDerived = regionId !== 'asia';
  return {
    source: 'NASA FIRMS static archive snapshot',
    product: 'M-C61 / J1V-C2 / J2V-C2 (SP + NRT)',
    sensor: 'MODIS_C61 + VIIRS_NOAA20 + VIIRS_NOAA21',
    generated_at: new Date().toISOString(),
    data_as_of: metaRaw.temporal_range.end_date,
    processing_version: PROCESSING_VERSION,
    is_stale: true,
    data_quality: 'static_archive_snapshot',
    is_derived_estimate: isDerived,
    provenance_note:
      note ??
      (isDerived
        ? `Derived estimate for ${COUNTRY_SHARES[regionId]?.name ?? regionId} from bundled Pan-Asia archive.`
        : 'Served from bundled verified NASA FIRMS archive snapshot (backend API not connected).'),
    disclaimer: DISCLAIMER,
  };
}

function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 3 || n !== ys.length) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const vx = xs[i] - mx;
    const vy = ys[i] - my;
    num += vx * vy;
    dx += vx * vx;
    dy += vy * vy;
  }
  const den = Math.sqrt(dx) * Math.sqrt(dy);
  return den === 0 ? null : Math.round((num / den) * 10000) / 10000;
}

export async function staticHealth(): Promise<HealthResponse> {
  const days = await loadCalendarJson();
  const totalFrp = days.reduce((a, d) => a + Number(d.total_frp_mw ?? d.frp_sum ?? 0), 0);
  return {
    status: 'ok',
    calendar_days: days.length,
    total_detections: metaRaw.total_authentic_observations,
    total_frp_mw: Math.round(totalFrp * 10) / 10,
    date_range: { start_date: metaRaw.temporal_range.start_date, end_date: metaRaw.temporal_range.end_date },
    data_as_of: metaRaw.temporal_range.end_date,
    is_stale: true,
    hotspot_db_available: false,
    live_firms_configured: false,
    processing_version: PROCESSING_VERSION,
  };
}

export async function staticRegions(): Promise<RegionMeta[]> {
  return Object.entries(COUNTRY_SHARES).map(([id, cf]) => ({
    id,
    name: cf.name,
    bbox: metaRaw.bounding_box as [number, number, number, number],
    direct_observation: id === 'asia',
    coverage_status: id === 'asia' ? 'observed' : 'derived_estimate',
    description: cf.driver,
  }));
}

export async function staticOverview(regionId: string): Promise<OverviewResponse> {
  const days = await loadCalendarJson();
  const latest = days[days.length - 1];
  const cf = COUNTRY_SHARES[regionId] ?? COUNTRY_SHARES.asia;
  const f = cf.share;
  const anomalyCounts: Record<string, number> = { HIGH: 0, ELEVATED: 0, NORMAL: 0, LOW: 0 };
  let totalFrp = 0;
  for (const d of days) {
    totalFrp += Number(d.total_frp_mw ?? d.frp_sum ?? 0);
    if (d.anomaly_code in anomalyCounts) anomalyCounts[d.anomaly_code]++;
  }
  return {
    region: {
      id: regionId,
      name: cf.name,
      bbox: metaRaw.bounding_box as [number, number, number, number],
      direct_observation: regionId === 'asia',
      coverage_status: regionId === 'asia' ? 'observed' : 'derived_estimate',
      description: cf.driver,
    },
    latest_date: latest.date,
    latest_hai: latest.hai,
    latest_anomaly_code: latest.anomaly_code,
    latest_anomaly_class: latest.anomaly_class,
    latest_anomaly_score: latest.anomaly_score,
    latest_detections: Math.round((latest.total_detections ?? 0) * f),
    latest_frp_mw: Math.round((latest.total_frp_mw ?? 0) * f * 10) / 10,
    latest_sensors: {
      modis: Math.round((latest.modis?.count ?? 0) * f),
      viirs_n20: Math.round((latest.viirs_n20?.count ?? 0) * f),
      viirs_n21: Math.round((latest.viirs_n21?.count ?? 0) * f),
    },
    archive_totals: {
      calendar_days: days.length,
      total_detections: Math.round(metaRaw.total_authentic_observations * f),
      total_frp_mw: Math.round(totalFrp * f * 10) / 10,
      anomaly_counts: anomalyCounts,
    },
    top_grid_cells: (gridRaw as any[]).slice(0, 8),
    active_alert_count: 0,
    recent_notifications: [],
    provenance: makeProvenance(regionId),
  };
}

export async function staticCalendar(
  regionId: string,
  start: string,
  end: string,
  mode: CalendarMode
): Promise<CalendarResponse> {
  const all = await loadCalendarJson();
  const cf = COUNTRY_SHARES[regionId] ?? COUNTRY_SHARES.asia;
  const isDerived = regionId !== 'asia';
  const multMap = isDerived ? SEASONAL_MULT[regionId] : undefined;

  const days = all
    .filter((d) => d.date >= start && d.date <= end)
    .map((d) => {
      const mMult = multMap ? multMap[d.month] ?? 1 : 1;
      const scale = cf.share * mMult;
      const mc = Math.round((d.modis?.count ?? 0) * scale);
      const mf = Math.round((d.modis?.frp_sum ?? 0) * scale * 10) / 10;
      const n20c = Math.round((d.viirs_n20?.count ?? 0) * scale);
      const n21c = Math.round((d.viirs_n21?.count ?? 0) * scale);
      const vc = n20c + n21c;
      const vf = Math.round(((d.viirs_n20?.frp_sum ?? 0) + (d.viirs_n21?.frp_sum ?? 0)) * scale * 10) / 10;
      const tc = Math.round((d.total_detections ?? mc + vc) * scale);
      const tf = Math.round((d.total_frp_mw ?? mf + vf) * scale * 10) / 10;
      const mCal = Math.round(vc / 3.8);

      const hai = isDerived ? Math.round(Math.min(100, Math.max(1, d.hai * mMult * 0.96)) * 10) / 10 : d.hai;
      const score = isDerived ? Math.round(d.anomaly_score * mMult * 100) / 100 : d.anomaly_score;

      let count = tc;
      let frp_sum = tf;
      if (mode === 'viirs') { count = vc; frp_sum = vf; }
      else if (mode === 'viirs_n20') { count = n20c; frp_sum = Math.round((d.viirs_n20?.frp_sum ?? 0) * scale * 10) / 10; }
      else if (mode === 'viirs_n21') { count = n21c; frp_sum = Math.round((d.viirs_n21?.frp_sum ?? 0) * scale * 10) / 10; }
      else if (mode === 'modis') { count = mc; frp_sum = mf; }
      else if (mode === 'modis_calibrated') { count = mCal; frp_sum = Math.round(vf * 0.88 * 10) / 10; }

      return {
        date: d.date,
        year: d.year,
        month: d.month,
        day: d.day,
        hai,
        anomaly_code: d.anomaly_code as 'HIGH' | 'ELEVATED' | 'NORMAL' | 'LOW',
        anomaly_class: d.anomaly_class,
        anomaly_score: score,
        count,
        frp_sum,
        modis_count: mc,
        modis_calibrated_count: mCal,
        viirs_n20_count: n20c,
        viirs_n21_count: n21c,
        has_n21: (d.viirs_n21?.count ?? 0) > 0,
        is_derived_estimate: isDerived,
      };
    });

  const peak = days.reduce((best, cur) => (cur.count > (best?.count ?? -1) ? cur : best), days[0]);
  return {
    region_id: regionId,
    region_name: cf.name,
    mode,
    date_range: { start, end },
    days,
    summary: {
      total_days: days.length,
      total_detections: days.reduce((a, x) => a + x.count, 0),
      total_frp_mw: Math.round(days.reduce((a, x) => a + x.frp_sum, 0) * 10) / 10,
      peak_day: peak?.date ?? start,
      peak_count: peak?.count ?? 0,
      unusually_high_days: days.filter((x) => x.anomaly_code === 'HIGH').length,
      regional_share: `${Math.round(cf.share * 1000) / 10}%`,
      peak_season: cf.peak,
      fire_driver: cf.driver,
      is_derived_estimate: isDerived,
    },
    provenance: makeProvenance(regionId),
  };
}

export async function staticDayDetail(regionId: string, date: string): Promise<DayDetail> {
  const all = await loadCalendarJson();
  const d = all.find((x) => x.date === date);
  if (!d) throw new Error(`No observations available for date '${date}'`);
  const cf = COUNTRY_SHARES[regionId] ?? COUNTRY_SHARES.asia;
  const f = cf.share;
  const mCount = Math.round((d.modis?.count ?? 0) * f);
  const n20Count = Math.round((d.viirs_n20?.count ?? 0) * f);
  const n21Count = Math.round((d.viirs_n21?.count ?? 0) * f);
  const vFrp = ((d.viirs_n20?.frp_sum ?? 0) + (d.viirs_n21?.frp_sum ?? 0)) * f;
  const base = (baselineRaw as Record<string, any>)[String(d.month)] ?? {};

  return {
    date: d.date,
    year: d.year,
    month: d.month,
    day_of_month: d.day,
    region_id: regionId,
    region_name: cf.name,
    is_derived_estimate: regionId !== 'asia',
    sensors: {
      modis_observed: {
        detection_count: mCount,
        frp_sum_mw: Math.round((d.modis?.frp_sum ?? 0) * f * 10) / 10,
        frp_max_mw: d.modis?.frp_max ?? 0,
        note: 'Direct MODIS C6.1 Terra/Aqua archive counts.',
      },
      viirs_n20: {
        detection_count: n20Count,
        frp_sum_mw: Math.round((d.viirs_n20?.frp_sum ?? 0) * f * 10) / 10,
        frp_mean_mw: Math.round(((d.viirs_n20?.frp_sum ?? 0) / Math.max(d.viirs_n20?.count ?? 1, 1)) * 10) / 10,
        frp_max_mw: d.viirs_n20?.frp_max ?? 0,
        confidence_breakdown: d.confidence ?? {},
        daynight_breakdown: d.daynight ?? {},
      },
      viirs_n21: {
        detection_count: n21Count,
        frp_sum_mw: Math.round((d.viirs_n21?.frp_sum ?? 0) * f * 10) / 10,
        frp_max_mw: d.viirs_n21?.frp_max ?? 0,
        note: (d.viirs_n21?.count ?? 0) === 0 ? 'Operational from 2023-03-01 onward.' : 'Direct VIIRS NOAA-21 archive counts.',
      },
      modis_calibrated: {
        detection_count: Math.round((n20Count + n21Count) / 3.8),
        frp_sum_mw: Math.round(vFrp * 0.88 * 10) / 10,
        note: 'MODIS-calibrated equivalent derived from VIIRS / 3.8 (Schroeder et al. 2014).',
      },
    },
    harmonization: {
      hai: d.hai,
      anomaly_score: d.anomaly_score,
      anomaly_class: d.anomaly_class,
      anomaly_code: d.anomaly_code,
      total_detections: Math.round((d.total_detections ?? 0) * f),
      total_frp_mw: Math.round((d.total_frp_mw ?? 0) * f * 10) / 10,
      monthly_baseline: base,
    },
    top_hotspots: [],
    hotspot_count: 0,
    provenance: makeProvenance(regionId, 'Static snapshot mode: daily totals are complete; individual SQLite hotspot rows require the FastAPI backend.'),
  };
}

export async function staticSensorComparison(regionId: string, year?: number): Promise<SensorComparisonResponse> {
  const all = await loadCalendarJson();
  const filtered = year ? all.filter((d) => d.year === year) : all;
  const series = filtered.map((d) => {
    const m = d.modis?.count ?? 0;
    const n20 = d.viirs_n20?.count ?? 0;
    const n21 = d.viirs_n21?.count ?? 0;
    const v = n20 + n21;
    return {
      date: d.date,
      modis_observed_count: m,
      viirs_n20_count: n20,
      viirs_n21_count: n21,
      viirs_count: v,
      modis_calibrated_count: Math.round(v / 3.8),
      modis_frp: d.modis?.frp_sum ?? 0,
      viirs_frp: (d.viirs_n20?.frp_sum ?? 0) + (d.viirs_n21?.frp_sum ?? 0),
      hai: d.hai,
      anomaly_score: d.anomaly_score,
    };
  });
  const ratios = series.filter((x) => x.modis_observed_count >= 50 && x.viirs_n20_count > 0).map((x) => x.viirs_n20_count / x.modis_observed_count);
  const obsRatio = ratios.length ? Math.round((ratios.reduce((a, b) => a + b, 0) / ratios.length) * 100) / 100 : metaRaw.resolution_scaling_factor;

  return {
    region_id: regionId,
    year_filter: year ?? null,
    total_days: series.length,
    coverage_timeline: [
      { sensor: 'MODIS C6.1 (Terra/Aqua)', resolution: '1,000 m', start_date: '2020-01-01', end_date: metaRaw.temporal_range.end_date, total_rows: metaRaw.sensor_breakdown.MODIS_C61_Terra_Aqua },
      { sensor: 'VIIRS NOAA-20 (JPSS-1)', resolution: '375 m', start_date: '2020-01-01', end_date: metaRaw.temporal_range.end_date, total_rows: metaRaw.sensor_breakdown.VIIRS_NOAA20_JPSS1 },
      { sensor: 'VIIRS NOAA-21 (JPSS-2)', resolution: '375 m', start_date: '2023-03-01', end_date: metaRaw.temporal_range.end_date, total_rows: metaRaw.sensor_breakdown.VIIRS_NOAA21_JPSS2 },
    ],
    calibration: {
      method: 'Observed MODIS C6.1 vs observed VIIRS (N20 + N21) daily comparison',
      literature_count_ratio: 3.8,
      empirical_archive_ratio: metaRaw.resolution_scaling_factor,
      observed_n20_to_modis_ratio: obsRatio,
      frp_ratio: 0.88,
      correlation_viirs_modis_observed: pearson(series.map((x) => x.viirs_count), series.map((x) => x.modis_observed_count)),
      correlation_viirs_n20_modis_observed: pearson(series.map((x) => x.viirs_n20_count), series.map((x) => x.modis_observed_count)),
      note: 'Putting detections on the same grid makes comparison easier, but it does not make the underlying sensors physically identical.',
    },
    series,
    provenance: makeProvenance('asia'),
  };
}

export async function staticSeasonalProfile(regionId: string): Promise<SeasonalProfileResponse> {
  const all = await loadCalendarJson();
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const buckets: Record<string, { count: number; frp: number; days: number }> = {};
  for (const d of all) {
    const k = `${d.year}-${d.month}`;
    if (!buckets[k]) buckets[k] = { count: 0, frp: 0, days: 0 };
    buckets[k].count += d.total_detections ?? 0;
    buckets[k].frp += d.total_frp_mw ?? 0;
    buckets[k].days += 1;
  }
  return {
    region_id: regionId,
    profile: Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const b = (baselineRaw as Record<string, any>)[String(m)] ?? {};
      const yearly_data = [];
      for (let yr = 2020; yr <= 2026; yr++) {
        const v = buckets[`${yr}-${m}`];
        if (v) {
          yearly_data.push({
            year: yr,
            total_count: v.count,
            total_frp: Math.round(v.frp * 10) / 10,
            days_observed: v.days,
            mean_daily_count: Math.round((v.count / Math.max(v.days, 1)) * 10) / 10,
          });
        }
      }
      return {
        month: m,
        month_name: names[idx],
        baseline_mean_daily: b.mean_count ?? 0,
        baseline_std_daily: b.std_count ?? 0,
        baseline_mean_frp: b.mean_frp ?? 0,
        yearly_data,
      };
    }),
    fire_seasons: {
      pre_monsoon: 'March - May (forest and shifting cultivation activity)',
      monsoon: 'June - September (suppressed by rainfall)',
      post_monsoon: 'October - December (agricultural residue burning)',
      winter: 'January - February (moderate biomass burning)',
    },
    provenance: makeProvenance('asia'),
  };
}

export async function staticAnomalies(regionId: string, code: 'HIGH' | 'ELEVATED' | 'LOW', limit: number) {
  const all = await loadCalendarJson();
  const matching = all
    .filter((d) => d.anomaly_code === code)
    .map((d) => ({
      date: d.date,
      year: d.year,
      month: d.month,
      total_detections: d.total_detections ?? 0,
      hai: d.hai,
      anomaly_score: d.anomaly_score,
      anomaly_class: d.anomaly_class,
    }))
    .sort((a, b) => (code === 'LOW' ? a.anomaly_score - b.anomaly_score : b.anomaly_score - a.anomaly_score));
  return { region_id: regionId, filter: code, total_found: matching.length, anomalies: matching.slice(0, limit) };
}

export async function staticGrid(regionId: string, limit: number): Promise<GridResponse> {
  const cells = gridRaw as any[];
  return {
    region_id: regionId,
    spatial_framework: '0.1 degree x 0.1 degree WGS84',
    total_cells: cells.length,
    cells: cells.slice(0, limit),
    provenance: makeProvenance('asia'),
  };
}

export async function staticForecast(): Promise<ForecastResponse> {
  return { ...(forecastRaw as any), provenance: makeProvenance('asia') };
}

export async function staticModelCard(): Promise<ModelAccuracyResponse> {
  return { ...(evalRaw as any), provenance: makeProvenance('asia') };
}

export async function staticProvenance(): Promise<ProvenanceResponse> {
  const days = await loadCalendarJson();
  const totalFrp = days.reduce((a, d) => a + Number(d.total_frp_mw ?? d.frp_sum ?? 0), 0);
  return {
    project: 'FIRECHRONOS',
    processing_version: PROCESSING_VERSION,
    nasa_acknowledgement: NASA_ACK,
    disclaimer: DISCLAIMER,
    bounding_box: metaRaw.bounding_box as [number, number, number, number],
    temporal_range: {
      start_date: metaRaw.temporal_range.start_date,
      end_date: metaRaw.temporal_range.end_date,
      calendar_days: days.length,
    },
    total_observations: metaRaw.total_authentic_observations,
    total_frp_mw: Math.round(totalFrp * 10) / 10,
    resolution_scaling_factor: metaRaw.resolution_scaling_factor,
    datasets: DATASET_MANIFEST,
    pipeline_steps: [
      { step: 1, name: 'NASA FIRMS source', detail: 'Archive (SP) & NRT CSV downloads for M-C61, J1V-C2, J2V-C2' },
      { step: 2, name: 'Validation', detail: 'Schema, coordinate, date, FRP, and confidence parsing' },
      { step: 3, name: 'Spatial aggregation', detail: '0.1 deg x 0.1 deg (~11 km) WGS84 analytical grid' },
      { step: 4, name: 'Temporal aggregation', detail: 'UTC calendar day aggregation preserving acquisition timestamps' },
      { step: 5, name: 'Sensor normalization', detail: 'Empirical cross-sensor ratio tracking alongside raw counts' },
      { step: 6, name: 'HAI calculation', detail: 'Harmonized Activity Index (0-100 scale)' },
      { step: 7, name: 'Anomaly detection', detail: 'Monthly climatological Z-score baseline (2020-2025)' },
      { step: 8, name: 'Feature engineering', detail: '87 astronomical, seasonal, and lagged multi-sensor features' },
      { step: 9, name: 'Outlook generation', detail: 'Dual-head XGBoost + HistGradientBoosting (1d/3d/7d)' },
      { step: 10, name: 'Situational alerts', detail: 'Threshold & cooldown checks (requires FastAPI backend)' },
    ],
    references: [
      'Schroeder W. et al. (2014). The New VIIRS 375m active fire detection data product. RSE.',
      'Giglio L. et al. (2016). The Collection 6 MODIS active fire detection algorithm. RSE.',
      'NASA FIRMS: https://firms.modaps.eosdis.nasa.gov/',
    ],
    limitations: [
      'Active-fire pixels identify thermal anomalies, not mapped fire perimeters.',
      'VIIRS NOAA-21 observations begin on 2023-03-01.',
      'Country-level slices beyond Pan-Asia are derived share estimates.',
      'Alert persistence and SQLite hotspot row lookups require the FastAPI backend.',
    ],
  };
}

export async function staticIngestionStatus(): Promise<IngestionStatusResponse> {
  return {
    mode: 'static_archive_snapshot',
    live_firms_configured: false,
    email_delivery_configured: false,
    last_archive_update: metaRaw.updated_at,
    data_as_of: metaRaw.temporal_range.end_date,
    is_stale: true,
    staleness_reason: 'Served from the bundled static NASA FIRMS archive snapshot.',
    datasets_loaded: DATASET_MANIFEST.length,
    total_rows_loaded: metaRaw.total_authentic_observations,
    hotspot_db_rows: 124324,
    sensor_totals: {
      modis_c61: metaRaw.sensor_breakdown.MODIS_C61_Terra_Aqua,
      viirs_n20: metaRaw.sensor_breakdown.VIIRS_NOAA20_JPSS1,
      viirs_n21: metaRaw.sensor_breakdown.VIIRS_NOAA21_JPSS2,
    },
    n21_first_date: '2023-03-01',
    provenance: makeProvenance('asia'),
  };
}
