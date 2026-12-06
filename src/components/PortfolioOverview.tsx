import { ArrowUpRight, Building2, Plus, Sparkles } from 'lucide-react';
import type { Building, BuildingStats, Unit } from '../types/rental';
import {
  formatFloorLabel,
  formatKRW,
  getLeaseDaysLeft,
  isUnitExpiringSoon,
  resolveRentCycle,
  resolveUnitSpaceType,
} from '../utils/format';

interface PortfolioOverviewProps {
  buildings: Building[];
  unitsByBuilding: Record<string, Unit[]>;
  statsByBuilding: Record<string, BuildingStats>;
  loading: boolean;
  seeding: boolean;
  onSelectBuilding: (buildingId: string) => void;
  onOpenAddBuilding: () => void;
  onSeedSample: () => Promise<void>;
  onTogglePayment: (buildingId: string, unitId: string, nextStatus: 'paid' | 'unpaid') => Promise<void>;
}

export function PortfolioOverview({
  buildings,
  unitsByBuilding,
  statsByBuilding,
  loading,
  seeding,
  onSelectBuilding,
  onOpenAddBuilding,
  onSeedSample,
  onTogglePayment,
}: PortfolioOverviewProps) {
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg animate-pulse"
            />
          ))}
        </div>
        <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg animate-pulse" />
      </div>
    );
  }

  if (buildings.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 sm:p-12 text-center max-w-2xl mx-auto my-3 sm:my-8 space-y-5">
        <div className="w-12 h-12 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto">
          <Building2 className="w-6 h-6 text-slate-700 dark:text-slate-300" />
        </div>
        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            아직 등록된 상가 건물이 없습니다
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
            관리할 건물명을 추가하면 건물별 관리 메뉴에 등록되며, 각 건물마다 층별 호실 배치도와
            임대 현황 대시보드를 바로 사용할 수 있습니다.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenAddBuilding}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 min-h-[44px] text-sm font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>첫 건물 추가하기</span>
          </button>
          <button
            type="button"
            disabled={seeding}
            onClick={onSeedSample}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 min-h-[44px] text-sm font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>{seeding ? '예시 데이터 생성 중...' : '예시 상가 건물 2곳 불러오기'}</span>
          </button>
        </div>
      </div>
    );
  }

  // Aggregate portfolio metrics
  let totalUnits = 0;
  let totalOccupied = 0;
  let totalSpecialUnits = 0;
  let totalYearlyUnits = 0;
  let totalMonthlyRent = 0;
  let totalYearlyRent = 0;
  let totalMaintenanceFee = 0;
  let collectedRent = 0;
  let totalDeposit = 0;
  let totalUnpaid = 0;
  let totalExpiring = 0;

  const attentionUnits: Array<{ building: Building; unit: Unit; reason: 'unpaid' | 'expiring' | 'both' }> = [];

  for (const b of buildings) {
    const st = statsByBuilding[b.id];
    if (st) {
      totalUnits += st.totalUnits;
      totalOccupied += st.occupiedUnits;
      totalSpecialUnits += st.specialUnits ?? 0;
      totalYearlyUnits += st.yearlyUnitsCount ?? 0;
      totalMonthlyRent += st.totalMonthlyRent;
      totalYearlyRent += st.totalYearlyRent ?? 0;
      totalMaintenanceFee += st.totalMaintenanceFee;
      collectedRent += st.collectedRent;
      totalDeposit += st.totalDeposit;
      totalUnpaid += st.unpaidCount;
      totalExpiring += st.expiringSoonCount;
    }

    const units = unitsByBuilding[b.id] || [];
    for (const u of units) {
      if (u.status !== 'occupied') continue;
      const unpaid = u.paymentStatus === 'unpaid';
      const expiring = isUnitExpiringSoon(u);
      if (unpaid && expiring) {
        attentionUnits.push({ building: b, unit: u, reason: 'both' });
      } else if (unpaid) {
        attentionUnits.push({ building: b, unit: u, reason: 'unpaid' });
      } else if (expiring) {
        attentionUnits.push({ building: b, unit: u, reason: 'expiring' });
      }
    }
  }

  const occupancyRate = totalUnits > 0 ? Math.round((totalOccupied / totalUnits) * 1000) / 10 : 0;
  const collectionRate =
    totalMonthlyRent > 0 ? Math.round((collectedRent / totalMonthlyRent) * 1000) / 10 : 100;

  const monthlySubtotal = totalMonthlyRent + totalMaintenanceFee;
  const monthlyVat = Math.round(monthlySubtotal * 0.1);
  const monthlyTotalWithVat = monthlySubtotal + monthlyVat;

  return (
    <div className="space-y-6">
      {/* Portfolio KPI Strip (2-col compact on phones) */}
      <div className="grid grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1.95fr)_minmax(0,0.95fr)] gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 sm:p-4 2xl:p-5 flex flex-col">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">전체 임대율 · 공간</p>
          <div className="mt-1.5 sm:mt-2">
            <span className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {occupancyRate}%
            </span>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums leading-snug">
              {totalOccupied} / {totalUnits}
              {totalSpecialUnits > 0 ? `개 (특수 ${totalSpecialUnits})` : '호'} ({buildings.length}개 건물)
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 sm:p-4 2xl:p-5 flex flex-col">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">보증금 합계</p>
          <div className="mt-1.5 sm:mt-2">
            <span className="text-base sm:text-xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular break-all sm:break-normal">
              {formatKRW(totalDeposit)}
            </span>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              임대중 {totalOccupied}
              {totalSpecialUnits > 0 ? '개' : '호'} 기준
            </p>
          </div>
        </div>

        <div className="col-span-2 xl:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 sm:p-4 2xl:p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              월세 + 관리비 합계
            </p>
            <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium tabular-nums whitespace-nowrap">
              수납 {collectionRate}%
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
              월세 {formatKRW(totalMonthlyRent)} · 관리비 {formatKRW(totalMaintenanceFee)} · 부가세 {formatKRW(monthlyVat)}
            </p>
            {totalYearlyUnits > 0 && (
              <p className="text-[11px] text-sky-700 dark:text-sky-400 font-mono-tabular">
                연세(연납) 별도 {formatKRW(totalYearlyRent)}/년 ({totalYearlyUnits}건 · 제외)
              </p>
            )}
          </div>
        </div>

        <div className="col-span-2 sm:col-span-2 xl:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 sm:p-4 2xl:p-5 flex sm:flex-col items-center sm:items-stretch justify-between gap-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">확인 필요 (미납 · 만기임박)</p>
          <div className="sm:mt-2 flex flex-wrap items-baseline justify-end sm:justify-start gap-x-3 gap-y-1 tabular-nums">
            <span
              className={`text-lg sm:text-2xl font-bold whitespace-nowrap ${
                totalUnpaid > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              미납 {totalUnpaid}건
            </span>
            <span className="text-xs sm:text-sm font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
              만기임박 {totalExpiring}건
            </span>
          </div>
        </div>
      </div>

      {/* Building-by-Building Summary Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">건물별 임대 현황 요약</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate sm:whitespace-normal">
              건물을 선택하면 층별 호실 배치도와 상세 임대 대장으로 이동합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddBuilding}
            className="inline-flex items-center gap-1.5 px-3 min-h-[36px] sm:min-h-0 sm:py-1.5 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>건물 추가</span>
          </button>
        </div>

        <div className="lg:hidden divide-y divide-slate-200 dark:divide-slate-800 md:divide-y-0 md:grid md:grid-cols-2 md:gap-3 md:p-4">
          {buildings.map((b) => {
            const st = statsByBuilding[b.id] || {
              totalUnits: 0,
              occupiedUnits: 0,
              vacantUnits: 0,
              specialUnits: 0,
              yearlyUnitsCount: 0,
              occupancyRate: 0,
              totalDeposit: 0,
              totalMonthlyRent: 0,
              totalYearlyRent: 0,
              totalMaintenanceFee: 0,
              collectedRent: 0,
              paidCount: 0,
              unpaidCount: 0,
              expiringSoonCount: 0,
            };

            return (
              <button
                key={`${b.id}_m`}
                type="button"
                onClick={() => onSelectBuilding(b.id)}
                className="w-full text-left p-4 md:rounded-md md:border md:border-slate-200 md:dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors space-y-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                      {b.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {b.address || '주소 미입력'} ·{' '}
                      {b.basementFloors > 0 ? `B${b.basementFloors}~${b.totalFloors}층` : `지상 ${b.totalFloors}층`}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-0.5 text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0">
                    <span>보기</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-slate-900 dark:bg-slate-100 rounded-full"
                      style={{ width: `${st.occupancyRate}%` }}
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                    {st.occupiedUnits}/{st.totalUnits}
                    {st.specialUnits > 0 ? '개' : '호'} ({st.occupancyRate}%)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">보증금 합계</span>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                      {formatKRW(st.totalDeposit)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500 dark:text-slate-400 block">월세 + 관리비</span>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                      {formatKRW(st.totalMonthlyRent + st.totalMaintenanceFee)}
                    </span>
                    {st.yearlyUnitsCount > 0 && (
                      <span className="block text-[11px] font-mono-tabular text-sky-700 dark:text-sky-400">
                        연세 별도 {formatKRW(st.totalYearlyRent)}/년
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  {st.unpaidCount > 0 ? (
                    <span className="text-red-600 dark:text-red-400 font-semibold">미납 {st.unpaidCount}건</span>
                  ) : (
                    <span className="text-emerald-700 dark:text-emerald-400">전액 완납</span>
                  )}
                  {st.expiringSoonCount > 0 && (
                    <>
                      <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                      <span className="text-amber-700 dark:text-amber-400 font-medium">
                        만기임박 {st.expiringSoonCount}
                      </span>
                    </>
                  )}
                  {st.vacantUnits > 0 && (
                    <>
                      <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                      <span className="text-slate-500 dark:text-slate-400">공실 {st.vacantUnits}</span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-5">건물명 · 주소</th>
                <th className="py-2.5 px-4">규모</th>
                <th className="py-2.5 px-4">임대 현황 (입점률)</th>
                <th className="py-2.5 px-4 text-right">보증금 합계</th>
                <th className="py-2.5 px-4 text-right">월세 + 관리비</th>
                <th className="py-2.5 px-4">수납 · 만기 알림</th>
                <th className="py-2.5 px-5 text-right">상세</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {buildings.map((b) => {
                const st = statsByBuilding[b.id] || {
                  totalUnits: 0,
                  occupiedUnits: 0,
                  vacantUnits: 0,
                  specialUnits: 0,
                  yearlyUnitsCount: 0,
                  occupancyRate: 0,
                  totalDeposit: 0,
                  totalMonthlyRent: 0,
                  totalYearlyRent: 0,
                  totalMaintenanceFee: 0,
                  collectedRent: 0,
                  paidCount: 0,
                  unpaidCount: 0,
                  expiringSoonCount: 0,
                };

                return (
                  <tr
                    key={b.id}
                    onClick={() => onSelectBuilding(b.id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{b.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {b.address || '주소 미입력'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {b.basementFloors > 0 ? `B${b.basementFloors}~${b.totalFloors}층` : `지상 ${b.totalFloors}층`}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3 min-w-[160px]">
                        <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-slate-900 dark:bg-slate-100 rounded-full"
                            style={{ width: `${st.occupancyRate}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                          {st.occupiedUnits}/{st.totalUnits}
                          {st.specialUnits > 0 ? '개' : '호'} ({st.occupancyRate}%)
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatKRW(st.totalDeposit)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="font-mono-tabular text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatKRW(st.totalMonthlyRent + st.totalMaintenanceFee)}
                      </div>
                      <div className="font-mono-tabular text-xs text-slate-400 dark:text-slate-500">
                        월세 {formatKRW(st.totalMonthlyRent)} · 관리비 {formatKRW(st.totalMaintenanceFee)}
                      </div>
                      {st.yearlyUnitsCount > 0 && (
                        <div className="font-mono-tabular text-[11px] text-sky-700 dark:text-sky-400">
                          연세 별도 {formatKRW(st.totalYearlyRent)}/년
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {st.unpaidCount > 0 ? (
                          <span className="text-red-600 dark:text-red-400 font-semibold">미납 {st.unpaidCount}건</span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-400">전액 완납</span>
                        )}
                        {st.expiringSoonCount > 0 && (
                          <>
                            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                            <span className="text-amber-700 dark:text-amber-400 font-medium">
                              만기임박 {st.expiringSoonCount}
                            </span>
                          </>
                        )}
                        {st.vacantUnits > 0 && (
                          <>
                            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                            <span className="text-slate-500 dark:text-slate-400">공실 {st.vacantUnits}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap">
                        <span>대시보드</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Action-Needed Units Across Buildings */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">수납 미납 · 계약 만기 임박 공간</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            전체 건물 중 임대료 미납이거나 60일 이내 계약 종료 예정인 호실 · 특수 공간입니다.
          </p>
        </div>

        {attentionUnits.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            미납되거나 만기가 임박한 공간이 없습니다. 모든 건물이 정상 임대 상태입니다.
          </div>
        ) : (
          <>
            <div className="lg:hidden divide-y divide-slate-200 dark:divide-slate-800 md:divide-y-0 md:grid md:grid-cols-2 md:gap-3 md:p-4">
              {attentionUnits.map(({ building, unit, reason }) => {
                const daysLeft = getLeaseDaysLeft(unit.leaseEnd);
                const floorLabel = formatFloorLabel(unit.floor, resolveUnitSpaceType(unit));
                const isYearly = resolveRentCycle(unit) === 'yearly';
                return (
                  <div key={`${building.id}_${unit.id}_m`} className="p-4 md:rounded-md md:border md:border-slate-200 md:dark:border-slate-800 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectBuilding(building.id)}
                        className="text-left min-w-0 cursor-pointer"
                      >
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {building.name} · {floorLabel} {unit.unitNumber}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                          {unit.businessName || unit.tenantName || '상호 미입력'}
                          {unit.tenantName && unit.businessName ? ` (${unit.tenantName})` : ''}
                        </div>
                      </button>

                      {unit.paymentStatus === 'unpaid' ? (
                        <button
                          type="button"
                          onClick={() => onTogglePayment(building.id, unit.id, 'paid')}
                          className="px-3 min-h-[38px] sm:min-h-0 sm:py-1.5 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors shrink-0 cursor-pointer"
                        >
                          완납 처리
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectBuilding(building.id)}
                          className="px-3 min-h-[38px] sm:min-h-0 sm:py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
                        >
                          건물 보기
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono-tabular font-medium text-slate-900 dark:text-slate-100">
                        {isYearly ? '연세' : '월세'} {formatKRW(unit.monthlyRent)}
                      </span>
                      <div className="flex items-center gap-2">
                        {reason === 'both' && (
                          <span className="font-semibold text-red-600 dark:text-red-400">
                            {daysLeft !== null && daysLeft < 0 ? '미납 · 만기경과' : '미납 · 만기임박'}
                          </span>
                        )}
                        {reason === 'unpaid' && (
                          <span className="font-semibold text-red-600 dark:text-red-400">
                            {isYearly ? '연납 미납' : '당월 미납'}
                          </span>
                        )}
                        {reason === 'expiring' && (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">완납</span>
                            <span className="font-semibold text-amber-700 dark:text-amber-400">
                              {daysLeft !== null && daysLeft < 0 ? '만기 경과' : '만기 임박'}
                            </span>
                          </span>
                        )}
                        {unit.leaseEnd && daysLeft !== null && (
                          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                            ({daysLeft >= 0 ? `D-${daysLeft}` : `만료 ${Math.abs(daysLeft)}일 경과`})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-5">건물 · 위치/호실</th>
                  <th className="py-2.5 px-4">상호/업체 · 임차인</th>
                  <th className="py-2.5 px-4 text-right">임대료</th>
                  <th className="py-2.5 px-4">계약 만기</th>
                  <th className="py-2.5 px-4">구분</th>
                  <th className="py-2.5 px-5 text-right">빠른 처리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {attentionUnits.map(({ building, unit, reason }) => {
                  const daysLeft = getLeaseDaysLeft(unit.leaseEnd);
                  const floorLabel = formatFloorLabel(unit.floor, resolveUnitSpaceType(unit));
                  const isYearly = resolveRentCycle(unit) === 'yearly';
                  return (
                    <tr key={`${building.id}_${unit.id}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-3 px-5">
                        <button
                          type="button"
                          onClick={() => onSelectBuilding(building.id)}
                          className="text-left hover:underline cursor-pointer"
                        >
                          <span className="font-semibold text-slate-900 dark:text-slate-100">{building.name}</span>
                          <span className="text-slate-400 dark:text-slate-500 mx-1.5" aria-hidden="true">·</span>
                          <span className="text-slate-700 dark:text-slate-300 font-medium">
                            {floorLabel} {unit.unitNumber}
                          </span>
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {unit.businessName || unit.tenantName || '상호 미입력'}
                        </span>
                        {unit.tenantName && unit.businessName && (
                          <span className="text-xs text-slate-500 dark:text-slate-400 ml-2">{unit.tenantName}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
                          {isYearly ? '연' : '월'}
                        </span>
                        {formatKRW(unit.monthlyRent)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {unit.leaseEnd ? (
                          <span>
                            {unit.leaseEnd}
                            {daysLeft !== null && (
                              <span className="ml-1.5 text-amber-700 dark:text-amber-400 font-medium">
                                ({daysLeft >= 0 ? `D-${daysLeft}` : `만료 ${Math.abs(daysLeft)}일 경과`})
                              </span>
                            )}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        {reason === 'both' && (
                          <span className="font-semibold text-red-600 dark:text-red-400">
                            {daysLeft !== null && daysLeft < 0 ? '미납 · 만기경과' : '미납 · 만기임박'}
                          </span>
                        )}
                        {reason === 'unpaid' && (
                          <span className="font-semibold text-red-600 dark:text-red-400">
                            {isYearly ? '연납 미납' : '당월 미납'}
                          </span>
                        )}
                        {reason === 'expiring' && (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">완납</span>
                            <span className="font-semibold text-amber-700 dark:text-amber-400">
                              {daysLeft !== null && daysLeft < 0 ? '만기 경과' : '만기 임박'}
                            </span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {unit.paymentStatus === 'unpaid' ? (
                          <button
                            type="button"
                            onClick={() => onTogglePayment(building.id, unit.id, 'paid')}
                            className="px-2.5 py-1 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors cursor-pointer"
                          >
                            완납 처리
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSelectBuilding(building.id)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            건물 보기
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>
    </div>
  );
}
