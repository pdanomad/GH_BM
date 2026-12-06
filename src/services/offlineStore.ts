import {
  SPECIAL_FLOOR_CODES,
  type Building,
  type BuildingFormInput,
  type PortfolioBackupPayload,
  type Unit,
  type UnitFormInput,
} from '../types/rental';
import { addMonthsISO, getTodayISO } from '../utils/format';
import {
  buildPortfolioBackup,
  generateSafeId,
  sanitizeBuildingPayload,
  sanitizeUnitPayload,
} from './rentalService';

const CACHE_KEY_PREFIX = 'buildingnote_offline_cache_v1_';
const LOCAL_MODE_KEY = 'buildingnote_local_mode_v1';
const LOCAL_WORKSPACE_KEY = 'buildingnote_local_workspace_v1';
const LOCAL_OWNER_ID = 'local_offline_user';

export interface OfflineWorkspaceState {
  buildings: Building[];
  unitsByBuilding: Record<string, Unit[]>;
  updatedAt?: string;
}

export function saveOfflineSnapshot(
  uid: string,
  buildings: Building[],
  unitsByBuilding: Record<string, Unit[]>
): void {
  if (!uid || typeof localStorage === 'undefined') return;
  try {
    const payload: OfflineWorkspaceState = {
      buildings: buildings.map((b) => ({
        ...b,
        createdAt: null,
        updatedAt: null,
      })),
      unitsByBuilding: Object.fromEntries(
        Object.entries(unitsByBuilding).map(([bId, units]) => [
          bId,
          units.map((u) => ({
            ...u,
            createdAt: null,
            updatedAt: null,
          })),
        ])
      ),
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(`${CACHE_KEY_PREFIX}${uid}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadOfflineSnapshot(uid: string): OfflineWorkspaceState | null {
  if (!uid || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${CACHE_KEY_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OfflineWorkspaceState>;
    if (!Array.isArray(parsed.buildings)) return null;
    return {
      buildings: parsed.buildings,
      unitsByBuilding:
        parsed.unitsByBuilding && typeof parsed.unitsByBuilding === 'object'
          ? parsed.unitsByBuilding
          : {},
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return null;
  }
}

export function isLocalModeEnabled(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(LOCAL_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setLocalModeEnabled(enabled: boolean): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (enabled) {
      localStorage.setItem(LOCAL_MODE_KEY, 'true');
    } else {
      localStorage.removeItem(LOCAL_MODE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalWorkspace(): OfflineWorkspaceState {
  if (typeof localStorage === 'undefined') {
    return { buildings: [], unitsByBuilding: {} };
  }
  try {
    const raw = localStorage.getItem(LOCAL_WORKSPACE_KEY);
    if (!raw) return { buildings: [], unitsByBuilding: {} };
    const parsed = JSON.parse(raw) as Partial<OfflineWorkspaceState>;
    return {
      buildings: Array.isArray(parsed.buildings) ? parsed.buildings : [],
      unitsByBuilding:
        parsed.unitsByBuilding && typeof parsed.unitsByBuilding === 'object'
          ? parsed.unitsByBuilding
          : {},
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return { buildings: [], unitsByBuilding: {} };
  }
}

function saveLocalWorkspace(state: OfflineWorkspaceState): OfflineWorkspaceState {
  const next: OfflineWorkspaceState = {
    buildings: state.buildings,
    unitsByBuilding: state.unitsByBuilding,
    updatedAt: new Date().toISOString(),
  };
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LOCAL_WORKSPACE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function hasLocalWorkspaceData(): boolean {
  const ws = loadLocalWorkspace();
  return ws.buildings.length > 0;
}

export function clearLocalWorkspace(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(LOCAL_WORKSPACE_KEY);
  } catch {
    // Ignore
  }
}

export function buildLocalWorkspaceBackupPayload(): PortfolioBackupPayload | null {
  const ws = loadLocalWorkspace();
  if (ws.buildings.length === 0) return null;
  return buildPortfolioBackup(ws.buildings, ws.unitsByBuilding);
}

export function localCreateBuilding(input: BuildingFormInput): {
  buildingId: string;
  state: OfflineWorkspaceState;
} {
  const current = loadLocalWorkspace();
  const buildingId = generateSafeId('bld');
  const clean = sanitizeBuildingPayload(input);

  const newBuilding: Building = {
    id: buildingId,
    ownerId: LOCAL_OWNER_ID,
    ...clean,
    createdAt: null,
    updatedAt: null,
  };

  const generatedUnits: Unit[] = [];
  if (input.autoGenerateUnits) {
    const unitsPerFloor = Math.max(1, Math.min(8, Math.round(input.unitsPerFloor ?? 2)));
    for (let f = -clean.basementFloors; f <= clean.totalFloors; f += 1) {
      if (f === 0) continue;
      for (let u = 1; u <= unitsPerFloor; u += 1) {
        const unitId = generateSafeId('unit');
        const floorPrefix = f < 0 ? `B${Math.abs(f)}` : `${f}`;
        generatedUnits.push({
          id: unitId,
          buildingId,
          ownerId: LOCAL_OWNER_ID,
          unitNumber: `${floorPrefix}0${u}호`,
          floor: f,
          spaceType: 'unit',
          areaPyeong: 18,
          status: 'vacant',
          tenantName: '',
          businessName: '',
          businessType: '',
          tenantPhone: '',
          deposit: 0,
          monthlyRent: 0,
          rentCycle: 'monthly',
          maintenanceFee: 0,
          paymentStatus: 'na',
          paymentMonth: 1,
          paymentDay: 1,
          leaseStart: '',
          leaseEnd: '',
          notes: '',
          createdAt: null,
          updatedAt: null,
        });
      }
    }
  }

  const next = saveLocalWorkspace({
    buildings: [...current.buildings, newBuilding],
    unitsByBuilding: {
      ...current.unitsByBuilding,
      [buildingId]: generatedUnits,
    },
  });

  return { buildingId, state: next };
}

export function localUpdateBuilding(
  buildingId: string,
  input: BuildingFormInput
): OfflineWorkspaceState {
  const current = loadLocalWorkspace();
  const clean = sanitizeBuildingPayload(input);
  return saveLocalWorkspace({
    buildings: current.buildings.map((b) => (b.id === buildingId ? { ...b, ...clean } : b)),
    unitsByBuilding: current.unitsByBuilding,
  });
}

export function localDeleteBuildingWithUnits(buildingId: string): OfflineWorkspaceState {
  const current = loadLocalWorkspace();
  const nextUnits = { ...current.unitsByBuilding };
  delete nextUnits[buildingId];
  return saveLocalWorkspace({
    buildings: current.buildings.filter((b) => b.id !== buildingId),
    unitsByBuilding: nextUnits,
  });
}

export function localCreateUnit(
  buildingId: string,
  input: UnitFormInput
): OfflineWorkspaceState {
  const current = loadLocalWorkspace();
  const clean = sanitizeUnitPayload(input);
  const newUnit: Unit = {
    id: generateSafeId('unit'),
    buildingId,
    ownerId: LOCAL_OWNER_ID,
    ...clean,
    createdAt: null,
    updatedAt: null,
  };
  const existing = current.unitsByBuilding[buildingId] || [];
  return saveLocalWorkspace({
    buildings: current.buildings,
    unitsByBuilding: {
      ...current.unitsByBuilding,
      [buildingId]: [...existing, newUnit],
    },
  });
}

export function localUpdateUnit(
  buildingId: string,
  unitId: string,
  input: UnitFormInput
): OfflineWorkspaceState {
  const current = loadLocalWorkspace();
  const clean = sanitizeUnitPayload(input);
  const existing = current.unitsByBuilding[buildingId] || [];
  return saveLocalWorkspace({
    buildings: current.buildings,
    unitsByBuilding: {
      ...current.unitsByBuilding,
      [buildingId]: existing.map((u) => (u.id === unitId ? { ...u, ...clean } : u)),
    },
  });
}

export function localToggleUnitPaymentStatus(
  buildingId: string,
  unitId: string,
  nextStatus: 'paid' | 'unpaid'
): OfflineWorkspaceState {
  const current = loadLocalWorkspace();
  const existing = current.unitsByBuilding[buildingId] || [];
  return saveLocalWorkspace({
    buildings: current.buildings,
    unitsByBuilding: {
      ...current.unitsByBuilding,
      [buildingId]: existing.map((u) =>
        u.id === unitId ? { ...u, paymentStatus: nextStatus } : u
      ),
    },
  });
}

export function localDeleteUnit(buildingId: string, unitId: string): OfflineWorkspaceState {
  const current = loadLocalWorkspace();
  const existing = current.unitsByBuilding[buildingId] || [];
  return saveLocalWorkspace({
    buildings: current.buildings,
    unitsByBuilding: {
      ...current.unitsByBuilding,
      [buildingId]: existing.filter((u) => u.id !== unitId),
    },
  });
}

export function localSeedSamplePortfolio(): {
  firstBuildingId: string;
  state: OfflineWorkspaceState;
} {
  const today = getTodayISO();
  const soonDate = addMonthsISO(today, 1);

  const samplePayload: PortfolioBackupPayload = {
    app: 'building-note',
    version: 1,
    exportedAt: new Date().toISOString(),
    buildings: [
      {
        name: '성수 아틀리에 타워',
        address: '서울시 성동구 연무장길 45',
        totalFloors: 4,
        basementFloors: 1,
        memo: '1층 리테일 전면 유리 상권 · 매월 25일 관리비 정산',
        units: [
          {
            unitNumber: 'B101호',
            floor: -1,
            spaceType: 'unit',
            areaPyeong: 34,
            status: 'occupied',
            businessName: '스튜디오 노아',
            businessType: '사진·콘텐츠 스튜디오',
            tenantName: '김서준',
            tenantPhone: '010-4821-3390',
            deposit: 40000000,
            monthlyRent: 2400000,
            rentCycle: 'monthly',
            maintenanceFee: 250000,
            paymentStatus: 'paid',
            paymentMonth: 1,
            paymentDay: 1,
            leaseStart: '2025-03-01',
            leaseEnd: '2027-02-28',
            notes: '방음 설비 완료',
          },
          {
            unitNumber: '101호',
            floor: 1,
            spaceType: 'unit',
            areaPyeong: 26,
            status: 'occupied',
            businessName: '로우커피 성수점',
            businessType: '카페·디저트',
            tenantName: '이민지',
            tenantPhone: '010-9134-5520',
            deposit: 120000000,
            monthlyRent: 5800000,
            rentCycle: 'monthly',
            maintenanceFee: 380000,
            paymentStatus: 'paid',
            paymentMonth: 1,
            paymentDay: 5,
            leaseStart: '2024-06-01',
            leaseEnd: '2027-05-31',
            notes: '테라스 전용 사용',
          },
          {
            unitNumber: '102호',
            floor: 1,
            spaceType: 'unit',
            areaPyeong: 19,
            status: 'occupied',
            businessName: '오브젝트 랩',
            businessType: '라이프스타일 편집샵',
            tenantName: '박지훈',
            tenantPhone: '010-3320-1184',
            deposit: 80000000,
            monthlyRent: 4200000,
            rentCycle: 'monthly',
            maintenanceFee: 300000,
            paymentStatus: 'unpaid',
            paymentMonth: 1,
            paymentDay: 1,
            leaseStart: '2025-01-15',
            leaseEnd: soonDate,
            notes: '재계약 조건 협의 예정',
          },
          {
            unitNumber: '201호',
            floor: 2,
            spaceType: 'unit',
            areaPyeong: 28,
            status: 'occupied',
            businessName: '모먼트 헤어살롱',
            businessType: '미용·뷰티',
            tenantName: '최유리',
            tenantPhone: '010-6509-8821',
            deposit: 50000000,
            monthlyRent: 3100000,
            rentCycle: 'monthly',
            maintenanceFee: 280000,
            paymentStatus: 'paid',
            paymentMonth: 1,
            paymentDay: 10,
            leaseStart: '2025-05-01',
            leaseEnd: '2027-04-30',
            notes: '',
          },
          {
            unitNumber: '202호',
            floor: 2,
            spaceType: 'unit',
            areaPyeong: 21,
            status: 'vacant',
            businessName: '',
            businessType: '',
            tenantName: '',
            tenantPhone: '',
            deposit: 45000000,
            monthlyRent: 2700000,
            rentCycle: 'monthly',
            maintenanceFee: 220000,
            paymentStatus: 'na',
            paymentMonth: 1,
            paymentDay: 1,
            leaseStart: '',
            leaseEnd: '',
            notes: '원상복구 및 도배 완료, 즉시 입주 가능',
          },
          {
            unitNumber: '옥상 통신안테나 (SKT)',
            floor: SPECIAL_FLOOR_CODES.rooftop,
            spaceType: 'rooftop',
            areaPyeong: 0,
            status: 'occupied',
            businessName: 'SK텔레콤 기지국',
            businessType: '통신사 기지국·중계기',
            tenantName: '김민수',
            tenantPhone: '010-2104-8830',
            deposit: 10000000,
            monthlyRent: 10200000,
            rentCycle: 'yearly',
            maintenanceFee: 0,
            paymentStatus: 'paid',
            paymentMonth: 3,
            paymentDay: 1,
            leaseStart: '2024-03-01',
            leaseEnd: '2027-02-28',
            notes: '옥상 북동측 안테나 및 중계기 함체 1식 (연 1회 일시불 납부)',
          },
          {
            unitNumber: '정면 외벽 LED 전광판',
            floor: SPECIAL_FLOOR_CODES.exterior,
            spaceType: 'exterior',
            areaPyeong: 0,
            status: 'occupied',
            businessName: '에이펙스 미디어',
            businessType: 'LED 전광판·디지털광고',
            tenantName: '이준영',
            tenantPhone: '010-9045-1203',
            deposit: 20000000,
            monthlyRent: 1800000,
            rentCycle: 'monthly',
            maintenanceFee: 120000,
            paymentStatus: 'paid',
            paymentMonth: 1,
            paymentDay: 5,
            leaseStart: '2025-01-01',
            leaseEnd: '2027-12-31',
            notes: '도로변 2~3층 외벽 대형 LED 전광판',
          },
        ],
      },
      {
        name: '테헤란 스퀘어 프라자',
        address: '서울시 강남구 테헤란로 218',
        totalFloors: 3,
        basementFloors: 0,
        memo: '역세권 오피스 상권 · 주차 12대 가능',
        units: [
          {
            unitNumber: '101호',
            floor: 1,
            spaceType: 'unit',
            areaPyeong: 24,
            status: 'occupied',
            businessName: '온누리 메디컬 약국',
            businessType: '약국·의료',
            tenantName: '오세진',
            tenantPhone: '010-2219-9043',
            deposit: 150000000,
            monthlyRent: 6500000,
            rentCycle: 'monthly',
            maintenanceFee: 450000,
            paymentStatus: 'paid',
            paymentMonth: 1,
            paymentDay: 1,
            leaseStart: '2024-01-01',
            leaseEnd: '2028-12-31',
            notes: '장기 우량 임차인',
          },
          {
            unitNumber: '201호',
            floor: 2,
            spaceType: 'unit',
            areaPyeong: 42,
            status: 'occupied',
            businessName: '강남 연세치과의원',
            businessType: '병원·의원',
            tenantName: '윤태영',
            tenantPhone: '010-8402-7195',
            deposit: 100000000,
            monthlyRent: 5200000,
            rentCycle: 'monthly',
            maintenanceFee: 500000,
            paymentStatus: 'paid',
            paymentMonth: 1,
            paymentDay: 5,
            leaseStart: '2024-04-01',
            leaseEnd: '2029-03-31',
            notes: '',
          },
        ],
      },
    ],
  };

  const restored = localRestorePortfolioBackup(samplePayload, 'append');
  return {
    firstBuildingId: restored.firstBuildingId || restored.state.buildings[0].id,
    state: restored.state,
  };
}

export function localRestorePortfolioBackup(
  payload: PortfolioBackupPayload,
  mode: 'append' | 'replace'
): {
  restoredBuildings: number;
  restoredUnits: number;
  firstBuildingId: string | null;
  state: OfflineWorkspaceState;
} {
  const current = mode === 'replace' ? { buildings: [], unitsByBuilding: {} } : loadLocalWorkspace();
  const nextBuildings = [...current.buildings];
  const nextUnitsByBuilding: Record<string, Unit[]> = { ...current.unitsByBuilding };

  let firstBuildingId: string | null = null;
  let restoredUnits = 0;

  for (const b of payload.buildings) {
    const buildingId = generateSafeId('bld');
    if (!firstBuildingId) firstBuildingId = buildingId;
    const cleanBuilding = sanitizeBuildingPayload({
      name: b.name,
      address: b.address,
      totalFloors: b.totalFloors,
      basementFloors: b.basementFloors,
      memo: b.memo,
    });
    nextBuildings.push({
      id: buildingId,
      ownerId: LOCAL_OWNER_ID,
      ...cleanBuilding,
      createdAt: null,
      updatedAt: null,
    });

    const units: Unit[] = [];
    for (const u of b.units) {
      const cleanUnit = sanitizeUnitPayload(u);
      units.push({
        id: generateSafeId('unit'),
        buildingId,
        ownerId: LOCAL_OWNER_ID,
        ...cleanUnit,
        createdAt: null,
        updatedAt: null,
      });
      restoredUnits += 1;
    }
    nextUnitsByBuilding[buildingId] = units;
  }

  const state = saveLocalWorkspace({
    buildings: nextBuildings,
    unitsByBuilding: nextUnitsByBuilding,
  });

  return {
    restoredBuildings: payload.buildings.length,
    restoredUnits,
    firstBuildingId,
    state,
  };
}
