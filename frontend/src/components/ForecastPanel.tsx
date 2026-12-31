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
import { AlertTriangle, Calendar, ShieldAlert } from 'lucide-react';
import { fetchForecast, fetchModelCard } from '../api';
import { ForecastDay, ForecastResponse, ModelAccuracyResponse } from '../types';

export const ForecastPanel: React.FC = () => {
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [modelCard, setModelCard] = useState<ModelAccuracyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [horizon, setHorizon] = useState<1 | 3 | 7>(7);
  const [selectedDay, setSelectedDay] = useState<ForecastDay | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([fetchForecast('asia'), fetchModelCard('asia')])
      .then(([fc, mc]) => {
        if (!active) return;
        setForecast(fc);
        setModelCard(mc);
        setSelectedDay(fc.forecasts?.[0] ?? null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load predictive outlook.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="rounded-md border border-[#18233C] bg-[#090E1D] p-10 text-center font-mono text-sm text-[#94A3B8]">
        Loading predictive fire-activity outlook…
      </div>
    );
  }

  if (error || !forecast || !modelCard) {
    return (
      <div className="rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 p-6 text-sm text-[#FCA5A5] flex items-start gap-2.5" data-testid="forecast-error">
        <AlertTriangle className="h-5 w-5 shrink-0" />
        <div>
          <div className="font-semibold text-white">Predictive outlook unavailable</div>
          <div className="mt-1">{error ?? 'Missing forecast or evaluation report.'}</div>
        </div>
      </div>
    );
  }

  const visibleDays = forecast.forecasts.slice(0, horizon);
  const chartData = visibleDays.map((f) => ({
    date: f.date.slice(5),
    predicted: f.predicted_hai,
    ciLow: f.confidence_interval_low,
    ciHigh: f.confidence_interval_high,
    baseline: f.expected_seasonal_baseline,
  }));

  const thresholdRows = modelCard.classifier_head.threshold_curve
    ? Object.entries(modelCard.classifier_head.threshold_curve).sort(
        (a, b) => Number(a[0]) - Number(b[0])
      )
    : [];

  return (
    <div className="space-y-5" data-testid="forecast-panel">
      {/* Header */}
      <div className="rounded-md border border-[#18233C] bg-[#090E1D] p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#FF4500]">
              Research &amp; Situational Awareness Output
            </div>
            <h1 className="font-display text-3xl font-bold text-white mt-0.5">
              Predictive Fire-Activity Outlook
            </h1>
            <p className="text-xs text-[#94A3B8] mt-1 max-w-2xl">
              Short-term predicted Harmonized Activity Index (HAI) and probability of exceeding the historical anomaly threshold. Does not predict exact fire spread or perimeters.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-md border border-[#18233C] bg-[#040711] p-1 font-mono text-xs" data-testid="forecast-horizon-selector">
            {([1, 3, 7] as const).map((h) => (
              <button
                key={h}
                type="button"
                data-testid={`horizon-${h}d-button`}
                onClick={() => {
                  setHorizon(h);
                  const d = forecast.forecasts[Math.min(h - 1, forecast.forecasts.length - 1)];
                  setSelectedDay(d);
                }}
                className={`rounded px-3 py-1.5 transition-colors ${
                  horizon === h ? 'bg-[#FF4500] text-white font-semibold' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {h}-Day
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#18233C] flex flex-wrap gap-x-6 gap-y-1 font-mono text-[11px] text-[#94A3B8]">
          <span>Anchor date: <strong className="text-white">{forecast.anchor_date}</strong></span>
          <span>Generated: <strong className="text-white">{forecast.generated_at.slice(0, 19)} UTC</strong></span>
          <span>Validation: <strong className="text-white">{modelCard.evaluation_methodology}</strong></span>
        </div>

        {/* Restored 7-Day Forecast Strip */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {forecast.forecasts.map((fc) => {
            const active = selectedDay?.date === fc.date;
            return (
              <button
                key={fc.date}
                type="button"
                data-testid={`forecast-day-card-${fc.date}`}
                onClick={() => setSelectedDay(fc)}
                className={`rounded-lg border p-3 text-left font-mono transition-colors ${
                  active
                    ? 'border-[#FF4500] bg-[#FF4500]/15 text-white'
                    : 'border-[#18233C] bg-[#040711] text-[#94A3B8] hover:border-[#38BDF8]/50'
                }`}
              >
                <div className="flex justify-between text-[10px]">
                  <span>+{fc.day_offset}d</span>
                  <span>{fc.day_of_week.slice(0, 3)}</span>
                </div>
                <div className="text-xl font-bold text-white mt-1">{fc.predicted_hai.toFixed(1)}</div>
                <div className="text-[9px] text-[#94A3B8] mt-0.5 truncate">{fc.risk_tier}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Forecast Chart + Selected Day */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <section className="xl:col-span-2 rounded-md border border-[#18233C] bg-[#090E1D] p-5">
          <h2 className="font-display text-xl font-bold text-white mb-1">
            Predicted HAI &amp; Forecast Uncertainty Range
          </h2>
          <p className="text-xs text-[#94A3B8] mb-4">
            Dashed line shows seasonal climatological baseline; shaded band indicates the forecast uncertainty interval.
          </p>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 8, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#18233C" strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke="#64748B" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} />
                <YAxis stroke="#64748B" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#040711',
                    borderColor: '#18233C',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono',
                  }}
                />
                <Area type="monotone" dataKey="ciHigh" stroke="none" fill="#6096F0" fillOpacity={0.18} name="Upper bound" isAnimationActive={false} />
                <Area type="monotone" dataKey="ciLow" stroke="none" fill="#0D1424" fillOpacity={1} name="Lower bound" isAnimationActive={false} />
                <Line type="monotone" dataKey="baseline" stroke="#8290A8" strokeDasharray="4 4" strokeWidth={1.5} dot={false} name="Seasonal baseline" isAnimationActive={false} />
                <Line type="monotone" dataKey="predicted" stroke="#E86A2C" strokeWidth={2.5} dot={{ r: 4, fill: '#E86A2C' }} name="Predicted HAI" isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-md border border-[#18233C] bg-[#090E1D] p-5 flex flex-col justify-between">
          {selectedDay && (
            <>
              <div>
                <div className="flex items-center justify-between font-mono text-[11px] mb-3">
                  <span className="flex items-center gap-1.5 text-[#38BDF8]">
                    <Calendar className="h-3.5 w-3.5" />
                    Day +{selectedDay.day_offset} ({selectedDay.date})
                  </span>
                  <span className="rounded border border-[#18233C] bg-[#040711] px-2 py-0.5 text-white">
                    {selectedDay.risk_tier}
                  </span>
                </div>

                <div className="font-display text-5xl font-bold text-white">
                  {selectedDay.predicted_hai.toFixed(1)}
                  <span className="font-mono text-sm font-normal text-[#94A3B8] ml-2">HAI</span>
                </div>
                <div className="font-mono text-xs text-[#94A3B8] mt-1">
                  Uncertainty range: [{selectedDay.confidence_interval_low}, {selectedDay.confidence_interval_high}]
                </div>

                <div className="mt-5 space-y-2 border-t border-[#18233C] pt-4 font-mono text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Seasonal baseline</span>
                    <span className="text-white">{selectedDay.expected_seasonal_baseline.toFixed(1)} HAI</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Anomaly exceedance prob.</span>
                    <span className="text-[#F59E0B]">{(selectedDay.high_anomaly_probability * 100).toFixed(1)}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Candidate zone</span>
                    <span className="text-[#38BDF8] truncate max-w-[160px]" title={selectedDay.dominant_corridor}>
                      {selectedDay.dominant_corridor?.split('(')[0].trim() ?? 'Pan-Asia'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-1.5">
                {visibleDays.map((d) => (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => setSelectedDay(d)}
                    className={`rounded border px-2 py-1 font-mono text-[10px] ${
                      selectedDay.date === d.date
                        ? 'border-[#FF4500] bg-[#FF4500]/15 text-white'
                        : 'border-[#18233C] bg-[#040711] text-[#94A3B8]'
                    }`}
                  >
                    +{d.day_offset}d
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Verified Model Card */}
      <section className="rounded-md border border-[#18233C] bg-[#090E1D] p-5 space-y-5" data-testid="model-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#18233C] pb-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Model Card &amp; Verified Holdout Metrics</h2>
            <p className="text-xs text-[#94A3B8]">{modelCard.architecture} &middot; {modelCard.sample_counts.train_days} train / {modelCard.sample_counts.test_days} test days &middot; {modelCard.sample_counts.feature_count} features</p>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#10B981]">
            Source: models/evaluation_report.json
          </span>
        </div>

        {/* Regression + Classification Separated */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded border border-[#18233C] bg-[#040711] p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#38BDF8] mb-3">
              Regression Head (Continuous HAI 0–100)
            </div>
            <table className="w-full font-mono text-xs">
              <thead className="text-[#64748B] border-b border-[#18233C]">
                <tr>
                  <th className="py-1.5 text-left">Horizon</th>
                  <th className="py-1.5 text-right">MAE</th>
                  <th className="py-1.5 text-right">RMSE</th>
                  <th className="py-1.5 text-right">R²</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#18233C] text-white">
                <tr>
                  <td className="py-2">1-day</td>
                  <td className="py-2 text-right">{modelCard.regressor_head.horizon_1d.mae.toFixed(4)}</td>
                  <td className="py-2 text-right">{modelCard.regressor_head.horizon_1d.rmse.toFixed(4)}</td>
                  <td className="py-2 text-right text-[#10B981] font-semibold">{modelCard.regressor_head.horizon_1d.r2.toFixed(4)}</td>
                </tr>
                {Object.values(modelCard.regressor_head.multi_horizon).map((mh) => (
                  <tr key={mh.horizon_days}>
                    <td className="py-2">{mh.horizon_days}-day</td>
                    <td className="py-2 text-right">{mh.mae.toFixed(4)}</td>
                    <td className="py-2 text-right">{mh.rmse.toFixed(4)}</td>
                    <td className="py-2 text-right text-[#10B981] font-semibold">{mh.r2.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded border border-[#18233C] bg-[#040711] p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#F59E0B] mb-3">
              Classification Head (ROC-AUC {modelCard.classifier_head.roc_auc.toFixed(4)})
            </div>
            <div className="overflow-x-auto max-h-44">
              <table className="w-full font-mono text-xs">
                <thead className="text-[#64748B] border-b border-[#18233C]">
                  <tr>
                    <th className="py-1.5 text-left">Threshold</th>
                    <th className="py-1.5 text-right">Precision</th>
                    <th className="py-1.5 text-right">Recall</th>
                    <th className="py-1.5 text-right">F1</th>
                    <th className="py-1.5 text-right">Acc</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#18233C] text-[#E2E8F0]">
                  {thresholdRows.map(([t, pt]) => (
                    <tr key={t} className={t === '0.5' || t === '0.65' ? 'bg-[#10182E]/70 text-white' : ''}>
                      <td className="py-1.5">{Number(t).toFixed(2)}</td>
                      <td className="py-1.5 text-right">{(pt.precision * 100).toFixed(1)}%</td>
                      <td className="py-1.5 text-right">{(pt.recall * 100).toFixed(1)}%</td>
                      <td className="py-1.5 text-right">{pt.f1.toFixed(3)}</td>
                      <td className="py-1.5 text-right">{(pt.accuracy * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs text-[#94A3B8]">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-white mb-2">
              Top Model Feature Drivers
            </div>
            <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
              {modelCard.top_features.map((f, i) => (
                <span key={f} className="rounded border border-[#18233C] bg-[#040711] px-2.5 py-1 text-[#E2E8F0]">
                  <span className="text-[#FF4500] mr-1">{i + 1}.</span>{f}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded border border-[#18233C] bg-[#040711] p-3 space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-white">
              Known Limitations
            </div>
            <p>
              High-precision thresholds reduce false alarms at the cost of lower recall (30.7% at T=0.50; 25.8% at T=0.65).
              Model inputs do not include real-time wind, fuel moisture, or suppression operations.
            </p>
          </div>
        </div>
      </section>

      <div className="rounded-md border border-[#18233C] bg-[#090E1D] px-4 py-3 text-xs text-[#94A3B8] flex items-start gap-2" data-testid="forecast-disclaimer">
        <ShieldAlert className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
        <span>
          NASA FIRMS active-fire detections identify thermal anomalies within satellite pixels. They support regional situational awareness but do not represent a mapped fire perimeter or confirm an emergency incident.
        </span>
      </div>
    </div>
  );
};
