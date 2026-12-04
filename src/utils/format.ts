import {
  SPECIAL_FLOOR_CODES,
  type BuildingStats,
  type RentCycle,
  type SpaceType,
  type Unit,
} from '../types/rental';

export function formatKRW(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString('ko-KR')}원`;
}

export function formatNumberWithCommas(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  return Math.round(value).toLocaleString('ko-KR');
}

export function formatCompactKRW(amount: number): string {
  return formatKRW(amount);
}

export function resolveUnitSpaceType(unit: { spaceType?: SpaceType; floor: number }): SpaceType {
  if (
    unit.spaceType === 'rooftop' ||
    unit.spaceType === 'exterior' ||
    unit.spaceType === 'facility' ||
    unit.spaceType === 'unit'
  ) {
    return unit.spaceType;
  }
  if (unit.floor === SPECIAL_FLOOR_CODES.rooftop) return 'rooftop';
  if (unit.floor === SPECIAL_FLOOR_CODES.exterior) return 'exterior';
  if (unit.floor === SPECIAL_FLOOR_CODES.facility) return 'facility';
  return 'unit';
}

export function getSpaceTypeLabel(spaceType: SpaceType): string {
  switch (spaceType) {
    case 'rooftop':
      return '옥상';
    case 'exterior':
      return '외벽';
    case 'facility':
      return '특수·부대';
    default:
      return '일반 호실';
  }
}

export function resolveRentCycle(unit: { rentCycle?: RentCycle }): RentCycle {
  return unit.rentCycle === 'yearly' ? 'yearly' : 'monthly';
}

export function getMonthlyRentOnly(unit: { monthlyRent?: number; rentCycle?: RentCycle }): number {
  return resolveRentCycle(unit) === 'yearly' ? 0 : unit.monthlyRent || 0;
}

export function formatPaymentSchedule(unit: {
  rentCycle?: RentCycle;
  paymentMonth?: number;
  paymentDay: number;
}): string {
  const day = unit.paymentDay || 1;
  if (resolveRentCycle(unit) === 'yearly') {
    const month = unit.paymentMonth && unit.paymentMonth >= 1 && unit.paymentMonth <= 12 ? unit.paymentMonth : 1;
    return `매년 ${month}월 ${day}일`;
  }
  return `매월 ${day}일`;
}

export function formatFloorLabel(floor: number, spaceType?: SpaceType): string {
  if (spaceType === 'rooftop' || floor === SPECIAL_FLOOR_CODES.rooftop) return '옥상';
  if (spaceType === 'exterior' || floor === SPECIAL_FLOOR_CODES.exterior) return '외벽';
  if (spaceType === 'facility' || floor === SPECIAL_FLOOR_CODES.facility) return '특수·부대';
  if (floor < 0) return `B${Math.abs(floor)}층`;
  if (floor === 0) return '1층';
  return `${floor}층`;
}

export function getLeaseDaysLeft(leaseEnd: string): number | null {
  if (!leaseEnd) return null;
  const parsed = new Date(`${leaseEnd}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = parsed.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function isUnitExpiringSoon(unit: Unit, thresholdDays = 60): boolean {
  if (unit.status !== 'occupied' || !unit.leaseEnd) return false;
  const days = getLeaseDaysLeft(unit.leaseEnd);
  return days !== null && days <= thresholdDays;
}

export function computeBuildingStats(units: Unit[]): BuildingStats {
  const totalUnits = units.length;
  const occupied = units.filter((u) => u.status === 'occupied');
  const vacantUnits = totalUnits - occupied.length;
  const specialUnits = units.filter((u) => resolveUnitSpaceType(u) !== 'unit').length;
  const yearlyUnitsCount = occupied.filter((u) => resolveRentCycle(u) === 'yearly').length;
  const occupancyRate = totalUnits > 0 ? Math.round((occupied.length / totalUnits) * 1000) / 10 : 0;

  let totalDeposit = 0;
  let totalMonthlyRent = 0;
  let totalYearlyRent = 0;
  let totalMaintenanceFee = 0;
  let collectedRent = 0;
  let paidCount = 0;
  let unpaidCount = 0;
  let expiringSoonCount = 0;

  for (const u of occupied) {
    const isYearly = resolveRentCycle(u) === 'yearly';
    const monthlyOnlyRent = isYearly ? 0 : u.monthlyRent || 0;
    totalDeposit += u.deposit || 0;
    if (isYearly) {
      totalYearlyRent += u.monthlyRent || 0;
    } else {
      totalMonthlyRent += monthlyOnlyRent;
    }
    totalMaintenanceFee += u.maintenanceFee || 0;
    if (u.paymentStatus === 'paid') {
      paidCount += 1;
      collectedRent += monthlyOnlyRent;
    } else if (u.paymentStatus === 'unpaid') {
      unpaidCount += 1;
    }
    if (isUnitExpiringSoon(u)) {
      expiringSoonCount += 1;
    }
  }

  return {
    totalUnits,
    occupiedUnits: occupied.length,
    vacantUnits,
    specialUnits,
    yearlyUnitsCount,
    occupancyRate,
    totalDeposit,
    totalMonthlyRent,
    totalYearlyRent,
    totalMaintenanceFee,
    collectedRent,
    paidCount,
    unpaidCount,
    expiringSoonCount,
  };
}

export function sortUnitsNatural(units: Unit[]): Unit[] {
  return [...units].sort((a, b) => {
    if (a.floor !== b.floor) return b.floor - a.floor;
    return a.unitNumber.localeCompare(b.unitNumber, 'ko', { numeric: true });
  });
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addMonthsISO(baseIso: string, months: number): string {
  const d = new Date(`${baseIso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  d.setMonth(d.getMonth() + months);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function suggestCopiedUnitNumber(sourceNumber: string, existingUnits: Unit[]): string {
  const trimmed = sourceNumber.trim();
  if (!trimmed) return '';

  const existingSet = new Set(existingUnits.map((u) => u.unitNumber.trim()));
  const numericMatch = trimmed.match(/^(.*?)(\d+)(호?)$/);

  if (numericMatch) {
    const [, prefix, numStr, suffix] = numericMatch;
    const baseNum = Number(numStr);
    if (Number.isFinite(baseNum)) {
      for (let step = 1; step <= 200; step += 1) {
        const nextNumStr = String(baseNum + step).padStart(numStr.length, '0');
        const candidate = `${prefix}${nextNumStr}${suffix}`;
        if (!existingSet.has(candidate)) {
          return candidate;
        }
      }
    }
  }

  const firstCopy = `${trimmed} (복사)`;
  if (!existingSet.has(firstCopy)) return firstCopy;

  for (let idx = 2; idx <= 99; idx += 1) {
    const candidate = `${trimmed} (${idx})`;
    if (!existingSet.has(candidate)) return candidate;
  }

  return firstCopy;
}

