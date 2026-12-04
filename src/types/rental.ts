import type { Timestamp } from 'firebase/firestore';

export type UnitStatus = 'occupied' | 'vacant';
export type PaymentStatus = 'paid' | 'unpaid' | 'na';
export type SpaceType = 'unit' | 'rooftop' | 'exterior' | 'facility';
export type RentCycle = 'monthly' | 'yearly';

export const SPECIAL_FLOOR_CODES = {
  rooftop: 903,
  exterior: 902,
  facility: 901,
} as const;

export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  BUILDING_NAME_MAX: 80,
  BUILDING_ADDRESS_MAX: 200,
  BUILDING_MEMO_MAX: 500,
  BUILDING_FLOORS_MIN: 1,
  BUILDING_FLOORS_MAX: 100,
  BASEMENT_FLOORS_MIN: 0,
  BASEMENT_FLOORS_MAX: 20,
  UNIT_NUMBER_MAX: 30,
  UNIT_FLOOR_MIN: -20,
  UNIT_FLOOR_MAX: 100,
  AREA_PYEONG_MAX: 10000,
  TENANT_NAME_MAX: 60,
  BUSINESS_NAME_MAX: 80,
  BUSINESS_TYPE_MAX: 40,
  TENANT_PHONE_MAX: 30,
  DEPOSIT_MAX: 100000000000,
  RENT_MAX: 1000000000,
  NOTES_MAX: 500,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
} as const;

export interface Building {
  id: string;
  ownerId: string;
  name: string;
  address: string;
  totalFloors: number;
  basementFloors: number;
  memo: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Unit {
  id: string;
  buildingId: string;
  ownerId: string;
  unitNumber: string;
  floor: number;
  spaceType?: SpaceType;
  areaPyeong: number;
  status: UnitStatus;
  tenantName: string;
  businessName: string;
  businessType: string;
  tenantPhone: string;
  deposit: number;
  monthlyRent: number;
  rentCycle?: RentCycle;
  maintenanceFee: number;
  paymentStatus: PaymentStatus;
  paymentMonth?: number;
  paymentDay: number;
  leaseStart: string;
  leaseEnd: string;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BuildingFormInput {
  name: string;
  address: string;
  totalFloors: number;
  basementFloors: number;
  memo: string;
  autoGenerateUnits?: boolean;
  unitsPerFloor?: number;
}

export interface UnitFormInput {
  unitNumber: string;
  floor: number;
  spaceType?: SpaceType;
  areaPyeong: number;
  status: UnitStatus;
  tenantName: string;
  businessName: string;
  businessType: string;
  tenantPhone: string;
  deposit: number;
  monthlyRent: number;
  rentCycle?: RentCycle;
  maintenanceFee: number;
  paymentStatus: PaymentStatus;
  paymentMonth?: number;
  paymentDay: number;
  leaseStart: string;
  leaseEnd: string;
  notes: string;
}

export interface BuildingStats {
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  specialUnits: number;
  yearlyUnitsCount: number;
  occupancyRate: number;
  totalDeposit: number;
  totalMonthlyRent: number;
  totalYearlyRent: number;
  totalMaintenanceFee: number;
  collectedRent: number;
  paidCount: number;
  unpaidCount: number;
  expiringSoonCount: number;
}

export interface BackupUnitRecord {
  unitNumber: string;
  floor: number;
  spaceType?: SpaceType;
  areaPyeong: number;
  status: UnitStatus;
  tenantName: string;
  businessName: string;
  businessType: string;
  tenantPhone: string;
  deposit: number;
  monthlyRent: number;
  rentCycle?: RentCycle;
  maintenanceFee: number;
  paymentStatus: PaymentStatus;
  paymentMonth?: number;
  paymentDay: number;
  leaseStart: string;
  leaseEnd: string;
  notes: string;
}

export interface BackupBuildingRecord {
  name: string;
  address: string;
  totalFloors: number;
  basementFloors: number;
  memo: string;
  units: BackupUnitRecord[];
}

export interface PortfolioBackupPayload {
  app: 'building-note';
  version: 1;
  exportedAt: string;
  buildings: BackupBuildingRecord[];
}
