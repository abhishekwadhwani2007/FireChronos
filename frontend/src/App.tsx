import { useCallback, useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import {
  fetchCalendar,
  fetchDayDetail,
  fetchHealth,
  fetchRegions,
} from './api';
import {
  CalendarMode,
  CalendarResponse,
  DayDetail,
  GridCell,
  HealthResponse,
  RegionMeta,
  UserMode,
  ViewId,
} from './types';
import { CinematicLanding } from './components/CinematicLanding';
import { Sidebar } from './components/Sidebar';
import { OverviewHome } from './components/OverviewHome';
import { GeospatialMap } from './components/GeospatialMap';
import { CalendarView } from './components/CalendarView';
import { ForecastPanel } from './components/ForecastPanel';
import { SensorLab } from './components/SensorLab';
import { HistoricalTrends } from './components/HistoricalTrends';
import { DataCenterAlerts } from './components/DataCenterAlerts';
import { EvidenceDrawer } from './components/EvidenceDrawer';

const VIEW_TITLES: Record<ViewId, string> = {
  overview: 'Overview',
  map: 'Geospatial map',
  calendar: 'Harmonized calendar',
  outlook: 'Predictive outlook',
  lab: 'Sensor lab',
  trends: 'Historical trends',
  data: 'Data center & alerts',
};

export function App() {
  const [entered, setEntered] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    (window.location.hash.startsWith('#app') || window.location.hash === '#main')
  );
  const [activeView, setActiveView] = useState<ViewId>('overview');
  const [userMode, setUserMode] = useState<UserMode>('tactical');
  const [regionId, setRegionId] = useState<string>('asia');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [regions, setRegions] = useState<RegionMeta[]>([]);

  // Calendar state
  const [calMode, setCalMode] = useState<CalendarMode>('harmonized');
  const [selectedYear, setSelectedYear] = useState<number | 'all'>(2024);
  const [calendarData, setCalendarData] = useState<CalendarResponse | null>(null);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);

  // Evidence drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [dayDetail, setDayDetail] = useState<DayDetail | null>(null);
  const [selectedCell, setSelectedCell] = useState<GridCell | null>(null);

  useEffect(() => {
    fetchHealth()
      .then((h) => {
        setHealth(h);
        setHealthError(false);
      })
      .catch(() => setHealthError(true));

    fetchRegions()
      .then((r) => setRegions(r))
      .catch(() => setRegions([]));
  }, []);

  const loadCalendar = useCallback(() => {
    setCalendarLoading(true);
    setCalendarError(null);
    fetchCalendar(regionId, '2020-01-01', '2026-11-13', calMode)
      .then((res) => {
        setCalendarData(res);
        setCalendarLoading(false);
      })
      .catch((err) => {
        setCalendarError(err instanceof Error ? err.message : 'Unable to load calendar data.');
        setCalendarLoading(false);
      });
  }, [regionId, calMode]);

  useEffect(() => {
    if (entered && activeView === 'calendar') {
      loadCalendar();
    }
  }, [entered, activeView, loadCalendar]);

  const handleEnter = (target: ViewId) => {
    setActiveView(target);
    setEntered(true);
    try {
      window.history.replaceState(null, '', '#app');
    } catch {
      window.location.hash = '#app';
    }
  };

  const handleReturnToLanding = () => {
    setEntered(false);
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch {
      window.location.hash = '';
    }
  };

  const handleInspectDate = (date: string) => {
    setSelectedCell(null);
    setDayDetail(null);
    setDrawerError(null);
    setDrawerLoading(true);
    setDrawerOpen(true);

    fetchDayDetail(regionId, date)
      .then((res) => {
        setDayDetail(res);
        setDrawerLoading(false);
      })
      .catch((err) => {
        setDrawerError(err instanceof Error ? err.message : 'Unable to load day detail.');
        setDrawerLoading(false);
      });
  };

  const currentRegionName =
    regions.find((r) => r.id === regionId)?.name ?? 'Pan-Asian Transboundary Domain';

  if (!entered) {
    return <CinematicLanding onEnter={() => handleEnter('overview')} />;
  }

  return (
    <div className="min-h-screen bg-[#080D1A] text-[#E8EEF7] flex font-sans">
      <Sidebar
        activeView={activeView}
        setActiveView={setActiveView}
        health={health}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        onReturnToLanding={handleReturnToLanding}
      />

      <div className="fc-premium-bg flex-1 flex flex-col min-w-0">
        {/* Quiet 56px Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E8EEF7]/[0.09] bg-[#060A14] px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              data-testid="mobile-menu-button"
              aria-label="Open navigation"
              className="rounded-lg border border-white/[0.08] bg-[#19191B] p-2 text-[#A1A1A6] hover:text-[#EDEDED] lg:hidden"
            >
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            </button>

            <h1 className="text-[15px] font-medium text-[#EDEDED] truncate">
              {VIEW_TITLES[activeView]}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={regionId}
              onChange={(e) => setRegionId(e.target.value)}
              data-testid="command-center-region-selector"
              aria-label="Select region"
              className="h-8 rounded-lg border border-white/[0.08] bg-[#19191B] px-2.5 text-[12px] text-[#EDEDED] hover:border-white/[0.14]"
            >
              <option value="asia">Pan-Asia (direct)</option>
              <option value="india">India (derived est.)</option>
              <option value="china">China (derived est.)</option>
              <option value="pakistan">Pakistan (derived est.)</option>
              <option value="iran">Eastern Iran (derived est.)</option>
              <option value="afghanistan">Afghanistan (derived est.)</option>
              <option value="malaysia">Malaysia (derived est.)</option>
              <option value="nepal_bhutan">Nepal &amp; Bhutan (derived est.)</option>
              <option value="srilanka">Sri Lanka (derived est.)</option>
            </select>

            <div
              className="hidden sm:flex items-center rounded-lg border border-white/[0.08] bg-[#19191B] p-0.5 text-[12px]"
              role="group"
              aria-label="Display mode"
              data-testid="mode-switch-toggle"
            >
              <button
                type="button"
                data-testid="mode-tactical-button"
                onClick={() => setUserMode('tactical')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  userMode === 'tactical' ? 'bg-[#232325] text-[#EDEDED]' : 'text-[#85858B] hover:text-[#EDEDED]'
                }`}
              >
                Tactical
              </button>
              <button
                type="button"
                data-testid="mode-research-button"
                onClick={() => setUserMode('research')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  userMode === 'research' ? 'bg-[#232325] text-[#EDEDED]' : 'text-[#85858B] hover:text-[#EDEDED]'
                }`}
              >
                Research
              </button>
            </div>

            <span
              data-testid="data-freshness-status"
              className={`hidden md:inline-flex items-center gap-1.5 font-mono text-[11px] px-2 ${
                healthError ? 'text-[#E86A2C]' : 'text-[#8290A8]'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${healthError ? 'bg-[#E86A2C]' : 'bg-[#6096F0]'}`} />
              {healthError ? 'API offline' : `as of ${health?.data_as_of ?? '2026-11-13'}`}
            </span>
          </div>
        </header>

        {/* Main Workspace with smooth GPU-only view transition */}
        <main className="fc-workspace flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {userMode === 'research' && (
            <div
              data-testid="research-provenance-strip"
              className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E8EEF7]/[0.09] bg-[#0D1424] px-4 py-2 font-mono text-[11px] text-[#8290A8]"
            >
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="text-[#6096F0]">Research mode</span>
                <span>Source: NASA FIRMS archive</span>
                <span>Sensors: M-C61 / J1V-C2 / J2V-C2</span>
                <span>Version: {health?.processing_version ?? '2.0.0-archive'}</span>
                <span>As of: {health?.data_as_of ?? '2026-11-13'}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveView('data')}
                className="text-[#E86A2C] hover:underline"
              >
                Open provenance manifest &rarr;
              </button>
            </div>
          )}

          <div key={activeView} className="fc-view-enter">
          {activeView === 'overview' && (
            <OverviewHome
              regionId={regionId}
              onNavigate={setActiveView}
              onInspectDate={handleInspectDate}
            />
          )}

          {activeView === 'map' && <GeospatialMap />}

          {activeView === 'calendar' && (
            <div className="space-y-4">
              {calendarError && (
                <div
                  data-testid="calendar-api-error"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E86A2C]/40 bg-[#E86A2C]/10 px-4 py-3 text-[13px] text-[#E8EEF7]"
                >
                  <span>Calendar API error: {calendarError}</span>
                  <button
                    type="button"
                    onClick={loadCalendar}
                    className="rounded-md border border-[#E8EEF7]/20 px-3 py-1 font-mono text-[11px] hover:bg-[#141D32]"
                  >
                    Retry
                  </button>
                </div>
              )}
              <CalendarView
                data={calendarData}
                loading={calendarLoading}
                mode={calMode}
                setMode={setCalMode}
                selectedYear={selectedYear}
                setSelectedYear={setSelectedYear}
                selectedCountry={regionId === 'asia' ? 'all' : regionId}
                setSelectedCountry={(cid) => setRegionId(cid === 'all' ? 'asia' : cid)}
                onSelectDate={handleInspectDate}
              />
            </div>
          )}

          {activeView === 'outlook' && <ForecastPanel />}

          {activeView === 'lab' && <SensorLab />}

          {activeView === 'trends' && <HistoricalTrends onSelectDate={handleInspectDate} />}

          {activeView === 'data' && <DataCenterAlerts />}
          </div>
        </main>

        {/* Quiet Footer */}
        <footer className="border-t border-[#E8EEF7]/[0.09] bg-[#060A14] px-4 py-3 sm:px-6 mt-auto">
          <div className="mx-auto flex max-w-[1600px] flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12px] text-[#85858B]">
            <span>
              NASA FIRMS active-fire detections identify thermal anomalies within satellite pixels, not mapped fire perimeters
            </span>
            <span className="font-mono text-[11px] shrink-0">
              NASA FIRMS / LANCE / ESDIS
            </span>
          </div>
        </footer>
      </div>

      <EvidenceDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        loading={drawerLoading}
        error={drawerError}
        dayDetail={dayDetail}
        gridCell={selectedCell}
        regionName={currentRegionName}
      />
    </div>
  );
}

export default App;
