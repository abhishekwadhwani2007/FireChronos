export type DataStatus =
  | 'live'
  | 'archive'
  | 'stale'
  | 'demo_fixture'
  | 'loading'
  | 'empty'
  | 'error'
  | 'unavailable';

export type CalendarMode =
  | 'harmonized'
  | 'viirs'
  | 'viirs_n20'
  | 'viirs_n21'
  | 'modis'
  | 'modis_calibrated';

export type ViewId =
  | 'overview'
  | 'map'
  | 'calendar'
  | 'outlook'
  | 'lab'
  | 'trends'
  | 'data';

export type UserMode = 'tactical' | 'research';

export interface Provenance {
  source: string;
  product: string;
  sensor: string;
  generated_at: string;
  data_as_of: string;
  processing_version: string;
  is_stale: boolean;
  data_quality: string;
  is_derived_estimate: boolean;
  provenance_note: string;
  disclaimer: string;
}

export interface RegionMeta {
  id: string;
  name: string;
  bbox: [number, number, number, number];
  direct_observation: boolean;
  coverage_status: string;
  description: string;
}

export interface HealthResponse {
  status: string;
  calendar_days: number;
  total_detections: number;
  total_frp_mw: number;
  date_range: { start_date: string; end_date: string };
  data_as_of: string;
  is_stale: boolean;
  hotspot_db_available: boolean;
  live_firms_configured: boolean;
  processing_version: string;
}

export interface DatasetManifestItem {
  dataset_id: string;
  sensor: string;
  satellite: string;
  product: string;
  product_tier: string;
  resolution: string;
  start_date: string;
  end_date: string;
  row_count: number;
  processing_version: string;
  data_quality: string;
  source_files: string[];
}

export interface IngestionStatusResponse {
  mode: string;
  live_firms_configured: boolean;
  email_delivery_configured: boolean;
  last_archive_update: string | null;
  data_as_of: string;
  is_stale: boolean;
  staleness_reason: string;
  datasets_loaded: number;
  total_rows_loaded: number;
  hotspot_db_rows: number;
  sensor_totals: {
    modis_c61: number;
    viirs_n20: number;
    viirs_n21: number;
  };
  n21_first_date: string | null;
  provenance: Provenance;
}

export interface ProvenanceResponse {
  project: string;
  processing_version: string;
  nasa_acknowledgement: string;
  disclaimer: string;
  bounding_box: [number, number, number, number];
  temporal_range: {
    start_date: string;
    end_date: string;
    calendar_days: number;
  };
  total_observations: number;
  total_frp_mw: number;
  resolution_scaling_factor: number;
  datasets: DatasetManifestItem[];
  pipeline_steps: { step: number; name: string; detail: string }[];
  references: string[];
  limitations: string[];
}

export interface AlertSubscription {
  id: number;
  region_id: string;
  alert_type: 'observed_activity' | 'predicted_activity' | 'data_quality';
  name: string;
  hai_threshold: number | null;
  anomaly_threshold: number | null;
  probability_threshold: number | null;
  sensor_scope: 'harmonized' | 'viirs_n20' | 'viirs_n21' | 'modis';
  channel: 'in_app' | 'email';
  cooldown_hours: number;
  enabled: boolean;
  created_at: string;
  last_triggered_at: string | null;
}

export interface AlertCreatePayload {
  region_id: string;
  alert_type: 'observed_activity' | 'predicted_activity' | 'data_quality';
  name: string;
  hai_threshold?: number | null;
  anomaly_threshold?: number | null;
  probability_threshold?: number | null;
  sensor_scope?: 'harmonized' | 'viirs_n20' | 'viirs_n21' | 'modis';
  channel?: 'in_app' | 'email';
  cooldown_hours?: number;
  enabled?: boolean;
}

export interface NotificationItem {
  id: number;
  alert_id: number | null;
  region_id: string;
  alert_type: string;
  channel: string;
  title: string;
  message: string;
  status: string;
  is_test: boolean;
  created_at: string;
}

export interface OverviewResponse {
  region: RegionMeta;
  latest_date: string;
  latest_hai: number;
  latest_anomaly_code: 'HIGH' | 'ELEVATED' | 'NORMAL' | 'LOW';
  latest_anomaly_class: string;
  latest_anomaly_score: number;
  latest_detections: number;
  latest_frp_mw: number;
  latest_sensors: {
    modis: number;
    viirs_n20: number;
    viirs_n21: number;
  };
  archive_totals: {
    calendar_days: number;
    total_detections: number;
    total_frp_mw: number;
    anomaly_counts: Record<string, number>;
  };
  top_grid_cells: GridCell[];
  active_alert_count: number;
  recent_notifications: NotificationItem[];
  provenance: Provenance;
}

export interface DayRecord {
  date: string;
  year: number;
  month: number;
  day: number;
  hai: number;
  anomaly_code: 'HIGH' | 'ELEVATED' | 'NORMAL' | 'LOW';
  anomaly_class: string;
  anomaly_score: number;
  count: number;
  frp_sum: number;
  modis_count: number;
  modis_calibrated_count?: number;
  viirs_n20_count?: number;
  viirs_n21_count?: number;
  has_n21?: boolean;
  is_derived_estimate?: boolean;
}

export interface CalendarResponse {
  region_id: string;
  region_name?: string;
  mode: CalendarMode;
  date_range: { start: string; end: string };
  days: DayRecord[];
  summary: {
    total_days: number;
    total_detections: number;
    total_frp_mw: number;
    peak_day: string;
    peak_count: number;
    unusually_high_days: number;
    regional_share?: string;
    peak_season?: string;
    fire_driver?: string;
    is_derived_estimate?: boolean;
  };
  provenance?: Provenance;
}

