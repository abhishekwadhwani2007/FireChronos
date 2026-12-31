import {
  AlertCreatePayload,
  AlertSubscription,
  CalendarMode,
  CalendarResponse,
  DayDetail,
  ForecastResponse,
  GridResponse,
  HealthResponse,
  IngestionStatusResponse,
  ModelAccuracyResponse,
  NotificationItem,
  OverviewResponse,
  ProvenanceResponse,
  RegionMeta,
  SeasonalProfileResponse,
  SensorComparisonResponse,
} from './types';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(detail, res.status);
  }
  return res.json() as Promise<T>;
}

async function apiSend<T>(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) detail = String(data.detail);
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(detail, res.status);
  }
  return res.json() as Promise<T>;
}

export const fetchHealth = () => apiGet<HealthResponse>('/health');
export const fetchIngestionStatus = () => apiGet<IngestionStatusResponse>('/ingestion/status');
export const fetchProvenance = () => apiGet<ProvenanceResponse>('/provenance');
export const fetchRegions = () => apiGet<RegionMeta[]>('/regions');
export const fetchOverview = (region = 'asia') => apiGet<OverviewResponse>(`/regions/${region}/overview`);

export const fetchCalendar = (
  region = 'asia',
  start = '2020-01-01',
  end = '2026-11-13',
  mode: CalendarMode = 'harmonized'
) => apiGet<CalendarResponse>(`/regions/${region}/calendar?from=${start}&to=${end}&mode=${mode}`);

export const fetchDayDetail = (region = 'asia', date: string) =>
  apiGet<DayDetail>(`/regions/${region}/day/${date}`);

export const fetchSensorComparison = (region = 'asia', year?: number) =>
  apiGet<SensorComparisonResponse>(
    `/regions/${region}/sensor-comparison${year ? `?year=${year}` : ''}`
  );

export const fetchSeasonalProfile = (region = 'asia') =>
  apiGet<SeasonalProfileResponse>(`/regions/${region}/seasonal-profile`);

export const fetchAnomalies = (
  region = 'asia',
  code: 'HIGH' | 'ELEVATED' | 'LOW' = 'HIGH',
  limit = 15
) =>
  apiGet<{
    region_id: string;
    filter: string;
    total_found: number;
    anomalies: {
      date: string;
      year: number;
      month: number;
      total_detections: number;
      hai: number;
      anomaly_score: number;
      anomaly_class: string;
    }[];
  }>(`/regions/${region}/anomalies?code=${code}&limit=${limit}`);

export const fetchGrid = (region = 'asia', limit = 2500) =>
  apiGet<GridResponse>(`/regions/${region}/grid?limit=${limit}`);

export const fetchForecast = (region = 'asia') =>
  apiGet<ForecastResponse>(`/regions/${region}/forecast`);

export const fetchModelCard = (region = 'asia') =>
  apiGet<ModelAccuracyResponse>(`/regions/${region}/model-card`);

export const fetchModelAccuracy = fetchModelCard;

export const fetchAlerts = () =>
  apiGet<{ alerts: AlertSubscription[]; email_delivery_configured: boolean; note: string }>('/alerts');

export const createAlert = (payload: AlertCreatePayload) =>
  apiSend<AlertSubscription>('/alerts', 'POST', payload);

export const updateAlert = (id: number, patch: Partial<AlertCreatePayload>) =>
  apiSend<AlertSubscription>(`/alerts/${id}`, 'PATCH', patch);

export const deleteAlert = (id: number) =>
  apiSend<{ deleted: boolean; id: number }>(`/alerts/${id}`, 'DELETE');

export const fetchNotifications = (limit = 50) =>
  apiGet<{ notifications: NotificationItem[] }>(`/notifications?limit=${limit}`);

export const sendTestNotification = (payload: {
  alert_id?: number | null;
  region_id: string;
  alert_type: 'observed_activity' | 'predicted_activity' | 'data_quality';
  channel: 'in_app' | 'email';
}) => apiSend<NotificationItem>('/notifications/test', 'POST', payload);
