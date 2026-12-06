import { useState } from 'react';
import { Building2, LayoutGrid, Menu, Plus, X } from 'lucide-react';
import type { Building, BuildingStats } from '../types/rental';

interface MobileBottomNavProps {
  buildings: Building[];
  statsByBuilding: Record<string, BuildingStats>;
  selectedView: 'overview' | string;
  activeBuilding: Building | null;
  onSelectView: (view: 'overview' | string) => void;
  onPrimaryAdd: () => void;
  onOpenAddBuilding: () => void;
  onOpenMenu: () => void;
}

export function MobileBottomNav({
  buildings,
  statsByBuilding,
  selectedView,
  activeBuilding,
  onSelectView,
  onPrimaryAdd,
  onOpenAddBuilding,
  onOpenMenu,
}: MobileBottomNavProps) {
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const handleBuildingTabClick = () => {
    if (buildings.length === 0) {
      onOpenAddBuilding();
      return;
    }
    if (buildings.length === 1 && selectedView === 'overview') {
      onSelectView(buildings[0].id);
      return;
    }
    setSwitcherOpen(true);
  };

  return (
    <>
      <nav
        aria-label="모바일 하단 탐색"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-14">
          <button
            type="button"
            onClick={() => onSelectView('overview')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
              selectedView === 'overview'
                ? 'text-slate-900 dark:text-white font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span>전체 현황</span>
          </button>

          <button
            type="button"
            onClick={handleBuildingTabClick}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
              selectedView !== 'overview'
                ? 'text-slate-900 dark:text-white font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Building2 className="w-5 h-5" />
            <span className="truncate max-w-[76px]">
              {activeBuilding ? activeBuilding.name : `건물 (${buildings.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={onPrimaryAdd}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 cursor-pointer"
          >
            <Plus className="w-5 h-5" />
            <span>{activeBuilding ? '공간 추가' : '건물 추가'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenMenu}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
            <span>메뉴 · 백업</span>
          </button>
        </div>
      </nav>

      {/* Mobile Building Switcher Bottom Sheet */}
      {switcherOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end bg-slate-950/60">
          <div
            className="fixed inset-0"
            onClick={() => setSwitcherOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-building-switcher-title"
            className="relative z-10 w-full max-h-[82dvh] flex flex-col bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-2xl overflow-hidden"
          >
            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 shrink-0" aria-hidden="true" />
            <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <h2
                id="mobile-building-switcher-title"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                건물 선택 ({buildings.length})
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSwitcherOpen(false);
                    onOpenAddBuilding();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 min-h-[36px] text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>건물 추가</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSwitcherOpen(false)}
                  aria-label="닫기"
                  className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center text-slate-400 dark:text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              {buildings.map((b) => {
                const st = statsByBuilding[b.id];
                const isActive = selectedView === b.id;
                const unpaid = st?.unpaidCount ?? 0;
                const total = st?.totalUnits ?? 0;
                const occupied = st?.occupiedUnits ?? 0;

                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      onSelectView(b.id);
                      setSwitcherOpen(false);
                    }}
                    className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-slate-100 dark:bg-slate-800/80'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {b.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {b.address || '주소 미입력'}
                      </p>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        {occupied}/{total}호
                      </p>
                      {unpaid > 0 ? (
                        <p className="text-[11px] font-semibold text-red-600 dark:text-red-400 mt-0.5">
                          미납 {unpaid}건
                        </p>
                      ) : (
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                          완납
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
