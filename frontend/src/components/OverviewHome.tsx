import React, { useEffect, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowRight,
  Bell,
  Calendar,
  Flame,
  LineChart,
  MapPin,
  Radio,
  Satellite,
} from 'lucide-react';
import { fetchIngestionStatus, fetchOverview, fetchSeasonalProfile } from '../api';
import {
  IngestionStatusResponse,
  OverviewResponse,
  SeasonalProfileResponse,
  ViewId,
} from '../types';

interface OverviewHomeProps {
  regionId: string;
  onNavigate: (view: ViewId) => void;
  onInspectDate: (date: string) => void;
}

export const OverviewHome: React.FC<OverviewHomeProps> = ({
  regionId,
  onNavigate,
  onInspectDate,
}) => {
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [seasonal, setSeasonal] = useState<SeasonalProfileResponse | null>(null);
  const [ingestion, setIngestion] = useState<IngestionStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      fetchOverview(regionId),
      fetchSeasonalProfile('asia'),
      fetchIngestionStatus(),
    ])
      .then(([ov, sp, ing]) => {
        if (!active) return;
        setOverview(ov);
        setSeasonal(sp);
        setIngestion(ing);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load overview data.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [regionId]);

  if (loading) {
    return (
      <div className="rounded-xl border border-[#E8EEF7]/[0.09] bg-[#0D1424] p-10 text-center font-mono text-[13px] text-[#8290A8]" data-testid="overview-loading">
        Loading satellite archive summary…
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="rounded-xl border border-[#E86A2C]/35 bg-[#E86A2C]/10 p-6 text-[14px] text-[#E8EEF7]" data-testid="overview-error">
        <div className="font-medium">Overview unavailable</div>
        <p className="mt-1 text-[13px] text-[#B4C0D4]">{error ?? 'Backend API returned no overview data.'}</p>
      </div>
    );
  }

  const chartData = (seasonal?.profile ?? []).map((m) => ({
    month: m.month_name,
    mean: Math.round(m.baseline_mean_daily),
    upper: Math.round(m.baseline_mean_daily + m.baseline_std_daily),
    lower: Math.max(0, Math.round(m.baseline_mean_daily - m.baseline_std_daily)),
  }));

  const isDerived = overview.region.id !== 'asia';

  const n20Total = ingestion?.sensor_totals.viirs_n20 ?? 12526224;
  const n21Total = ingestion?.sensor_totals.viirs_n21 ?? 6371894;
  const modisTotal = ingestion?.sensor_totals.modis_c61 ?? 2037241;
  const grandTotal = Math.max(1, n20Total + n21Total + modisTotal);
  const n20Pct = (n20Total / grandTotal) * 100;
  const n21Pct = (n21Total / grandTotal) * 100;
  const modisPct = (modisTotal / grandTotal) * 100;

  const maxCellFrp = Math.max(
    1,
    ...(overview.top_grid_cells.slice(0, 5).map((c) => c.frp_sum))
  );

  return (
    <div className="space-y-5" data-testid="overview-home">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-[26px] sm:text-[28px] font-medium tracking-[-0.02em] text-[#E8EEF7] leading-tight">
            {overview.region.name}
          </h2>
          <p className="mt-1 text-[13px] text-[#8290A8]">
            Multi-sensor NASA FIRMS archive from 2020-01-01 to {overview.latest_date} &middot; MODIS C6.1, VIIRS NOAA-20, VIIRS NOAA-21
          </p>
        </div>

        <button
          type="button"
          onClick={() => onInspectDate(overview.latest_date)}
          data-testid="overview-inspect-latest"
          className="inline-flex items-center gap-2 self-start sm:self-auto rounded-lg bg-[#E86A2C] px-4 py-2 text-[13px] font-medium text-[#060A14] hover:bg-[#EE7E47] transition-colors"
        >
          Inspect latest day ({overview.latest_date})
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
      </div>

      {isDerived && (
        <div className="rounded-lg border border-[#E86A2C]/30 bg-[#E86A2C]/10 px-4 py-2.5 text-[13px] text-[#E8EEF7]">
          Derived analytical estimate for {overview.region.name}. Select Pan-Asia for direct archive counts.
        </div>
      )}

      {/* 4 Stat Cards — strictly 4 colors (Orbital Night, Silver-White, Horizon Blue, Fire Ember) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E8EEF7]/[0.09] border-t-2 border-t-[#6096F0] bg-[#0D1424] p-5" data-testid="overview-stat-observations">
          <div className="flex items-center justify-between text-[12px] text-[#8290A8]">
            <span>Total observations</span>
            <Satellite className="h-4 w-4 text-[#6096F0]" strokeWidth={1.5} />
          </div>
          <div className="mt-3 font-mono text-[26px] font-medium leading-none text-[#E8EEF7]">
            {overview.archive_totals.total_detections.toLocaleString()}
          </div>
          <div className="mt-2 text-[12px] text-[#8290A8]">
            Across {overview.archive_totals.calendar_days.toLocaleString()} archive days
          </div>
        </div>

        <div className="rounded-xl border border-[#E8EEF7]/[0.09] border-t-2 border-t-[#E86A2C] bg-[#0D1424] p-5" data-testid="overview-stat-hai">
          <div className="flex items-center justify-between text-[12px] text-[#8290A8]">
            <span>Latest activity index</span>
            <Flame className="h-4 w-4 text-[#E86A2C]" strokeWidth={1.5} />
          </div>
          <div className="mt-3 font-mono text-[26px] font-medium leading-none text-[#E86A2C]">
            {overview.latest_hai.toFixed(1)}
          </div>
          <div className="mt-2 text-[12px] text-[#8290A8]">
            {overview.latest_anomaly_class} on {overview.latest_date}
          </div>
        </div>

        <div className="rounded-xl border border-[#E8EEF7]/[0.09] border-t-2 border-t-[#E86A2C] bg-[#0D1424] p-5" data-testid="overview-stat-anomalies">
          <div className="flex items-center justify-between text-[12px] text-[#8290A8]">
            <span>High anomaly days</span>
            <Activity className="h-4 w-4 text-[#E86A2C]" strokeWidth={1.5} />
          </div>
          <div className="mt-3 font-mono text-[26px] font-medium leading-none text-[#E8EEF7]">
            {(overview.archive_totals.anomaly_counts.HIGH ?? 0).toLocaleString()}
          </div>
          <div className="mt-2 text-[12px] text-[#8290A8]">
            {(overview.archive_totals.anomaly_counts.ELEVATED ?? 0).toLocaleString()} elevated days recorded
          </div>
        </div>

        <div className="rounded-xl border border-[#E8EEF7]/[0.09] border-t-2 border-t-[#6096F0] bg-[#0D1424] p-5" data-testid="overview-stat-alerts">
          <div className="flex items-center justify-between text-[12px] text-[#8290A8]">
            <span>Active alerts</span>
            <Bell className="h-4 w-4 text-[#6096F0]" strokeWidth={1.5} />
          </div>
          <div className="mt-3 font-mono text-[26px] font-medium leading-none text-[#E8EEF7]">
            {overview.active_alert_count}
          </div>
          <div className="mt-2 text-[12px] text-[#8290A8]">
            In-app alert rules configured
          </div>
        </div>
      </div>

      {/* Row 2: Main Chart (2/3) + Explore Workspace (1/3) */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <section className="xl:col-span-2 rounded-xl border border-[#E8EEF7]/[0.09] bg-[#0D1424] p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-medium text-[#E8EEF7]">
                Seasonal burning cycle
              </h3>
              <p className="text-[12px] text-[#8290A8] mt-0.5">
                Mean daily Pan-Asia detections with 1-sigma range (2020–2025 baseline)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('trends')}
              className="text-[12px] font-medium text-[#6096F0] hover:underline shrink-0"
            >
              Full trends &rarr;
            </button>
          </div>

          <div className="h-[268px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="rgba(232,238,247,0.06)" vertical={false} />
                <XAxis
                  dataKey="month"
                  stroke="#8290A8"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fontFamily: 'JetBrains Mono', fill: '#8290A8' }}
                />
                <YAxis
                  stroke="#8290A8"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fontFamily: 'JetBrains Mono', fill: '#8290A8' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#060A14',
                    borderColor: 'rgba(232,238,247,0.16)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono',
                  }}
                />
                <Area type="monotone" dataKey="upper" stroke="none" fill="#E86A2C" fillOpacity={0.14} name="+1 sigma" isAnimationActive={false} />
                <Area type="monotone" dataKey="lower" stroke="none" fill="#0D1424" fillOpacity={1} name="-1 sigma" isAnimationActive={false} />
                <Line
                  type="monotone"
                  dataKey="mean"
                  stroke="#E86A2C"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#E86A2C', strokeWidth: 0 }}
                  name="Mean daily detections"
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-[#E8EEF7]/[0.09] bg-[#0D1424] p-5">
          <h3 className="text-[15px] font-medium text-[#E8EEF7] mb-1">
            Explore workspace
          </h3>
          <p className="text-[12px] text-[#8290A8] mb-4">
            Jump directly into any analysis module
          </p>

          <div className="space-y-2">
            {[
              { id: 'calendar' as ViewId, label: 'Harmonized calendar', sub: '2,509-day color matrix', icon: Calendar, tint: 'text-[#E86A2C] bg-[#E86A2C]/12' },
              { id: 'map' as ViewId, label: 'Geospatial map', sub: '0.1° density grid & zones', icon: MapPin, tint: 'text-[#6096F0] bg-[#6096F0]/12' },
              { id: 'outlook' as ViewId, label: 'Predictive outlook', sub: '1, 3, and 7-day HAI forecast', icon: LineChart, tint: 'text-[#E86A2C] bg-[#E86A2C]/12' },
              { id: 'lab' as ViewId, label: 'Sensor lab', sub: 'MODIS 1 km vs VIIRS 375 m', icon: Radio, tint: 'text-[#6096F0] bg-[#6096F0]/12' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`overview-jump-${item.id}`}
                  onClick={() => onNavigate(item.id)}
                  className="flex w-full items-center justify-between rounded-lg border border-[#E8EEF7]/[0.08] bg-[#060A14] px-3 py-2.5 text-left hover:bg-[#141D32] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${item.tint}`}>
                      <Icon className="h-4 w-4" strokeWidth={1.5} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-[#E8EEF7] truncate">{item.label}</div>
                      <div className="text-[11px] text-[#8290A8] truncate">{item.sub}</div>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#8290A8]" strokeWidth={1.5} />
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Row 3: Rich Archive Details (Strictly Blue + Ember + Silver tints) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="rounded-xl border border-[#E8EEF7]/[0.09] bg-[#0D1424] p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-[15px] font-medium text-[#E8EEF7]">Constellation share</h3>
            <p className="text-[12px] text-[#8290A8] mt-0.5">
              Archive contribution across 3 satellite sensors
            </p>

            <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-[#060A14]">
              <div style={{ width: `${n20Pct}%` }} className="bg-[#6096F0]" title={`VIIRS N20: ${n20Pct.toFixed(1)}%`} />
              <div style={{ width: `${n21Pct}%` }} className="bg-[#6096F0]/55" title={`VIIRS N21: ${n21Pct.toFixed(1)}%`} />
              <div style={{ width: `${modisPct}%` }} className="bg-[#E86A2C]" title={`MODIS C6.1: ${modisPct.toFixed(1)}%`} />
            </div>

            <div className="mt-4 space-y-2.5 font-mono text-[12px]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#B4C0D4]">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#6096F0]" />
                  VIIRS NOAA-20
                </span>
                <span className="text-[#E8EEF7]">{n20Total.toLocaleString()} <span className="text-[#8290A8]">({n20Pct.toFixed(1)}%)</span></span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#B4C0D4]">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#6096F0]/55" />
                  VIIRS NOAA-21
                </span>
                <span className="text-[#E8EEF7]">{n21Total.toLocaleString()} <span className="text-[#8290A8]">({n21Pct.toFixed(1)}%)</span></span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#B4C0D4]">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#E86A2C]" />
                  MODIS C6.1
                </span>
                <span className="text-[#E8EEF7]">{modisTotal.toLocaleString()} <span className="text-[#8290A8]">({modisPct.toFixed(1)}%)</span></span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('data')}
            className="mt-4 text-left text-[12px] font-medium text-[#6096F0] hover:underline"
          >
            View dataset manifest &rarr;
          </button>
        </section>

        <section className="rounded-xl border border-[#E8EEF7]/[0.09] bg-[#0D1424] p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-[15px] font-medium text-[#E8EEF7]">Latest day breakdown</h3>
            <p className="text-[12px] text-[#8290A8] mt-0.5">
              Observed detections on {overview.latest_date}
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2.5 font-mono">
              <div className="rounded-lg border border-[#E8EEF7]/[0.08] bg-[#060A14] p-3">
                <div className="text-[11px] text-[#6096F0]">N20</div>
                <div className="mt-1 text-[18px] font-medium text-[#E8EEF7]">
                  {overview.latest_sensors.viirs_n20.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg border border-[#E8EEF7]/[0.08] bg-[#060A14] p-3">
                <div className="text-[11px] text-[#6096F0]/80">N21</div>
                <div className="mt-1 text-[18px] font-medium text-[#E8EEF7]">
                  {overview.latest_sensors.viirs_n21.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg border border-[#E8EEF7]/[0.08] bg-[#060A14] p-3">
                <div className="text-[11px] text-[#E86A2C]">MODIS</div>
                <div className="mt-1 text-[18px] font-medium text-[#E8EEF7]">
                  {overview.latest_sensors.modis.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#E8EEF7]/[0.08] pt-3 font-mono text-[12px]">
              <span className="text-[#8290A8]">Daily FRP total</span>
              <span className="text-[#E86A2C] font-medium">
                {Math.round(overview.latest_frp_mw).toLocaleString()} MW
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onInspectDate(overview.latest_date)}
            className="mt-4 text-left text-[12px] font-medium text-[#E86A2C] hover:underline"
          >
            Open evidence drawer &rarr;
          </button>
        </section>

        <section className="rounded-xl border border-[#E8EEF7]/[0.09] bg-[#0D1424] p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-[15px] font-medium text-[#E8EEF7]">Highest-activity cells</h3>
              <p className="text-[12px] text-[#8290A8] mt-0.5">Cumulative 0.1° archive FRP</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="text-[12px] font-medium text-[#6096F0] hover:underline shrink-0"
            >
              Map &rarr;
            </button>
          </div>

          <div className="space-y-3 font-mono text-[12px]">
            {overview.top_grid_cells.slice(0, 5).map((cell) => {
              const pct = Math.max(8, (cell.frp_sum / maxCellFrp) * 100);
              return (
                <div key={`${cell.lat}-${cell.lon}`}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[#E8EEF7]">
                      {cell.lat.toFixed(1)}°N, {cell.lon.toFixed(1)}°E
                    </span>
                    <span className="text-[#E86A2C]">
                      {Math.round(cell.frp_sum / 1000).toLocaleString()}k MW
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#060A14] overflow-hidden">
                    <div style={{ width: `${pct}%` }} className="h-full bg-[#E86A2C]" />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
