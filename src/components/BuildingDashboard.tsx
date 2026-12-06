import { useMemo, useState } from 'react';
import { Copy, Plus, Search, Settings2 } from 'lucide-react';
import { SPECIAL_FLOOR_CODES, type Building, type BuildingStats, type Unit } from '../types/rental';
import {
  formatFloorLabel,
  formatKRW,
  formatPaymentSchedule,
  getLeaseDaysLeft,
  getSpaceTypeLabel,
  isUnitExpiringSoon,
  resolveRentCycle,
  resolveUnitSpaceType,
  sortUnitsNatural,
} from '../utils/format';

type FilterMode = 'all' | 'occupied' | 'vacant' | 'expiring' | 'unpaid';
type ViewMode = 'both' | 'matrix' | 'table';

interface BuildingDashboardProps {
  building: Building;
  units: Unit[];
  stats: BuildingStats;
  onEditBuilding: () => void;
  onAddUnit: (defaultFloor?: number) => void;
  onSelectUnit: (unit: Unit) => void;
  onCopyUnit: (unit: Unit) => void;
  onTogglePayment: (unitId: string, nextStatus: 'paid' | 'unpaid') => Promise<void>;
}

export function BuildingDashboard({
  building,
  units,
  stats,
  onEditBuilding,
  onAddUnit,
  onSelectUnit,
  onCopyUnit,
  onTogglePayment,
}: BuildingDashboardProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('both');

  const sortedUnits = useMemo(() => sortUnitsNatural(units), [units]);

  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedUnits.filter((u) => {
      if (filter === 'occupied' && u.status !== 'occupied') return false;
      if (filter === 'vacant' && u.status !== 'vacant') return false;
      if (filter === 'unpaid' && (u.status !== 'occupied' || u.paymentStatus !== 'unpaid'))
        return false;
      if (filter === 'expiring' && !isUnitExpiringSoon(u)) return false;

      if (q) {
        const hay = `${u.unitNumber} ${u.businessName} ${u.businessType} ${u.tenantName} ${u.tenantPhone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sortedUnits, filter, searchQuery]);

  // Group filtered units by floor (top-to-bottom)
  const floorGroups = useMemo(() => {
    const map = new Map<number, Unit[]>();
    for (const u of filteredUnits) {
      const list = map.get(u.floor) ?? [];
      list.push(u);
      map.set(u.floor, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0] - a[0]);
  }, [filteredUnits]);

  const collectionRate =
    stats.totalMonthlyRent > 0
      ? Math.round((stats.collectedRent / stats.totalMonthlyRent) * 1000) / 10
      : 100;

  const monthlySubtotal = stats.totalMonthlyRent + stats.totalMaintenanceFee;
  const monthlyVat = Math.round(monthlySubtotal * 0.1);
  const monthlyTotalWithVat = monthlySubtotal + monthlyVat;

  return (
    <div className="space-y-6">
      {/* Building Identity & Quick Actions */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">{building.name}</h1>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {building.basementFloors > 0
                ? `지하 ${building.basementFloors}층 ~ 지상 ${building.totalFloors}층`
                : `지상 ${building.totalFloors}층`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>{building.address || '주소 미입력'}</span>
            {building.memo && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-600 dark:text-slate-300">{building.memo}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onEditBuilding}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] sm:min-h-[34px] text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>건물 정보 수정</span>
          </button>
          <button
            type="button"
            onClick={() => onAddUnit(1)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 min-h-[34px] text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>공간 · 호실 추가</span>
          </button>
        </div>
      </div>

      {/* 4-Column Building KPI Strip (2-col compact on phones) */}
      <div className="grid grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1.95fr)_minmax(0,0.95fr)] gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 sm:p-4 2xl:p-5 flex flex-col">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">임대율 · 현황</p>
          <div className="mt-1.5 sm:mt-2">
            <span className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {stats.occupancyRate}%
            </span>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 tabular-nums leading-snug">
              임대 {stats.occupiedUnits} / 공실 {stats.vacantUnits} (총 {stats.totalUnits}
              {stats.specialUnits > 0 ? ` · 특수 ${stats.specialUnits}` : '호'})
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 sm:p-4 2xl:p-5 flex flex-col">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">보증금 합계</p>
          <div className="mt-1.5 sm:mt-2">
            <span className="text-base sm:text-xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular break-all sm:break-normal">
              {formatKRW(stats.totalDeposit)}
            </span>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              임대중 {stats.occupiedUnits}
              {stats.specialUnits > 0 ? '개' : '호'} 기준
            </p>
          </div>
        </div>

        <div className="col-span-2 xl:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 sm:p-4 2xl:p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              월세 + 관리비 합계
            </p>
            <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium tabular-nums whitespace-nowrap">
              수납 {collectionRate}% (완납 {stats.paidCount}건)
            </span>
          </div>
          <div className="mt-2 space-y-1.5">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="text-xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular whitespace-nowrap">
                {formatKRW(monthlySubtotal)}
              </span>
              <span className="inline-flex items-baseline gap-1.5 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 whitespace-nowrap">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  부가세 10% 포함
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
                  {formatKRW(monthlyTotalWithVat)}
                </span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular leading-relaxed">
              월세 {formatKRW(stats.totalMonthlyRent)} · 관리비 {formatKRW(stats.totalMaintenanceFee)} · 부가세 {formatKRW(monthlyVat)}
            </p>
            {stats.yearlyUnitsCount > 0 && (
              <p className="text-[11px] text-sky-700 dark:text-sky-400 font-mono-tabular">
                연세(연납) 별도 {formatKRW(stats.totalYearlyRent)}/년 ({stats.yearlyUnitsCount}건 · 제외)
              </p>
            )}
          </div>
        </div>

        <div className="col-span-2 sm:col-span-2 xl:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 sm:p-4 2xl:p-5 flex sm:flex-col items-center sm:items-stretch justify-between gap-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">미납 · 만기임박 점검</p>
          <div className="sm:mt-2 flex flex-wrap items-baseline justify-end sm:justify-start gap-x-3 gap-y-1 tabular-nums">
            <button
              type="button"
              onClick={() => setFilter(filter === 'unpaid' ? 'all' : 'unpaid')}
              className={`text-lg sm:text-2xl font-bold cursor-pointer hover:underline whitespace-nowrap ${
                stats.unpaidCount > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              미납 {stats.unpaidCount}
            </button>
            <button
              type="button"
              onClick={() => setFilter(filter === 'expiring' ? 'all' : 'expiring')}
              className="text-xs sm:text-sm font-medium text-amber-700 dark:text-amber-400 cursor-pointer hover:underline whitespace-nowrap"
            >
              만기임박 {stats.expiringSoonCount}건
            </button>
          </div>
        </div>
      </div>

      {/* Filter & View Mode Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg overflow-x-auto no-scrollbar max-w-full">
            {(
              [
                {
                  id: 'all',
                  label: `전체 ${units.length}`,
                  activeClass: 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm',
                },
                {
                  id: 'occupied',
                  label: `임대중 ${stats.occupiedUnits}`,
                  activeClass: 'bg-emerald-600 text-white shadow-sm',
                },
                {
                  id: 'vacant',
                  label: `공실 ${stats.vacantUnits}`,
                  activeClass: 'bg-slate-700 dark:bg-slate-600 text-white shadow-sm',
                },
                {
                  id: 'expiring',
                  label: `만기임박 ${stats.expiringSoonCount}`,
                  activeClass: 'bg-amber-600 text-white shadow-sm',
                },
                {
                  id: 'unpaid',
                  label: `미납 ${stats.unpaidCount}`,
                  activeClass: 'bg-red-600 text-white shadow-sm',
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 min-h-[36px] sm:min-h-0 sm:py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  filter === tab.id
                    ? tab.activeClass
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-full sm:w-auto">
            {(
              [
                { id: 'both', mobileLabel: '전체 보기', label: '배치도 + 대장' },
                { id: 'matrix', mobileLabel: '배치도', label: '층별 배치도' },
                { id: 'table', mobileLabel: '임대 대장', label: '임대 대장' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className={`px-2 sm:px-2.5 min-h-[38px] sm:min-h-0 sm:py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === mode.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="sm:hidden">{mode.mobileLabel}</span>
                <span className="hidden sm:inline">{mode.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full xl:w-72">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="호실·공간명, 상호·업체, 임차인, 업종 검색"
            className="w-full pl-9 pr-3 min-h-[42px] sm:min-h-0 sm:py-2 text-base sm:text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
          />
        </div>
      </div>

      {/* Empty Building Units State */}
      {units.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-12 text-center space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {building.name}에 등록된 임대 공간이 없습니다
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
            상가 호실뿐만 아니라 옥상 통신안테나·광고판, 건물 외벽 LED 전광판 등 다양한 임대 공간을 등록해
            보증금, 월세, 수납 상태를 한눈에 관리할 수 있습니다.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => onAddUnit(1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>첫 호실 등록하기</span>
            </button>
            <button
              type="button"
              onClick={() => onAddUnit(SPECIAL_FLOOR_CODES.rooftop)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>옥상 (안테나·광고판)</span>
            </button>
            <button
              type="button"
              onClick={() => onAddUnit(SPECIAL_FLOOR_CODES.exterior)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>외벽 (LED 전광판)</span>
            </button>
            <button
              type="button"
              onClick={() => onAddUnit(SPECIAL_FLOOR_CODES.facility)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>특수 · 부대 공간</span>
            </button>
          </div>
        </div>
      ) : filteredUnits.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">조건에 일치하는 공간이나 호실이 없습니다.</p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setSearchQuery('');
            }}
            className="text-xs font-medium text-slate-600 dark:text-slate-400 underline hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
          >
            필터 초기화
          </button>
        </div>
      ) : (
        <>
          {/* Floor-by-Floor Visual Unit Matrix */}
          {(viewMode === 'both' || viewMode === 'matrix') && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">층별 · 공간별 임대 배치도</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    각 호실 및 특수 공간을 클릭해 임차인·계약 정보와 수납 상태를 바로 수정할 수 있습니다.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-medium">
                    <span
                      className="w-3 h-3 rounded-sm bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-400 dark:border-emerald-700"
                      aria-hidden="true"
                    />
                    임대중 · 완납
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-300 font-medium">
                    <span
                      className="w-3 h-3 rounded-sm bg-red-100 dark:bg-red-950/60 border border-red-400 dark:border-red-700"
                      aria-hidden="true"
                    />
                    미납
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300 font-medium">
                    <span
                      className="w-3 h-3 rounded-sm bg-amber-100 dark:bg-amber-950/60 border border-amber-400 dark:border-amber-700"
                      aria-hidden="true"
                    />
                    만기임박
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400 font-medium">
                    <span
                      className="w-3 h-3 rounded-sm bg-slate-200 dark:bg-slate-800 border border-dashed border-slate-400 dark:border-slate-600"
                      aria-hidden="true"
                    />
                    공실
                  </span>
                </div>
              </div>

              <div className="px-4 sm:px-5 py-2.5 bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                  특수 임대 공간 빠른 추가
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5 sm:pb-0">
                  <button
                    type="button"
                    onClick={() => onAddUnit(SPECIAL_FLOOR_CODES.rooftop)}
                    className="inline-flex items-center gap-1 px-2.5 min-h-[34px] sm:min-h-0 sm:py-1 text-[11px] font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>옥상 (안테나·광고판)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddUnit(SPECIAL_FLOOR_CODES.exterior)}
                    className="inline-flex items-center gap-1 px-2.5 min-h-[34px] sm:min-h-0 sm:py-1 text-[11px] font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>외벽 (LED 전광판)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddUnit(SPECIAL_FLOOR_CODES.facility)}
                    className="inline-flex items-center gap-1 px-2.5 min-h-[34px] sm:min-h-0 sm:py-1 text-[11px] font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>특수 · 부대 공간</span>
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {floorGroups.map(([floorNum, floorUnits]) => {
                  const isSpecialSection =
                    floorNum === SPECIAL_FLOOR_CODES.rooftop ||
                    floorNum === SPECIAL_FLOOR_CODES.exterior ||
                    floorNum === SPECIAL_FLOOR_CODES.facility;

                  return (
                  <div key={floorNum} className="flex flex-col sm:flex-row">
                    <div className="sm:w-24 xl:w-28 px-4 py-2 sm:py-4 bg-slate-50 dark:bg-slate-800/60 border-b sm:border-b-0 sm:border-r border-slate-200 dark:border-slate-800 flex sm:flex-col items-center sm:items-start justify-between shrink-0">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatFloorLabel(floorNum)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAddUnit(floorNum)}
                        className="min-h-[34px] sm:min-h-0 px-2.5 py-1 -mr-2 sm:mr-0 sm:px-0 sm:py-0 text-xs sm:text-[11px] font-medium text-slate-600 dark:text-slate-300 sm:text-slate-500 sm:dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap cursor-pointer"
                      >
                        {isSpecialSection ? '+ 공간' : '+ 호실'}
                      </button>
                    </div>

                    <div className="flex-1 p-2.5 sm:p-3.5 grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 min-[1440px]:grid-cols-4 gap-2 sm:gap-3">
                      {floorUnits.map((unit) => {
                        const spaceType = resolveUnitSpaceType(unit);
                        const isSpecial = spaceType !== 'unit';
                        const isYearly = resolveRentCycle(unit) === 'yearly';
                        const isVacant = unit.status === 'vacant';
                        const isUnpaid = !isVacant && unit.paymentStatus === 'unpaid';
                        const daysLeft = getLeaseDaysLeft(unit.leaseEnd);
                        const isExpired = !isVacant && daysLeft !== null && daysLeft < 0;
                        const isExpiringWithin60 =
                          !isVacant && daysLeft !== null && daysLeft >= 0 && daysLeft <= 60;

                        let surfaceStyle =
                          'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-800 hover:border-emerald-500 dark:hover:border-emerald-600';
                        let dividerStyle = 'border-emerald-200/80 dark:border-emerald-900/60';

                        if (isVacant) {
                          surfaceStyle =
                            'bg-slate-100/90 dark:bg-slate-800/60 border-dashed border-slate-300 dark:border-slate-700 hover:border-slate-500 dark:hover:border-slate-500';
                          dividerStyle = 'border-slate-200 dark:border-slate-700';
                        } else if (isUnpaid) {
                          surfaceStyle =
                            'bg-red-50/80 dark:bg-red-950/35 border-red-300 dark:border-red-800 hover:border-red-500 dark:hover:border-red-600';
                          dividerStyle = 'border-red-200/80 dark:border-red-900/60';
                        } else if (isExpiringWithin60) {
                          surfaceStyle =
                            'bg-amber-50/80 dark:bg-amber-950/35 border-amber-300 dark:border-amber-800 hover:border-amber-500 dark:hover:border-amber-600';
                          dividerStyle = 'border-amber-200/80 dark:border-amber-900/60';
                        }

                        return (
                          <button
                            key={unit.id}
                            type="button"
                            onClick={() => onSelectUnit(unit)}
                            className={`text-left p-3.5 rounded-md border transition-colors cursor-pointer flex flex-col justify-between gap-2.5 ${surfaceStyle}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums leading-snug">
                                {isSpecial && (
                                  <span className="inline-block mr-1.5 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-slate-900/10 dark:bg-white/10 text-slate-700 dark:text-slate-200 align-middle">
                                    {getSpaceTypeLabel(spaceType)}
                                  </span>
                                )}
                                <span>{unit.unitNumber}</span>
                                {unit.areaPyeong > 0 && (
                                  <span className="font-normal text-slate-500 dark:text-slate-400 ml-1.5">
                                    {unit.areaPyeong}평
                                  </span>
                                )}
                              </span>
                              <div className="flex items-center justify-end flex-wrap gap-1 shrink-0">
                                {isVacant ? (
                                  <span className="text-[11px] font-semibold whitespace-nowrap text-slate-600 dark:text-slate-400">
                                    공실
                                  </span>
                                ) : isUnpaid ? (
                                  <>
                                    <span className="text-[11px] font-semibold whitespace-nowrap text-red-700 dark:text-red-300">
                                      {isYearly ? '연납 미납' : '당월 미납'}
                                    </span>
                                    {(isExpired || isExpiringWithin60) && (
                                      <span className="px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap rounded bg-amber-100/90 dark:bg-amber-950/70 border border-amber-300/80 dark:border-amber-700/70 text-amber-800 dark:text-amber-300">
                                        {isExpired ? '만기 경과' : `D-${daysLeft}`}
                                      </span>
                                    )}
                                  </>
                                ) : isExpired ? (
                                  <>
                                    <span className="px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap rounded bg-emerald-200/70 dark:bg-emerald-900/70 text-emerald-900 dark:text-emerald-200">
                                      {isYearly ? '연납 완납' : '완납'}
                                    </span>
                                    <span className="px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap rounded bg-amber-100/90 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700/80 text-amber-800 dark:text-amber-300">
                                      만기 경과
                                    </span>
                                  </>
                                ) : isExpiringWithin60 ? (
                                  <>
                                    <span className="px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap rounded bg-emerald-100 dark:bg-emerald-900/60 border border-emerald-300/80 dark:border-emerald-700/70 text-emerald-800 dark:text-emerald-300">
                                      {isYearly ? '연납 완납' : '완납'}
                                    </span>
                                    <span className="text-[11px] font-semibold whitespace-nowrap text-amber-800 dark:text-amber-300">
                                      {`만기 D-${daysLeft}`}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-[11px] font-semibold whitespace-nowrap text-emerald-800 dark:text-emerald-300">
                                    {isYearly ? '연납 · 완납' : '임대중 · 완납'}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div>
                              {isVacant ? (
                                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                                  {isSpecial ? '임대 모집중' : '임차인 모집중'}
                                </p>
                              ) : (
                                <>
                                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {unit.businessName || unit.tenantName || '임차인 미입력'}
                                  </p>
                                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">
                                    {[unit.businessType, unit.tenantName].filter(Boolean).join(' · ') ||
                                      '업종 미입력'}
                                  </p>
                                </>
                              )}
                            </div>

                            <div className={`pt-2 border-t space-y-1 text-xs tabular-nums ${dividerStyle}`}>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500 dark:text-slate-400">
                                  {isVacant ? '희망 보증금' : '보증금'}
                                </span>
                                <span className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
                                  {formatKRW(unit.deposit)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500 dark:text-slate-400">
                                  {isVacant
                                    ? isYearly
                                      ? '희망 연세'
                                      : '희망 월세'
                                    : isYearly
                                      ? '연 임대료'
                                      : '월세'}
                                </span>
                                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                                  {formatKRW(unit.monthlyRent)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500 dark:text-slate-400">관리비</span>
                                <span className="font-mono-tabular font-medium text-slate-700 dark:text-slate-300">
                                  {formatKRW(unit.maintenanceFee)}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* High-Density Lease Ledger Table */}
          {(viewMode === 'both' || viewMode === 'table') && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">공간 · 호실별 임대 대장</h2>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  표시 중 {filteredUnits.length}건
                </span>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 md:divide-y-0 md:grid md:grid-cols-2 md:gap-3 md:p-4 xl:hidden">
                {filteredUnits.map((unit) => {
                  const spaceType = resolveUnitSpaceType(unit);
                  const isSpecial = spaceType !== 'unit';
                  const isYearly = resolveRentCycle(unit) === 'yearly';
                  const isVacant = unit.status === 'vacant';
                  const daysLeft = getLeaseDaysLeft(unit.leaseEnd);
                  const isExpired = !isVacant && daysLeft !== null && daysLeft < 0;
                  const isExpiringWithin60 =
                    !isVacant && daysLeft !== null && daysLeft >= 0 && daysLeft <= 60;
                  const expiringSoon = isExpired || isExpiringWithin60;
                  const isUnpaid = !isVacant && unit.paymentStatus === 'unpaid';
                  const rowSurface = isVacant
                    ? 'bg-slate-100/75 dark:bg-slate-800/45'
                    : isUnpaid
                      ? 'bg-red-50/40 dark:bg-red-950/20'
                      : isExpiringWithin60
                        ? 'bg-amber-50/40 dark:bg-amber-950/20'
                        : 'bg-emerald-50/25 dark:bg-emerald-950/15';

                  return (
                    <div
                      key={`${unit.id}_m`}
                      onClick={() => onSelectUnit(unit)}
                      className={`p-4 md:rounded-md md:border md:border-slate-200 md:dark:border-slate-800 space-y-2.5 cursor-pointer ${rowSurface}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {isSpecial ? (
                              <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-slate-900/10 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                                {getSpaceTypeLabel(spaceType)}
                              </span>
                            ) : null}
                            {isYearly && (
                              <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">
                                연납
                              </span>
                            )}
                            <span className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                              {isSpecial
                                ? unit.unitNumber
                                : `${formatFloorLabel(unit.floor, spaceType)} ${unit.unitNumber}`}
                            </span>
                            {unit.areaPyeong > 0 && (
                              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                {unit.areaPyeong}평
                              </span>
                            )}
                            {isVacant ? (
                              <span className="text-xs text-slate-600 dark:text-slate-400 font-semibold">공실</span>
                            ) : isUnpaid ? (
                              <>
                                <span className="text-xs text-red-700 dark:text-red-400 font-semibold">미납</span>
                                {(isExpired || isExpiringWithin60) && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                                    {isExpired ? '만기경과' : '만기임박'}
                                  </span>
                                )}
                              </>
                            ) : isExpired ? (
                              <>
                                <span className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">완납</span>
                                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                                  만기경과
                                </span>
                              </>
                            ) : isExpiringWithin60 ? (
                              <>
                                <span className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">완납</span>
                                <span className="text-xs text-amber-700 dark:text-amber-400 font-semibold">만기임박</span>
                              </>
                            ) : (
                              <span className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">임대중 · 완납</span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                            {isVacant
                              ? isSpecial
                                ? '임대 모집중'
                                : '임차인 모집중'
                              : `${unit.businessName || unit.tenantName || '상호 미입력'}${unit.tenantName && unit.businessName ? ` · ${unit.tenantName}` : ''}`}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onCopyUnit(unit);
                            }}
                            title="호실 복사"
                            aria-label={`${unit.unitNumber} 복사`}
                            className="min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 sm:p-1.5 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 bg-white/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded transition-colors cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {!isVacant && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void onTogglePayment(
                                  unit.id,
                                  unit.paymentStatus === 'paid' ? 'unpaid' : 'paid'
                                );
                              }}
                              className={`min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 sm:py-1 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                                unit.paymentStatus === 'paid'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                  : 'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-300 border-red-200 dark:border-red-800'
                              }`}
                            >
                              {unit.paymentStatus === 'paid' ? '완납' : '미납'}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-mono-tabular text-slate-700 dark:text-slate-300">
                          보증금 {formatKRW(unit.deposit)} · {isYearly ? '연세' : '월세'}{' '}
                          {formatKRW(unit.monthlyRent)} · 관리비 {formatKRW(unit.maintenanceFee)}
                          {!isVacant ? ` (${formatPaymentSchedule(unit)})` : ''}
                        </span>
                        {!isVacant && unit.leaseEnd && daysLeft !== null && (
                          <span
                            className={`tabular-nums ${
                              expiringSoon
                                ? 'text-amber-700 dark:text-amber-400 font-medium'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {daysLeft >= 0 ? `D-${daysLeft}` : `만료 ${Math.abs(daysLeft)}일 경과`}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden xl:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-4">층 · 공간(호실)</th>
                      <th className="py-2.5 px-4">상태</th>
                      <th className="py-2.5 px-4">상호 · 업체 / 업종</th>
                      <th className="py-2.5 px-4">임차인 · 연락처</th>
                      <th className="py-2.5 px-4 text-right">보증금</th>
                      <th className="py-2.5 px-4 text-right">임대료 / 관리비</th>
                      <th className="py-2.5 px-4">계약기간</th>
                      <th className="py-2.5 px-4 text-right">수납 · 납부일</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {filteredUnits.map((unit) => {
                      const spaceType = resolveUnitSpaceType(unit);
                      const isSpecial = spaceType !== 'unit';
                      const isYearly = resolveRentCycle(unit) === 'yearly';
                      const isVacant = unit.status === 'vacant';
                      const daysLeft = getLeaseDaysLeft(unit.leaseEnd);
                      const isExpired = !isVacant && daysLeft !== null && daysLeft < 0;
                      const isExpiringWithin60 =
                        !isVacant && daysLeft !== null && daysLeft >= 0 && daysLeft <= 60;
                      const expiringSoon = isExpired || isExpiringWithin60;

                      const isUnpaid = !isVacant && unit.paymentStatus === 'unpaid';
                      const rowSurface = isVacant
                        ? 'bg-slate-100/75 dark:bg-slate-800/45 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                        : isUnpaid
                          ? 'bg-red-50/40 dark:bg-red-950/20 hover:bg-red-50/70 dark:hover:bg-red-950/35'
                          : isExpiringWithin60
                            ? 'bg-amber-50/40 dark:bg-amber-950/20 hover:bg-amber-50/70 dark:hover:bg-amber-950/35'
                            : 'bg-emerald-50/25 dark:bg-emerald-950/15 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30';

                      return (
                        <tr
                          key={unit.id}
                          onClick={() => onSelectUnit(unit)}
                          className={`transition-colors cursor-pointer ${rowSurface}`}
                        >
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                              {isSpecial && (
                                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-slate-900/10 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                                  {getSpaceTypeLabel(spaceType)}
                                </span>
                              )}
                              <span>
                                {isSpecial
                                  ? unit.unitNumber
                                  : `${formatFloorLabel(unit.floor, spaceType)} ${unit.unitNumber}`}
                              </span>
                            </div>
                            <div className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                              {unit.areaPyeong > 0 ? `${unit.areaPyeong}평` : '-'}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            {isVacant ? (
                              <span className="text-slate-600 dark:text-slate-400 font-semibold">공실</span>
                            ) : isUnpaid ? (
                              <div className="flex items-center gap-1.5">
                                <span className="text-red-700 dark:text-red-400 font-semibold">임대중 · 미납</span>
                                {(isExpired || isExpiringWithin60) && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                                    {isExpired ? '만기경과' : '만기임박'}
                                  </span>
                                )}
                              </div>
                            ) : isExpired ? (
                              <div className="flex items-center gap-1.5">
                                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">임대중 · 완납</span>
                                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                                  만기경과
                                </span>
                              </div>
                            ) : isExpiringWithin60 ? (
                              <div className="flex items-center gap-1.5">
                                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">임대중 · 완납</span>
                                <span className="text-amber-700 dark:text-amber-400 font-semibold">만기임박</span>
                              </div>
                            ) : (
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">임대중 · 완납</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {isVacant ? (
                              <span className="text-xs text-slate-400 dark:text-slate-500">-</span>
                            ) : (
                              <>
                                <div className="font-medium text-slate-900 dark:text-slate-100">
                                  {unit.businessName || '상호 미입력'}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                  {unit.businessType || '업종 미입력'}
                                </div>
                              </>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {isVacant ? (
                              <span className="text-xs text-slate-400 dark:text-slate-500">-</span>
                            ) : (
                              <>
                                <div className="text-slate-800 dark:text-slate-200">{unit.tenantName || '-'}</div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                  {unit.tenantPhone || '-'}
                                </div>
                              </>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {formatKRW(unit.deposit)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                              {isYearly ? (
                                <span className="inline-block mr-1 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 align-middle">
                                  연세
                                </span>
                              ) : null}
                              {formatKRW(unit.monthlyRent)}
                            </div>
                            <div className="font-mono-tabular text-xs text-slate-400 dark:text-slate-500">
                              관리비 {formatKRW(unit.maintenanceFee)}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {isVacant ? (
                              '-'
                            ) : unit.leaseEnd ? (
                              <div>
                                <div>
                                  {unit.leaseStart || '?'} ~ {unit.leaseEnd}
                                </div>
                                {daysLeft !== null && (
                                  <div
                                    className={`text-[11px] mt-0.5 ${
                                      expiringSoon
                                        ? 'text-amber-700 dark:text-amber-400 font-medium'
                                        : 'text-slate-400 dark:text-slate-500'
                                    }`}
                                  >
                                    {daysLeft >= 0
                                      ? `만기까지 ${daysLeft}일`
                                      : `만기 ${Math.abs(daysLeft)}일 경과`}
                                  </div>
                                )}
                              </div>
                            ) : (
                              '기간 미입력'
                            )}
                          </td>
                          <td
                            className="py-3 px-4 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-start justify-end gap-2">
                              {isVacant ? (
                                <span className="text-xs text-slate-400 dark:text-slate-500 py-1">해당없음</span>
                              ) : (
                                <div className="inline-flex flex-col items-end gap-0.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onTogglePayment(
                                        unit.id,
                                        unit.paymentStatus === 'paid' ? 'unpaid' : 'paid'
                                      )
                                    }
                                    className={`px-2.5 py-1 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                                      unit.paymentStatus === 'paid'
                                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-950/80'
                                        : 'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-300 border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-950/80'
                                    }`}
                                  >
                                    {unit.paymentStatus === 'paid' ? '완납' : '미납'}
                                  </button>
                                  <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                                    {formatPaymentSchedule(unit)}
                                  </span>
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={() => onCopyUnit(unit)}
                                title="호실 복사"
                                aria-label={`${unit.unitNumber} 복사`}
                                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
