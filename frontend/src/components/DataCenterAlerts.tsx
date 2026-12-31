import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Database,
  Download,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  createAlert,
  deleteAlert,
  fetchAlerts,
  fetchCalendar,
  fetchIngestionStatus,
  fetchNotifications,
  fetchProvenance,
  sendTestNotification,
  updateAlert,
} from '../api';
import {
  AlertSubscription,
  IngestionStatusResponse,
  NotificationItem,
  ProvenanceResponse,
} from '../types';

export const DataCenterAlerts: React.FC = () => {
  const [provenance, setProvenance] = useState<ProvenanceResponse | null>(null);
  const [ingestion, setIngestion] = useState<IngestionStatusResponse | null>(null);
  const [alerts, setAlerts] = useState<AlertSubscription[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Alert creation form state
  const [name, setName] = useState('Pan-Asia elevated activity');
  const [regionId, setRegionId] = useState('asia');
  const [alertType, setAlertType] = useState<'observed_activity' | 'predicted_activity' | 'data_quality'>('observed_activity');
  const [haiThreshold, setHaiThreshold] = useState(60);
  const [channel, setChannel] = useState<'in_app' | 'email'>('in_app');
  const [cooldown, setCooldown] = useState(12);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [prov, ing, al, nf] = await Promise.all([
        fetchProvenance(),
        fetchIngestionStatus(),
        fetchAlerts(),
        fetchNotifications(30),
      ]);
      setProvenance(prov);
      setIngestion(ing);
      setAlerts(al.alerts);
      setEmailConfigured(al.email_delivery_configured);
      setNotifications(nf.notifications);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Data Center.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      const cal = await fetchCalendar('asia', '2020-01-01', '2026-11-13', 'harmonized');
      const headers = [
        'date', 'year', 'month', 'day', 'hai', 'anomaly_code', 'anomaly_score',
        'total_detections', 'frp_sum_mw', 'modis_observed', 'viirs_n20', 'viirs_n21', 'modis_calibrated_eq',
      ];
      const rows = cal.days.map((d) => [
        d.date, d.year, d.month, d.day, d.hai, d.anomaly_code, d.anomaly_score,
        d.count, d.frp_sum, d.modis_count, d.viirs_n20_count ?? 0, d.viirs_n21_count ?? 0, d.modis_calibrated_count ?? 0,
      ]);
      const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'FIRECHRONOS_PanAsia_Archive_2020_2026.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice(null);
    try {
      const created = await createAlert({
        region_id: regionId,
        alert_type: alertType,
        name: name.trim(),
        hai_threshold: haiThreshold,
        channel,
        cooldown_hours: cooldown,
        enabled: true,
      });
      setAlerts((prev) => [created, ...prev]);
      setNotice(`Created alert "${created.name}".`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Failed to create alert.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTestNotification = async (alert?: AlertSubscription) => {
    setNotice(null);
    try {
      const notif = await sendTestNotification({
        alert_id: alert?.id ?? null,
        region_id: alert?.region_id ?? regionId,
        alert_type: alert?.alert_type ?? alertType,
        channel: alert?.channel ?? channel,
      });
      setNotifications((prev) => [notif, ...prev]);
      setNotice(notif.message);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Test notification failed.');
    }
  };

  if (loading) {
    return (
      <div className="rounded-md border border-[#18233C] bg-[#090E1D] p-10 text-center font-mono text-sm text-[#94A3B8]">
        Loading provenance manifest &amp; alert records…
      </div>
    );
  }

  if (error || !provenance || !ingestion) {
    return (
      <div className="rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 p-6 text-sm text-[#FCA5A5] flex items-start gap-2.5" data-testid="data-center-error">
        <AlertTriangle className="h-5 w-5 shrink-0" />
        <span>{error ?? 'Data center unavailable.'}</span>
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="data-center-alerts">
      {/* Header */}
      <div className="rounded-md border border-[#18233C] bg-[#090E1D] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#38BDF8] flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5" />
            Provenance Manifest &amp; Situational Alerts
          </div>
          <h1 className="font-display text-3xl font-bold text-white mt-0.5">
            NASA Data Center &amp; Alerts
          </h1>
          <p className="text-xs text-[#94A3B8] mt-1">{provenance.nasa_acknowledgement}</p>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          disabled={exporting}
          data-testid="data-center-export-csv"
          className="inline-flex items-center gap-2 rounded-md border border-[#18233C] bg-[#10182E] px-4 py-2.5 text-xs font-mono font-semibold text-white hover:border-[#38BDF8]/60 disabled:opacity-50"
        >
          <Download className="h-4 w-4 text-[#38BDF8]" />
          {exporting ? 'Preparing CSV…' : 'Export Archive CSV'}
        </button>
      </div>

      {/* System / Ingestion Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
        <div className="rounded-md border border-[#18233C] bg-[#090E1D] p-4">
          <div className="text-[10px] uppercase text-[#64748B]">Archive Snapshot</div>
          <div className="text-white font-bold text-lg mt-1">{ingestion.total_rows_loaded.toLocaleString()}</div>
          <div className="text-[10px] text-[#94A3B8] mt-0.5">
            Data as of {ingestion.data_as_of} &middot; {ingestion.hotspot_db_rows.toLocaleString()} SQLite hotspots
          </div>
        </div>

        <div className="rounded-md border border-[#18233C] bg-[#090E1D] p-4">
          <div className="text-[10px] uppercase text-[#64748B]">Live NASA FIRMS API</div>
          <div className={`font-bold text-lg mt-1 ${ingestion.live_firms_configured ? 'text-[#10B981]' : 'text-[#F59E0B]'}`}>
            {ingestion.live_firms_configured ? 'Configured' : 'Setup Required'}
          </div>
          <div className="text-[10px] text-[#94A3B8] mt-0.5">
            Requires backend FIRMS_MAP_KEY env var
          </div>
        </div>

        <div className="rounded-md border border-[#18233C] bg-[#090E1D] p-4">
          <div className="text-[10px] uppercase text-[#64748B]">Email Delivery</div>
          <div className={`font-bold text-lg mt-1 ${emailConfigured ? 'text-[#10B981]' : 'text-[#F59E0B]'}`}>
            {emailConfigured ? 'Configured' : 'In-App Only'}
          </div>
          <div className="text-[10px] text-[#94A3B8] mt-0.5">
            In-app notifications persisted locally
          </div>
        </div>
      </div>

      {/* Dataset Manifest Table */}
      <section className="rounded-md border border-[#18233C] bg-[#090E1D] p-5">
        <h2 className="font-display text-xl font-bold text-white mb-3">
          Verified Local Dataset Manifest
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead className="border-b border-[#18233C] text-[#64748B]">
              <tr>
                <th className="py-2 pr-4">Sensor</th>
                <th className="py-2 pr-4">Satellite</th>
                <th className="py-2 pr-4">Product</th>
                <th className="py-2 pr-4">Date Range</th>
                <th className="py-2 text-right">Rows</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#18233C] text-[#E2E8F0]">
              {provenance.datasets.map((ds) => (
                <tr key={ds.dataset_id}>
                  <td className="py-2.5 pr-4 font-semibold text-white">{ds.sensor}</td>
                  <td className="py-2.5 pr-4 text-[#94A3B8]">{ds.satellite}</td>
                  <td className="py-2.5 pr-4 text-[#38BDF8]">{ds.product}</td>
                  <td className="py-2.5 pr-4 text-[#94A3B8]">{ds.start_date} → {ds.end_date}</td>
                  <td className="py-2.5 text-right text-white font-semibold">{ds.row_count.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Alert Subscriptions & Notification History */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Create Alert */}
        <section className="rounded-md border border-[#18233C] bg-[#090E1D] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#FF4500]" />
              Configure Alert Subscription
            </h2>
            <button
              type="button"
              onClick={() => handleTestNotification()}
              data-testid="send-test-notification-button"
              className="rounded border border-[#38BDF8]/50 bg-[#38BDF8]/10 px-2.5 py-1 font-mono text-[10px] text-[#38BDF8] hover:bg-[#38BDF8]/20"
            >
              Send Test Alert
            </button>
          </div>

          {notice && (
            <div className="rounded border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-2 text-xs text-[#6EE7B7] flex items-start gap-2" data-testid="alert-notice">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={handleCreateAlert} className="space-y-3 text-xs">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#94A3B8] mb-1">Alert Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                data-testid="alert-name-input"
                className="w-full rounded border border-[#18233C] bg-[#040711] px-3 py-2 text-white focus:border-[#38BDF8] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#94A3B8] mb-1">Region</label>
                <select
                  value={regionId}
                  onChange={(e) => setRegionId(e.target.value)}
                  data-testid="alert-region-select"
                  className="w-full rounded border border-[#18233C] bg-[#040711] px-3 py-2 text-white"
                >
                  <option value="asia">Pan-Asia (Direct)</option>
                  <option value="india">India (Derived est.)</option>
                  <option value="pakistan">Pakistan (Derived est.)</option>
                  <option value="china">China (Derived est.)</option>
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase text-[#94A3B8] mb-1">Alert Type</label>
                <select
                  value={alertType}
                  onChange={(e) => setAlertType(e.target.value as typeof alertType)}
                  data-testid="alert-type-select"
                  className="w-full rounded border border-[#18233C] bg-[#040711] px-3 py-2 text-white"
                >
                  <option value="observed_activity">Observed activity</option>
                  <option value="predicted_activity">Predicted activity</option>
                  <option value="data_quality">Data quality / stale</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#94A3B8] mb-1">HAI Threshold</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={haiThreshold}
                  onChange={(e) => setHaiThreshold(Number(e.target.value))}
                  data-testid="alert-hai-input"
                  className="w-full rounded border border-[#18233C] bg-[#040711] px-3 py-2 font-mono text-white"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase text-[#94A3B8] mb-1">Channel</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as typeof channel)}
                  data-testid="alert-channel-select"
                  className="w-full rounded border border-[#18233C] bg-[#040711] px-3 py-2 text-white"
                >
                  <option value="in_app">In-App</option>
                  <option value="email">Email (if configured)</option>
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase text-[#94A3B8] mb-1">Cooldown (h)</label>
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={cooldown}
                  onChange={(e) => setCooldown(Number(e.target.value))}
                  data-testid="alert-cooldown-input"
                  className="w-full rounded border border-[#18233C] bg-[#040711] px-3 py-2 font-mono text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              data-testid="alert-subscription-submit-button"
              className="w-full rounded-md bg-[#FF4500] px-4 py-2.5 font-semibold text-white hover:bg-[#e03e00] disabled:opacity-50"
            >
              {submitting ? 'Saving…' : 'Create Alert Subscription'}
            </button>
          </form>

          {/* Active Subscriptions */}
          <div className="border-t border-[#18233C] pt-4 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
              Active Subscriptions ({alerts.length})
            </div>
            {alerts.length === 0 ? (
              <p className="text-xs text-[#64748B]">No alerts configured yet.</p>
            ) : (
              alerts.map((a) => (
                <div key={a.id} className="rounded border border-[#18233C] bg-[#040711] p-3 flex items-center justify-between gap-3 text-xs" data-testid={`alert-row-${a.id}`}>
                  <div>
                    <div className="font-semibold text-white">{a.name}</div>
                    <div className="font-mono text-[10px] text-[#94A3B8]">
                      {a.region_id} &middot; {a.alert_type} &middot; HAI &ge; {a.hai_threshold} &middot; {a.channel}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const updated = await updateAlert(a.id, { enabled: !a.enabled });
                        setAlerts((prev) => prev.map((x) => (x.id === a.id ? updated : x)));
                      }}
                      className="rounded border border-[#18233C] px-2 py-1 font-mono text-[10px] text-[#E2E8F0]"
                    >
                      {a.enabled ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteAlert(a.id);
                        setAlerts((prev) => prev.filter((x) => x.id !== a.id));
                      }}
                      aria-label={`Delete ${a.name}`}
                      className="rounded border border-[#EF4444]/40 p-1 text-[#EF4444] hover:bg-[#EF4444]/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Notification History */}
        <section className="rounded-md border border-[#18233C] bg-[#090E1D] p-5 space-y-3">
          <h2 className="font-display text-xl font-bold text-white">Notification History</h2>
          {notifications.length === 0 ? (
            <p className="text-xs text-[#64748B]">No notifications recorded yet. Click "Send Test Alert" to verify the delivery log.</p>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto" data-testid="notification-history">
              {notifications.map((n) => (
                <div key={n.id} className="rounded border border-[#18233C] bg-[#040711] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{n.title}</span>
                    <span className={`font-mono text-[10px] rounded px-1.5 py-0.5 border ${
                      n.status === 'delivered_in_app'
                        ? 'border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]'
                        : 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]'
                    }`}>
                      {n.status}
                    </span>
                  </div>
                  <p className="text-[#94A3B8] mt-1">{n.message}</p>
                  <div className="font-mono text-[10px] text-[#64748B] mt-1">
                    {n.created_at.slice(0, 19)} UTC &middot; {n.channel}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Provenance Pipeline */}
      <section className="rounded-md border border-[#18233C] bg-[#090E1D] p-5">
        <h2 className="font-display text-xl font-bold text-white mb-3">
          10-Step Scientific Provenance Pipeline
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          {provenance.pipeline_steps.map((s) => (
            <div key={s.step} className="rounded border border-[#18233C] bg-[#040711] p-3">
              <div className="font-mono text-[10px] text-[#FF4500]">0{s.step <= 9 ? s.step : s.step}</div>
              <div className="font-semibold text-white mt-0.5">{s.name}</div>
              <div className="text-[11px] text-[#94A3B8] mt-0.5">{s.detail}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Limitations */}
      <div className="rounded-md border border-[#18233C] bg-[#090E1D] p-4 text-xs text-[#94A3B8] space-y-1.5">
        <div className="flex items-center gap-1.5 text-white font-semibold">
          <ShieldAlert className="h-4 w-4 text-[#F59E0B]" />
          Known Limitations
        </div>
        <ul className="list-disc pl-5 space-y-1">
          {provenance.limitations.map((lim) => (
            <li key={lim}>{lim}</li>
          ))}
        </ul>
      </div>
    </div>
  );
};
