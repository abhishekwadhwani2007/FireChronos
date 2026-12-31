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
import {
  staticAnomalies,
  staticCalendar,
  staticDayDetail,
  staticForecast,
  staticGrid,
  staticHealth,
  staticIngestionStatus,
  staticModelCard,
  staticOverview,
  staticProvenance,
  staticRegions,
  staticSeasonalProfile,
  staticSensorComparison,
} from './staticArchive';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function apiGetOrArchive<T>(path: string, archiveFallback: () => Promise<T>): Promise<T> {
  try {
    const res = await fetch(`${API_BASE}${path}`);
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      return (await res.json()) as T;
    }
    // Static hosts (e.g. Embarko node server.js) return 404 or index.html for /api/*
    if (res.status === 404 || res.status === 405 || res.status === 502 || res.status === 503 || contentType.includes('text/html')) {
      return await archiveFallback();
    }
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(detail, res.status);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    return await archiveFallback();
  }
}

async function apiSend<T>(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/html')) {
    throw new ApiError('Alert persistence requires the FastAPI backend server.', 503);
  }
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

export const fetchHealth = () =>
  apiGetOrArchive<HealthResponse>('/health', staticHealth);

export const fetchIngestionStatus = () =>
  apiGetOrArchive<IngestionStatusResponse>('/ingestion/status', staticIngestionStatus);

export const fetchProvenance = () =>
  apiGetOrArchive<ProvenanceResponse>('/provenance', staticProvenance);

export const fetchRegions = () =>
  apiGetOrArchive<RegionMeta[]>('/regions', staticRegions);

export const fetchOverview = (region = 'asia') =>
  apiGetOrArchive<OverviewResponse>(`/regions/${region}/overview`, () => staticOverview(region));

export const fetchCalendar = (
  region = 'asia',
  start = '2020-01-01',
  end = '2026-11-13',
  mode: CalendarMode = 'harmonized'
) =>
  apiGetOrArchive<CalendarResponse>(
    `/regions/${region}/calendar?from=${start}&to=${end}&mode=${mode}`,
    () => staticCalendar(region, start, end, mode)
  );

export const fetchDayDetail = (region = 'asia', date: string) =>
  apiGetOrArchive<DayDetail>(`/regions/${region}/day/${date}`, () => staticDayDetail(region, date));

export const fetchSensorComparison = (region = 'asia', year?: number) =>
  apiGetOrArchive<SensorComparisonResponse>(
    `/regions/${region}/sensor-comparison${year ? `?year=${year}` : ''}`,
    () => staticSensorComparison(region, year)
  );

export const fetchSeasonalProfile = (region = 'asia') =>
  apiGetOrArchive<SeasonalProfileResponse>(
    `/regions/${region}/seasonal-profile`,
    () => staticSeasonalProfile(region)
  );

export const fetchAnomalies = (
  region = 'asia',
  code: 'HIGH' | 'ELEVATED' | 'LOW' = 'HIGH',
  limit = 15
) =>
  apiGetOrArchive<{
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
  }>(`/regions/${region}/anomalies?code=${code}&limit=${limit}`, () =>
    staticAnomalies(region, code, limit)
  );

export const fetchGrid = (region = 'asia', limit = 2500) =>
  apiGetOrArchive<GridResponse>(`/regions/${region}/grid?limit=${limit}`, () => staticGrid(region, limit));

export const fetchForecast = (region = 'asia') =>
  apiGetOrArchive<ForecastResponse>(`/regions/${region}/forecast`, staticForecast);

export const fetchModelCard = (region = 'asia') =>
  apiGetOrArchive<ModelAccuracyResponse>(`/regions/${region}/model-card`, staticModelCard);

export const fetchModelAccuracy = fetchModelCard;

export const fetchAlerts = () =>
  apiGetOrArchive<{ alerts: AlertSubscription[]; email_delivery_configured: boolean; note: string }>(
    '/alerts',
    async () => ({
      alerts: [],
      email_delivery_configured: false,
      note: 'Static archive mode: saving alert subscriptions requires the FastAPI backend.',
    })
  );

export const createAlert = (payload: AlertCreatePayload) =>
  apiSend<AlertSubscription>('/alerts', 'POST', payload);

export const updateAlert = (id: number, patch: Partial<AlertCreatePayload>) =>
  apiSend<AlertSubscription>(`/alerts/${id}`, 'PATCH', patch);

export const deleteAlert = (id: number) =>
  apiSend<{ deleted: boolean; id: number }>(`/alerts/${id}`, 'DELETE');

export const fetchNotifications = (limit = 50) =>
  apiGetOrArchive<{ notifications: NotificationItem[] }>(
    `/notifications?limit=${limit}`,
    async () => ({ notifications: [] })
  );

export const sendTestNotification = (payload: {
  alert_id?: number | null;
  region_id: string;
  alert_type: 'observed_activity' | 'predicted_activity' | 'data_quality';
  channel: 'in_app' | 'email';
}) => apiSend<NotificationItem>('/notifications/test', 'POST', payload);
