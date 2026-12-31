import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Calendar,
  Database,
  Flame,
  LayoutGrid,
  LineChart,
  MapPin,
  Radio,
  TrendingUp,
  X,
} from 'lucide-react';
import { HealthResponse, ViewId } from '../types';

interface SidebarProps {
  activeView: ViewId;
  setActiveView: (view: ViewId) => void;
  health: HealthResponse | null;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  onReturnToLanding: () => void;
}

const NAV_GROUPS: {
  heading: string;
  items: { id: ViewId; label: string; icon: React.FC<{ className?: string; strokeWidth?: number }> }[];
}[] = [
  {
    heading: 'Monitor',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutGrid },
      { id: 'map', label: 'Geospatial map', icon: MapPin },
      { id: 'calendar', label: 'Harmonized calendar', icon: Calendar },
    ],
  },
  {
    heading: 'Analyze',
    items: [
      { id: 'outlook', label: 'Predictive outlook', icon: LineChart },
      { id: 'lab', label: 'Sensor lab', icon: Radio },
      { id: 'trends', label: 'Historical trends', icon: TrendingUp },
    ],
  },
  {
    heading: 'System',
    items: [
      { id: 'data', label: 'Data center & alerts', icon: Database },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  setActiveView,
  health,
  mobileOpen,
  setMobileOpen,
  onReturnToLanding,
}) => {
  const navInnerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Partial<Record<ViewId, HTMLButtonElement | null>>>({});
  const [pill, setPill] = useState<{ top: number; height: number; visible: boolean }>({
    top: 0,
    height: 36,
    visible: false,
  });

  const measurePill = useCallback(() => {
    const btn = itemRefs.current[activeView];
    const container = navInnerRef.current;
    if (!btn || !container) return;
    const btnRect = btn.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    setPill({
      top: btnRect.top - containerRect.top,
      height: btnRect.height,
      visible: true,
    });
  }, [activeView]);

  useLayoutEffect(() => {
    measurePill();
  }, [measurePill]);

  useEffect(() => {
    window.addEventListener('resize', measurePill);
    return () => window.removeEventListener('resize', measurePill);
  }, [measurePill]);

  const total = health?.total_detections ?? 20935359;
  const days = health?.calendar_days ?? 2509;
  const dataAsOf = health?.data_as_of ?? '2026-11-13';

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[248px] shrink-0 flex-col border-r border-[#E8EEF7]/[0.09] bg-[#060A14] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Primary navigation"
        data-testid="sidebar"
      >
        {/* Brand */}
        <div className="flex h-14 items-center justify-between border-b border-[#E8EEF7]/[0.09] px-4">
          <button
            type="button"
            onClick={onReturnToLanding}
            data-testid="sidebar-brand-button"
            title="Return to entry screen"
            className="flex items-center gap-2.5 text-left rounded-md px-1 py-1 -mx-1 hover:bg-[#E8EEF7]/[0.04] transition-colors"
          >
            <Flame className="h-4 w-4 text-[#E86A2C]" strokeWidth={1.75} />
            <span className="text-[15px] font-medium tracking-[0.04em] text-[#E8EEF7]">
              FIRECHRONOS
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            data-testid="sidebar-close-button"
            className="rounded-md p-1.5 text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#F1F5F9] lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Navigation with smooth sliding active pill */}
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <div ref={navInnerRef} className="relative">
            <div
              className="fc-nav-pill"
              aria-hidden="true"
              style={{
                transform: `translateY(${pill.top}px)`,
                height: `${pill.height}px`,
                opacity: pill.visible ? 1 : 0,
              }}
            />

            {NAV_GROUPS.map((group, gIdx) => (
              <div key={group.heading} className={gIdx > 0 ? 'mt-6' : ''}>
                <div className="px-2.5 pb-2 text-[12px] font-normal text-[#64748B]">
                  {group.heading}
                </div>

                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeView === item.id;
                    return (
                      <button
                        key={item.id}
                        ref={(el) => {
                          itemRefs.current[item.id] = el;
                        }}
                        type="button"
                        data-testid={`nav-item-${item.id}`}
                        onClick={() => {
                          setActiveView(item.id);
                          setMobileOpen(false);
                        }}
                        aria-current={active ? 'page' : undefined}
                        className={`fc-tab-press relative z-10 flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[14px] transition-colors ${
                          active
                            ? 'font-medium text-[#F1F5F9]'
                            : 'font-normal text-[#94A3B8] hover:bg-white/[0.04] hover:text-[#F1F5F9]'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-colors ${
                            active ? 'text-[#E86A2C]' : 'text-[#8290A8]'
                          }`}
                          strokeWidth={1.5}
                        />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </nav>

        {/* Quiet Archive Meta Footer */}
        <div className="border-t border-white/[0.09] p-4 font-mono text-[11px] text-[#94A3B8]" data-testid="sidebar-sensor-status">
          <div className="flex items-center justify-between text-[#CBD5E1] mb-2">
            <span className="font-sans text-[12px]">Archive</span>
            <span>{days.toLocaleString()} days</span>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#6096F0]" />
                VIIRS N20
              </span>
              <span className="text-[#E8EEF7]">12,526,224</span>
            </div>
            <div className="flex justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#6096F0]/60" />
                VIIRS N21
              </span>
              <span className="text-[#E8EEF7]">6,371,894</span>
            </div>
            <div className="flex justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E86A2C]" />
                MODIS C6.1
              </span>
              <span className="text-[#E8EEF7]">2,037,241</span>
            </div>
            <div className="flex justify-between border-t border-[#E8EEF7]/[0.09] pt-1.5 mt-1.5 text-[#E8EEF7]">
              <span>Total</span>
              <span>{total.toLocaleString()}</span>
            </div>
          </div>
          <div className="mt-2 font-sans text-[11px] text-[#64748B]">
            Data through {dataAsOf}
          </div>
        </div>
      </aside>
    </>
  );
};