export interface Hotspot {
  latitude: number;
  longitude: number;
  acq_time: string;
  satellite: string;
  instrument?: string;
  confidence: string;
  frp: number;
  brightness: number;
  daynight: string;
}

export interface DayDetail {
  date: string;
  year: number;
  month: number;
  day_of_month: number;
  region_id?: string;
  region_name?: string;
  is_derived_estimate?: boolean;
  sensors: {
    modis_observed?: {
      detection_count: number;
      frp_sum_mw: number;
      frp_max_mw: number;
      note: string;
    };
    viirs_n20: {
      detection_count: number;
      frp_sum_mw: number;
      frp_mean_mw: number;
      frp_max_mw: number;
      confidence_breakdown: { high?: number; nominal?: number; low?: number };
      daynight_breakdown: { day?: number; night?: number };
    };
    viirs_n21?: {
      detection_count: number;
      frp_sum_mw: number;
      frp_max_mw: number;
      note: string;
    };
    modis_calibrated: {
      detection_count: number;
      frp_sum_mw: number;
      note: string;
    };
  };
  harmonization: {
    hai: number;
    anomaly_score: number;
    anomaly_class: string;
    anomaly_code: string;
    total_detections?: number;
    total_frp_mw?: number;
    monthly_baseline?: {
      month?: number;
      mean_count?: number;
      std_count?: number;
      mean_frp?: number;
      std_frp?: number;
    };
  };
  top_hotspots: Hotspot[];
  hotspot_count?: number;
  provenance?: Provenance;
}

export interface SensorComparisonDay {
  date: string;
  modis_observed_count: number;
  viirs_n20_count: number;
  viirs_n21_count: number;
  viirs_count: number;
  modis_calibrated_count: number;
  modis_frp: number;
  viirs_frp: number;
  hai: number;
  anomaly_score: number;
}

export interface SensorComparisonResponse {
  region_id: string;
  year_filter: number | null;
  total_days: number;
  coverage_timeline: {
    sensor: string;
    resolution: string;
    start_date: string;
    end_date: string;
    total_rows: number;
  }[];
  calibration: {
    method: string;
    literature_count_ratio: number;
    empirical_archive_ratio: number;
    observed_n20_to_modis_ratio: number;
    frp_ratio: number;
    correlation_viirs_modis_observed: number | null;
    correlation_viirs_n20_modis_observed: number | null;
    note: string;
  };
  series: SensorComparisonDay[];
  provenance?: Provenance;
}

export interface MonthlyBaseline {
  month: number;
  month_name: string;
  baseline_mean_daily: number;
  baseline_std_daily: number;
  baseline_mean_frp?: number;
  yearly_data: {
    year: number;
    total_count: number;
    total_frp: number;
    days_observed: number;
    mean_daily_count: number;
  }[];
}

export interface SeasonalProfileResponse {
  region_id: string;
  profile: MonthlyBaseline[];
  fire_seasons: Record<string, string>;
  provenance?: Provenance;
}

export interface GridCell {
  lat: number;
  lon: number;
  count: number;
  frp_sum: number;
}

export interface GridResponse {
  region_id: string;
  spatial_framework: string;
  total_cells: number;
  cells: GridCell[];
  provenance?: Provenance;
}

export interface ForecastCorridor {
  id: string;
  name: string;
  countries: string[];
  centroid: [number, number];
  risk_tier: 'CRITICAL' | 'ELEVATED' | 'NOMINAL' | 'SUPPRESSED';
  share_percentage: number;
  predicted_hotspots: number;
  predicted_frp_mw: number;
  primary_driver: string;
  key_zones: string[];
  coordinates_sample: [number, number][];
}

export interface ForecastDay {
  date: string;
  day_offset: number;
  day_of_week: string;
  predicted_hai: number;
  confidence_interval_low: number;
  confidence_interval_high: number;
  high_anomaly_probability: number;
  risk_tier: 'CRITICAL' | 'ELEVATED' | 'NOMINAL' | 'SUPPRESSED';
  color: string;
  alert_code: string;
  expected_seasonal_baseline: number;
  total_estimated_hotspots?: number;
  dominant_corridor?: string;
  center_of_mass?: [number, number];
  corridors?: ForecastCorridor[];
}

export interface ForecastResponse {
  generated_at: string;
  anchor_date: string;
  region_id: string;
  forecast_horizon_days: number;
  model_metadata: {
    architecture: string;
    regression_mae: number;
    regression_r2: number;
    classifier_roc_auc: number;
    classifier_high_precision: number;
    classifier_accuracy: number;
    validation_strategy: string;
    sensor_foundation: string;
  };
  forecasts: ForecastDay[];
  disclaimer?: string;
  provenance?: Provenance;
}

export interface ThresholdPoint {
  precision: number;
  recall: number;
  f1: number;
  accuracy: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}

export interface ModelAccuracyResponse {
  schema_version: string;
  project: string;
  challenge: string;
  region: string;
  architecture: string;
  evaluation_methodology: string;
  data_source: string;
  sample_counts: {
    total_days: number;
    train_days: number;
    test_days: number;
    feature_count: number;
  };
  classifier_head: {
    model: string;
    target: string;
    roc_auc: number;
    high_precision_operating_point: ThresholdPoint & { threshold: number };
    balanced_operating_point: ThresholdPoint & { threshold: number };
    threshold_curve?: Record<string, ThresholdPoint>;
    verification_statement: string;
  };
  regressor_head: {
    model: string;
    target: string;
    horizon_1d: { mae: number; rmse: number; r2: number };
    multi_horizon: Record<string, { horizon_days: number; mae: number; rmse: number; r2: number }>;
  };
  top_features: string[];
  provenance?: Provenance;
}
