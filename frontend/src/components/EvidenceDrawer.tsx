import React, { useEffect } from 'react';
import { AlertTriangle, Calendar, MapPin, ShieldAlert, X } from 'lucide-react';
import { DayDetail, GridCell } from '../types';

interface EvidenceDrawerProps {
  open: boolean;
  onClose: () => void;
  loading?: boolean;
  error?: string | null;
  dayDetail: DayDetail | null;
  gridCell?: GridCell | null;
  regionName: string;
}

export const EvidenceDrawer: React.FC<EvidenceDrawerProps> = ({
  open,
  onClose,
  loading = false,
  error = null,
  dayDetail,
  gridCell = null,
  regionName,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const prov = dayDetail?.provenance;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Evidence details" data-testid="evidence-drawer">
      <div className="fixed inset-0 bg-black/65" onClick={onClose} />

      <div className="fc-drawer-enter relative z-10 flex h-full w-full max-w-xl flex-col border-l border-[#18233C] bg-[#090E1D] text-[#F8FAFC]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#18233C] px-5 py-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#FF4500]">
              Scientific Evidence Drawer
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              {gridCell
                ? `Grid Cell ${gridCell.lat.toFixed(1)}°N, ${gridCell.lon.toFixed(1)}°E`
                : dayDetail?.date ?? 'Loading evidence…'}
            </h2>
            <p className="text-xs text-[#94A3B8]">{regionName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="evidence-drawer-close"
            className="rounded-md border border-[#18233C] bg-[#10182E] p-2 text-[#94A3B8] hover:text-white focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
            aria-label="Close evidence drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading && (
            <div className="rounded-md border border-[#18233C] bg-[#040711] p-6 text-sm text-[#94A3B8] font-mono">
              Loading satellite observations from local archive…
            </div>
          )}

          {error && !loading && (
            <div className="rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-sm text-[#FCA5A5] flex items-start gap-2" data-testid="evidence-drawer-error">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Grid Cell Evidence */}
          {gridCell && !loading && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-md border border-[#18233C] bg-[#040711] p-3.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                    Archive Detections
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-white">
                    {gridCell.count.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] mt-0.5">0.1° × 0.1° WGS84 cell</div>
                </div>

                <div className="rounded-md border border-[#18233C] bg-[#040711] p-3.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                    Cumulative FRP
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-[#FF4500]">
                    {Math.round(gridCell.frp_sum).toLocaleString()} <span className="text-xs font-normal text-[#94A3B8]">MW</span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8] mt-0.5">Multi-sensor archive sum</div>
                </div>
              </div>

              <div className="rounded-md border border-[#18233C] bg-[#10182E] p-4 text-xs text-[#94A3B8] space-y-1.5">
                <div className="flex items-center gap-1.5 text-white font-semibold">
                  <MapPin className="h-3.5 w-3.5 text-[#FF4500]" />
                  Spatial Aggregation Note
                </div>
                <p>
                  This 0.1° × 0.1° cell (~11 km) aggregates active-fire satellite pixels across MODIS C6.1,
                  VIIRS NOAA-20, and VIIRS NOAA-21 from 2020-01-01 through 2026-11-13. It represents historical
                  detection density, not a continuous fire perimeter.
                </p>
              </div>
            </div>
          )}

          {/* Day Detail Evidence */}
          {dayDetail && !loading && !gridCell && (
            <>
              {dayDetail.is_derived_estimate && (
                <div className="rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#FCD34D]">
                  Derived analytical estimate for {dayDetail.region_name}. Not a direct country-boundary-clipped observation.
                </div>
              )}

              {/* Summary Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-md border border-[#18233C] bg-[#040711] p-3">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">Activity Index</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-[#FF4500]">
                    {dayDetail.harmonization.hai.toFixed(1)}
                  </div>
                  <div className="text-[10px] text-[#94A3B8]">{dayDetail.harmonization.anomaly_class}</div>
                </div>

                <div className="rounded-md border border-[#18233C] bg-[#040711] p-3">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">Z-Score Anomaly</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-white">
                    {dayDetail.harmonization.anomaly_score >= 0 ? '+' : ''}
                    {dayDetail.harmonization.anomaly_score.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-[#94A3B8]">vs 2020–2025 normal</div>
                </div>

                <div className="rounded-md border border-[#18233C] bg-[#040711] p-3 col-span-2 sm:col-span-1">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">Total FRP</div>
                  <div className="mt-1 font-mono text-xl font-bold text-white">
                    {Math.round(dayDetail.harmonization.total_frp_mw ?? 0).toLocaleString()}
                  </div>
                  <div className="text-[10px] text-[#94A3B8]">MW (all sensors)</div>
                </div>
              </div>

              {/* Per-Sensor Breakdown */}
              <div className="space-y-2">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#94A3B8]">
                  Observed vs Derived Sensor Breakdown
                </h3>

                <div className="rounded-md border border-[#18233C] bg-[#040711] divide-y divide-[#18233C] text-xs font-mono">
                  <div className="flex items-center justify-between p-3">
                    <div>
                      <div className="text-[#10B981] font-semibold">MODIS C6.1 (Observed)</div>
                      <div className="text-[10px] text-[#64748B] font-sans">Direct Terra/Aqua archive counts</div>
                    </div>
                    <div className="text-right">
                      <div className="text-white font-bold">
                        {(dayDetail.sensors.modis_observed?.detection_count ?? 0).toLocaleString()}
                      </div>
                      <div className="text-[10px] text-[#94A3B8]">
                        {Math.round(dayDetail.sensors.modis_observed?.frp_sum_mw ?? 0).toLocaleString()} MW
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3">
                    <div>
                      <div className="text-[#38BDF8] font-semibold">VIIRS NOAA-20 (Observed)</div>
                      <div className="text-[10px] text-[#64748B] font-sans">375 m nadir resolution</div>
                    </div>
                    <div className="text-right">
                      <div className="text-white font-bold">
                        {dayDetail.sensors.viirs_n20.detection_count.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-[#94A3B8]">
                        {Math.round(dayDetail.sensors.viirs_n20.frp_sum_mw).toLocaleString()} MW
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3">
                    <div>
                      <div className="text-[#06B6D4] font-semibold">VIIRS NOAA-21 (Observed)</div>
                      <div className="text-[10px] text-[#64748B] font-sans">
                        {dayDetail.sensors.viirs_n21?.note ?? 'Operational from 2023-03-01'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-white font-bold">
                        {(dayDetail.sensors.viirs_n21?.detection_count ?? 0).toLocaleString()}
                      </div>
                      <div className="text-[10px] text-[#94A3B8]">
                        {Math.round(dayDetail.sensors.viirs_n21?.frp_sum_mw ?? 0).toLocaleString()} MW
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-[#10182E]/50">
                    <div>
                      <div className="text-[#F59E0B] font-semibold">MODIS-Calibrated Eq. (Derived)</div>
                      <div className="text-[10px] text-[#64748B] font-sans">
                        VIIRS / 3.8 (Schroeder et al. 2014) — not direct MODIS
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-white font-bold">
                        {dayDetail.sensors.modis_calibrated.detection_count.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-[#94A3B8]">
                        {Math.round(dayDetail.sensors.modis_calibrated.frp_sum_mw).toLocaleString()} MW
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Baseline & Quality Context */}
              {dayDetail.harmonization.monthly_baseline && (
                <div className="rounded-md border border-[#18233C] bg-[#040711] p-3.5 text-xs">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#94A3B8] mb-2">
                    <Calendar className="h-3.5 w-3.5 text-[#38BDF8]" />
                    Historical Monthly Baseline (2020–2025)
                  </div>
                  <div className="grid grid-cols-2 gap-3 font-mono">
                    <div>
                      <span className="text-[#64748B]">Mean daily: </span>
                      <span className="text-white">{dayDetail.harmonization.monthly_baseline.mean_count?.toLocaleString() ?? '—'}</span>
                    </div>
                    <div>
                      <span className="text-[#64748B]">Std dev: </span>
                      <span className="text-white">{dayDetail.harmonization.monthly_baseline.std_count?.toLocaleString() ?? '—'}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* High-FRP Hotspot Evidence Table */}
              <div>
                <h3 className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#94A3B8] mb-2">
                  High-Intensity Hotspot Archive Records ({dayDetail.top_hotspots.length})
                </h3>
                {dayDetail.top_hotspots.length === 0 ? (
                  <div className="rounded-md border border-[#18233C] bg-[#040711] p-4 text-xs text-[#94A3B8]">
                    No individual high-FRP records stored in <code className="text-white">fire_events.db</code> for this UTC date. Daily sensor totals above remain complete from the calendar archive.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-md border border-[#18233C] bg-[#040711]">
                    <table className="w-full text-left font-mono text-[11px]">
                      <thead className="border-b border-[#18233C] bg-[#10182E] text-[#94A3B8]">
                        <tr>
                          <th className="px-2.5 py-2">Coords</th>
                          <th className="px-2.5 py-2">UTC</th>
                          <th className="px-2.5 py-2">Sat</th>
                          <th className="px-2.5 py-2">Conf</th>
                          <th className="px-2.5 py-2 text-right">FRP</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#18233C]">
                        {dayDetail.top_hotspots.slice(0, 20).map((h, i) => (
                          <tr key={`${h.latitude}-${h.longitude}-${i}`} className="hover:bg-[#10182E]/50">
                            <td className="px-2.5 py-1.5 text-[#E2E8F0]">
                              {h.latitude.toFixed(2)}, {h.longitude.toFixed(2)}
                            </td>
                            <td className="px-2.5 py-1.5 text-[#94A3B8]">{h.acq_time}</td>
                            <td className="px-2.5 py-1.5 text-[#38BDF8]">{h.satellite}</td>
                            <td className="px-2.5 py-1.5 text-[#94A3B8]">{h.confidence}</td>
                            <td className="px-2.5 py-1.5 text-right text-[#FF4500] font-semibold">
                              {Number(h.frp).toFixed(1)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Provenance Footer */}
              {prov && (
                <div className="rounded-md border border-[#18233C] bg-[#040711] p-3 text-[11px] font-mono text-[#64748B] space-y-1">
                  <div>Source: {prov.source} ({prov.product})</div>
                  <div>Processing: {prov.processing_version} &middot; Data as of: {prov.data_as_of}</div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Mandatory Limitation Banner */}
        <div className="border-t border-[#18233C] bg-[#040711] px-5 py-3 text-[11px] text-[#94A3B8] flex items-start gap-2">
          <ShieldAlert className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
          <span>
            NASA FIRMS active-fire detections identify thermal anomalies within satellite pixels. They support regional situational awareness but do not represent a mapped fire perimeter or confirm an emergency incident.
          </span>
        </div>
      </div>
    </div>
  );
};
