import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  getDocsFromCache,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BLUEPRINT_LIMITS,
  SPECIAL_FLOOR_CODES,
  type BackupBuildingRecord,
  type BackupUnitRecord,
  type Building,
  type BuildingFormInput,
  type PaymentStatus,
  type PortfolioBackupPayload,
  type RentCycle,
  type SpaceType,
  type Unit,
  type UnitFormInput,
  type UnitStatus,
} from '../types/rental';
import {
  addMonthsISO,
  formatFloorLabel,
  formatPaymentSchedule,
  getMonthlyRentOnly,
  getSpaceTypeLabel,
  getTodayISO,
  resolveRentCycle,
  resolveUnitSpaceType,
  sortUnitsNatural,
} from '../utils/format';

export interface SnapshotSyncMeta {
  fromCache: boolean;
  hasPendingWrites: boolean;
}

/**
 * Awaits a Firestore write when online, but resolves cleanly once queued in
 * Firestore's IndexedDB local cache if the device is offline or on a dead network
 * so drawers/modals never freeze on "저장 중...".
 */
async function commitOfflineSafe(
  writePromise: Promise<unknown>,
  path: string,
  operationType: OperationType
): Promise<void> {
  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const timeoutMs = isOffline ? 80 : 900;

  let settled = false;
  const guardedWrite = writePromise.then(
    () => {
      settled = true;
    },
    (error) => {
      if (settled) {
        // Log late background sync failure without unhandled rejection
        console.error('Deferred Firestore sync error:', path, error);
        return;
      }
      handleFirestoreError(error, operationType, path);
    }
  );

  let timerId: ReturnType<typeof setTimeout> | undefined;
  const localQueueFallback = new Promise<void>((resolve) => {
    timerId = setTimeout(() => {
      settled = true;
      resolve();
    }, timeoutMs);
  });

  try {
    await Promise.race([guardedWrite, localQueueFallback]);
  } finally {
    if (timerId !== undefined) clearTimeout(timerId);
  }
}

export function generateSafeId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const candidate = `${prefix}_${randomPart}`;
  return candidate.slice(0, BLUEPRINT_LIMITS.ID_MAX);
}

function clampInt(val: number, min: number, max: number): number {
  const n = Math.round(Number.isFinite(val) ? val : min);
  return Math.max(min, Math.min(max, n));
}

function clampNum(val: number, min: number, max: number): number {
  const n = Number.isFinite(val) ? val : min;
  return Math.max(min, Math.min(max, n));
}

function sanitizeDate(val: string): string {
  const trimmed = (val || '').trim().slice(0, 10);
  if (!trimmed) return '';
  return BLUEPRINT_LIMITS.DATE_PATTERN.test(trimmed) ? trimmed : '';
}

export function sanitizeBuildingPayload(input: BuildingFormInput) {
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.BUILDING_NAME_MAX);
  if (!name) {
    throw new Error('건물명을 입력해 주세요.');
  }
  return {
    name,
    address: (input.address || '').trim().slice(0, BLUEPRINT_LIMITS.BUILDING_ADDRESS_MAX),
    totalFloors: clampInt(
      input.totalFloors,
      BLUEPRINT_LIMITS.BUILDING_FLOORS_MIN,
      BLUEPRINT_LIMITS.BUILDING_FLOORS_MAX
    ),
    basementFloors: clampInt(
      input.basementFloors,
      BLUEPRINT_LIMITS.BASEMENT_FLOORS_MIN,
      BLUEPRINT_LIMITS.BASEMENT_FLOORS_MAX
    ),
    memo: (input.memo || '').trim().slice(0, BLUEPRINT_LIMITS.BUILDING_MEMO_MAX),
  };
}

function sanitizeSpaceType(rawType: unknown, rawFloor: number): SpaceType {
  if (
    rawType === 'rooftop' ||
    rawType === 'exterior' ||
    rawType === 'facility' ||
    rawType === 'unit'
  ) {
    return rawType;
  }
  if (rawFloor === SPECIAL_FLOOR_CODES.rooftop) return 'rooftop';
  if (rawFloor === SPECIAL_FLOOR_CODES.exterior) return 'exterior';
  if (rawFloor === SPECIAL_FLOOR_CODES.facility) return 'facility';
  return 'unit';
}

function sanitizeRentCycle(rawCycle: unknown): RentCycle {
  return rawCycle === 'yearly' ? 'yearly' : 'monthly';
}

export function sanitizeUnitPayload(input: UnitFormInput) {
  const unitNumber = input.unitNumber.trim().slice(0, BLUEPRINT_LIMITS.UNIT_NUMBER_MAX);
  if (!unitNumber) {
    throw new Error('호실명 또는 공간명을 입력해 주세요.');
  }
  const status: UnitStatus = input.status === 'vacant' ? 'vacant' : 'occupied';
  const paymentStatus: PaymentStatus =
    status === 'vacant'
      ? 'na'
      : input.paymentStatus === 'unpaid'
        ? 'unpaid'
        : 'paid';
  const rentCycle = sanitizeRentCycle(input.rentCycle);

  const spaceType = sanitizeSpaceType(input.spaceType, input.floor);
  let floor: number;
  if (spaceType === 'rooftop') {
    floor = SPECIAL_FLOOR_CODES.rooftop;
  } else if (spaceType === 'exterior') {
    floor = SPECIAL_FLOOR_CODES.exterior;
  } else if (spaceType === 'facility') {
    floor = SPECIAL_FLOOR_CODES.facility;
  } else {
    floor = clampInt(input.floor, BLUEPRINT_LIMITS.UNIT_FLOOR_MIN, BLUEPRINT_LIMITS.UNIT_FLOOR_MAX);
    if (floor === 0) floor = 1;
  }

  return {
    unitNumber,
    floor,
    spaceType,
    areaPyeong: clampNum(input.areaPyeong, 0, BLUEPRINT_LIMITS.AREA_PYEONG_MAX),
    status,
    tenantName:
      status === 'vacant'
        ? ''
        : (input.tenantName || '').trim().slice(0, BLUEPRINT_LIMITS.TENANT_NAME_MAX),
    businessName:
      status === 'vacant'
        ? ''
        : (input.businessName || '').trim().slice(0, BLUEPRINT_LIMITS.BUSINESS_NAME_MAX),
    businessType:
      status === 'vacant'
        ? ''
        : (input.businessType || '').trim().slice(0, BLUEPRINT_LIMITS.BUSINESS_TYPE_MAX),
    tenantPhone:
      status === 'vacant'
        ? ''
        : (input.tenantPhone || '').trim().slice(0, BLUEPRINT_LIMITS.TENANT_PHONE_MAX),
    deposit: clampNum(input.deposit, 0, BLUEPRINT_LIMITS.DEPOSIT_MAX),
    monthlyRent: clampNum(input.monthlyRent, 0, BLUEPRINT_LIMITS.RENT_MAX),
    rentCycle,
    maintenanceFee: clampNum(input.maintenanceFee, 0, BLUEPRINT_LIMITS.RENT_MAX),
    paymentStatus,
    paymentMonth: clampInt(input.paymentMonth ?? 1, 1, 12),
    paymentDay: clampInt(input.paymentDay, 1, 31),
    leaseStart: status === 'vacant' ? '' : sanitizeDate(input.leaseStart),
    leaseEnd: status === 'vacant' ? '' : sanitizeDate(input.leaseEnd),
    notes: (input.notes || '').trim().slice(0, BLUEPRINT_LIMITS.NOTES_MAX),
  };
}

export function subscribeBuildings(
  ownerId: string,
  onData: (buildings: Building[], meta: SnapshotSyncMeta) => void
): () => void {
  const path = 'buildings';
  const q = query(collection(db, path), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const items: Building[] = snapshot.docs.map((d) => d.data() as Building);
      items.sort((a, b) => {
        const at = a.createdAt?.toMillis?.() ?? Date.now();
        const bt = b.createdAt?.toMillis?.() ?? Date.now();
        return at - bt;
      });
      onData(items, {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUnitsForBuilding(
  buildingId: string,
  ownerId: string,
  onData: (units: Unit[], meta: SnapshotSyncMeta) => void
): () => void {
  const path = `buildings/${buildingId}/units`;
  const q = query(collection(db, path), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const items: Unit[] = snapshot.docs.map((d) => d.data() as Unit);
      onData(items, {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createBuilding(
  ownerId: string,
  input: BuildingFormInput
): Promise<string> {
  const buildingId = generateSafeId('bld');
  const path = `buildings/${buildingId}`;
  const clean = sanitizeBuildingPayload(input);

  try {
    await commitOfflineSafe(
      setDoc(doc(db, 'buildings', buildingId), {
        id: buildingId,
        ownerId,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      path,
      OperationType.CREATE
    );

    if (input.autoGenerateUnits) {
      const unitsPerFloor = clampInt(input.unitsPerFloor ?? 2, 1, 8);
      const batch = writeBatch(db);
      for (let f = -clean.basementFloors; f <= clean.totalFloors; f++) {
        if (f === 0) continue;
        for (let u = 1; u <= unitsPerFloor; u++) {
          const unitId = generateSafeId('unit');
          const floorPrefix = f < 0 ? `B${Math.abs(f)}` : `${f}`;
          const unitNumber = `${floorPrefix}0${u}호`;
          batch.set(doc(db, 'buildings', buildingId, 'units', unitId), {
            id: unitId,
            buildingId,
            ownerId,
            unitNumber,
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
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await commitOfflineSafe(
        batch.commit(),
        `buildings/${buildingId}/units`,
        OperationType.CREATE
      );
    }

    return buildingId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBuilding(
  buildingId: string,
  input: BuildingFormInput
): Promise<void> {
  const path = `buildings/${buildingId}`;
  const clean = sanitizeBuildingPayload(input);
  await commitOfflineSafe(
    updateDoc(doc(db, 'buildings', buildingId), {
      ...clean,
      updatedAt: serverTimestamp(),
    }),
    path,
    OperationType.UPDATE
  );
}

export async function deleteBuildingWithUnits(
  buildingId: string,
  ownerId: string
): Promise<void> {
  const unitsPath = `buildings/${buildingId}/units`;
  try {
    const unitsQuery = query(collection(db, unitsPath), where('ownerId', '==', ownerId));
    let snapshot;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      snapshot = await getDocsFromCache(unitsQuery);
    } else {
      snapshot = await Promise.race([
        getDocs(unitsQuery),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('network_timeout')), 1500)
        ),
      ]).catch(() => getDocsFromCache(unitsQuery));
    }
    const docs = snapshot.docs;

    for (let i = 0; i < docs.length; i += 400) {
      const batch = writeBatch(db);
      const chunk = docs.slice(i, i + 400);
      for (const unitDoc of chunk) {
        batch.delete(unitDoc.ref);
      }
      await commitOfflineSafe(batch.commit(), unitsPath, OperationType.DELETE);
    }

    await commitOfflineSafe(
      deleteDoc(doc(db, 'buildings', buildingId)),
      `buildings/${buildingId}`,
      OperationType.DELETE
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `buildings/${buildingId}`);
  }
}

export async function createUnit(
  buildingId: string,
  ownerId: string,
  input: UnitFormInput
): Promise<string> {
  const unitId = generateSafeId('unit');
  const path = `buildings/${buildingId}/units/${unitId}`;
  const clean = sanitizeUnitPayload(input);

  await commitOfflineSafe(
    setDoc(doc(db, 'buildings', buildingId, 'units', unitId), {
      id: unitId,
      buildingId,
      ownerId,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
    path,
    OperationType.CREATE
  );
  return unitId;
}

export async function updateUnit(
  buildingId: string,
  unitId: string,
  input: UnitFormInput
): Promise<void> {
  const path = `buildings/${buildingId}/units/${unitId}`;
  const clean = sanitizeUnitPayload(input);
  await commitOfflineSafe(
    updateDoc(doc(db, 'buildings', buildingId, 'units', unitId), {
      ...clean,
      updatedAt: serverTimestamp(),
    }),
    path,
    OperationType.UPDATE
  );
}

export async function toggleUnitPaymentStatus(
  buildingId: string,
  unitId: string,
  nextStatus: 'paid' | 'unpaid'
): Promise<void> {
  const path = `buildings/${buildingId}/units/${unitId}`;
  await commitOfflineSafe(
    updateDoc(doc(db, 'buildings', buildingId, 'units', unitId), {
      paymentStatus: nextStatus,
      updatedAt: serverTimestamp(),
    }),
    path,
    OperationType.UPDATE
  );
}

export async function deleteUnit(buildingId: string, unitId: string): Promise<void> {
  const path = `buildings/${buildingId}/units/${unitId}`;
  await commitOfflineSafe(
    deleteDoc(doc(db, 'buildings', buildingId, 'units', unitId)),
    path,
    OperationType.DELETE
  );
}

export async function seedSamplePortfolio(ownerId: string): Promise<string> {
  const today = getTodayISO();
  const soonDate = addMonthsISO(today, 1);
  const b1Id = generateSafeId('bld');
  const b2Id = generateSafeId('bld');

  try {
    await commitOfflineSafe(
      setDoc(doc(db, 'buildings', b1Id), {
        id: b1Id,
        ownerId,
        name: '성수 아틀리에 타워',
        address: '서울시 성동구 연무장길 45',
        totalFloors: 4,
        basementFloors: 1,
        memo: '1층 리테일 전면 유리 상권 · 매월 25일 관리비 정산',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      `buildings/${b1Id}`,
      OperationType.WRITE
    );

    await commitOfflineSafe(
      setDoc(doc(db, 'buildings', b2Id), {
        id: b2Id,
        ownerId,
        name: '테헤란 스퀘어 프라자',
        address: '서울시 강남구 테헤란로 218',
        totalFloors: 3,
        basementFloors: 0,
        memo: '역세권 오피스 상권 · 주차 12대 가능',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
      `buildings/${b2Id}`,
      OperationType.WRITE
    );

    const b1Units: Array<Omit<Unit, 'id' | 'buildingId' | 'ownerId' | 'createdAt' | 'updatedAt'>> = [
      {
        unitNumber: 'B101호',
        floor: -1,
        areaPyeong: 34,
        status: 'occupied',
        businessName: '스튜디오 노아',
        businessType: '사진·콘텐츠 스튜디오',
        tenantName: '김서준',
        tenantPhone: '010-4821-3390',
        deposit: 40000000,
        monthlyRent: 2400000,
        maintenanceFee: 250000,
        paymentStatus: 'paid',
        paymentDay: 1,
        leaseStart: '2025-03-01',
        leaseEnd: '2027-02-28',
        notes: '방음 설비 완료',
      },
      {
        unitNumber: '101호',
        floor: 1,
        areaPyeong: 26,
        status: 'occupied',
        businessName: '로우커피 성수점',
        businessType: '카페·디저트',
        tenantName: '이민지',
        tenantPhone: '010-9134-5520',
        deposit: 120000000,
        monthlyRent: 5800000,
        maintenanceFee: 380000,
        paymentStatus: 'paid',
        paymentDay: 5,
        leaseStart: '2024-06-01',
        leaseEnd: '2027-05-31',
        notes: '테라스 전용 사용',
      },
      {
        unitNumber: '102호',
        floor: 1,
        areaPyeong: 19,
        status: 'occupied',
        businessName: '오브젝트 랩',
        businessType: '라이프스타일 편집샵',
        tenantName: '박지훈',
        tenantPhone: '010-3320-1184',
        deposit: 80000000,
        monthlyRent: 4200000,
        maintenanceFee: 300000,
        paymentStatus: 'unpaid',
        paymentDay: 1,
        leaseStart: '2025-01-15',
        leaseEnd: soonDate,
        notes: '재계약 조건 협의 예정',
      },
      {
        unitNumber: '201호',
        floor: 2,
        areaPyeong: 28,
        status: 'occupied',
        businessName: '모먼트 헤어살롱',
        businessType: '미용·뷰티',
        tenantName: '최유리',
        tenantPhone: '010-6509-8821',
        deposit: 50000000,
        monthlyRent: 3100000,
        maintenanceFee: 280000,
        paymentStatus: 'paid',
        paymentDay: 10,
        leaseStart: '2025-05-01',
        leaseEnd: '2027-04-30',
        notes: '',
      },
      {
        unitNumber: '202호',
        floor: 2,
        areaPyeong: 21,
        status: 'vacant',
        businessName: '',
        businessType: '',
        tenantName: '',
        tenantPhone: '',
        deposit: 45000000,
        monthlyRent: 2700000,
        maintenanceFee: 220000,
        paymentStatus: 'na',
        paymentDay: 1,
        leaseStart: '',
        leaseEnd: '',
        notes: '원상복구 및 도배 완료, 즉시 입주 가능',
      },
      {
        unitNumber: '301호',
        floor: 3,
        areaPyeong: 45,
        status: 'occupied',
        businessName: '브릭스 건축사사무소',
        businessType: '설계·사무실',
        tenantName: '정도현',
        tenantPhone: '010-7741-2903',
        deposit: 60000000,
        monthlyRent: 3600000,
        maintenanceFee: 400000,
        paymentStatus: 'paid',
        paymentDay: 25,
        leaseStart: '2024-09-01',
        leaseEnd: '2027-08-31',
        notes: '지정 주차 2대',
      },
      {
        unitNumber: '401호',
        floor: 4,
        spaceType: 'unit',
        areaPyeong: 45,
        status: 'occupied',
        businessName: '루프탑 요가 필라테스',
        businessType: '운동·피트니스',
        tenantName: '한소희',
        tenantPhone: '010-5582-4019',
        deposit: 55000000,
        monthlyRent: 3400000,
        maintenanceFee: 350000,
        paymentStatus: 'paid',
        paymentDay: 15,
        leaseStart: '2025-02-01',
        leaseEnd: soonDate,
        notes: '계약 만기 전 연장 안내 필요',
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
        maintenanceFee: 120000,
        paymentStatus: 'paid',
        paymentDay: 5,
        leaseStart: '2025-01-01',
        leaseEnd: '2027-12-31',
        notes: '도로변 2~3층 외벽 대형 LED 전광판',
      },
    ];

    const b2Units: Array<Omit<Unit, 'id' | 'buildingId' | 'ownerId' | 'createdAt' | 'updatedAt'>> = [
      {
        unitNumber: '101호',
        floor: 1,
        areaPyeong: 24,
        status: 'occupied',
        businessName: '온누리 메디컬 약국',
        businessType: '약국·의료',
        tenantName: '오세진',
        tenantPhone: '010-2219-9043',
        deposit: 150000000,
        monthlyRent: 6500000,
        maintenanceFee: 450000,
        paymentStatus: 'paid',
        paymentDay: 1,
        leaseStart: '2024-01-01',
        leaseEnd: '2028-12-31',
        notes: '장기 우량 임차인',
      },
      {
        unitNumber: '102호',
        floor: 1,
        areaPyeong: 18,
        status: 'vacant',
        businessName: '',
        businessType: '',
        tenantName: '',
        tenantPhone: '',
        deposit: 90000000,
        monthlyRent: 4500000,
        maintenanceFee: 320000,
        paymentStatus: 'na',
        paymentDay: 1,
        leaseStart: '',
        leaseEnd: '',
        notes: '테이크아웃 전문점 추천',
      },
      {
        unitNumber: '201호',
        floor: 2,
        areaPyeong: 42,
        status: 'occupied',
        businessName: '강남 연세치과의원',
        businessType: '병원·의원',
        tenantName: '윤태영',
        tenantPhone: '010-8402-7195',
        deposit: 100000000,
        monthlyRent: 5200000,
        maintenanceFee: 500000,
        paymentStatus: 'paid',
        paymentDay: 5,
        leaseStart: '2024-04-01',
        leaseEnd: '2029-03-31',
        notes: '',
      },
      {
        unitNumber: '301호',
        floor: 3,
        areaPyeong: 42,
        status: 'occupied',
        businessName: '세무법인 한결',
        businessType: '세무·회계',
        tenantName: '강현우',
        tenantPhone: '010-3910-6281',
        deposit: 70000000,
        monthlyRent: 3900000,
        maintenanceFee: 420000,
        paymentStatus: 'unpaid',
        paymentDay: 10,
        leaseStart: '2025-06-01',
        leaseEnd: '2027-05-31',
        notes: '담당자 회신 대기중',
      },
    ];

    const batch = writeBatch(db);
    for (const u of b1Units) {
      const unitId = generateSafeId('unit');
      batch.set(doc(db, 'buildings', b1Id, 'units', unitId), {
        id: unitId,
        buildingId: b1Id,
        ownerId,
        ...u,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const u of b2Units) {
      const unitId = generateSafeId('unit');
      batch.set(doc(db, 'buildings', b2Id, 'units', unitId), {
        id: unitId,
        buildingId: b2Id,
        ownerId,
        ...u,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await commitOfflineSafe(batch.commit(), 'buildings', OperationType.WRITE);
    return b1Id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'buildings');
  }
}

export function buildPortfolioBackup(
  buildings: Building[],
  unitsByBuilding: Record<string, Unit[]>
): PortfolioBackupPayload {
  const exportedBuildings: BackupBuildingRecord[] = buildings.map((b) => {
    const sortedUnits = sortUnitsNatural(unitsByBuilding[b.id] || []);
    const units: BackupUnitRecord[] = sortedUnits.map((u) => ({
      unitNumber: u.unitNumber,
      floor: u.floor,
      spaceType: resolveUnitSpaceType(u),
      areaPyeong: u.areaPyeong,
      status: u.status,
      tenantName: u.tenantName,
      businessName: u.businessName,
      businessType: u.businessType,
      tenantPhone: u.tenantPhone,
      deposit: u.deposit,
      monthlyRent: u.monthlyRent,
      rentCycle: resolveRentCycle(u),
      maintenanceFee: u.maintenanceFee,
      paymentStatus: u.paymentStatus,
      paymentMonth: clampInt(u.paymentMonth ?? 1, 1, 12),
      paymentDay: u.paymentDay,
      leaseStart: u.leaseStart,
      leaseEnd: u.leaseEnd,
      notes: u.notes,
    }));

    return {
      name: b.name,
      address: b.address,
      totalFloors: b.totalFloors,
      basementFloors: b.basementFloors,
      memo: b.memo,
      units,
    };
  });

  return {
    app: 'building-note',
    version: 1,
    exportedAt: new Date().toISOString(),
    buildings: exportedBuildings,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildPortfolioCsv(
  buildings: Building[],
  unitsByBuilding: Record<string, Unit[]>
): string {
  const headers = [
    '건물명',
    '건물 주소',
    '공간 구분',
    '위치 · 층',
    '호실 · 공간명',
    '전용면적(평)',
    '임대상태',
    '상호 · 업체명',
    '업종',
    '임차인 · 담당자',
    '연락처',
    '보증금(원)',
    '납부 주기',
    '임대료(원)',
    '관리비(원)',
    '월세+관리비(원)',
    '수납 상태',
    '약정 납부일',
    '계약 시작일',
    '계약 종료일',
    '비고',
  ];

  const rows: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const b of buildings) {
    const units = sortUnitsNatural(unitsByBuilding[b.id] || []);
    if (units.length === 0) {
      rows.push(
        [
          b.name,
          b.address,
          '',
          '',
          '(임대 공간 없음)',
          '',
          '',
          '',
          '',
          '',
          '',
          0,
          '',
          0,
          0,
          0,
          '',
          '',
          '',
          '',
          b.memo,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
      continue;
    }

    for (const u of units) {
      const spaceType = resolveUnitSpaceType(u);
      const rentCycle = resolveRentCycle(u);
      const statusLabel = u.status === 'vacant' ? '공실' : '임대중';
      const cycleLabel = rentCycle === 'yearly' ? '연세(연 1회)' : '월세(매월)';
      const paymentLabel =
        u.status === 'vacant'
          ? '해당없음'
          : u.paymentStatus === 'paid'
            ? '완납'
            : '미납';
      const rentPlusMaint = getMonthlyRentOnly(u) + (u.maintenanceFee || 0);

      rows.push(
        [
          b.name,
          b.address,
          getSpaceTypeLabel(spaceType),
          formatFloorLabel(u.floor, spaceType),
          u.unitNumber,
          u.areaPyeong,
          statusLabel,
          u.businessName,
          u.businessType,
          u.tenantName,
          u.tenantPhone,
          u.deposit,
          cycleLabel,
          u.monthlyRent,
          u.maintenanceFee,
          rentPlusMaint,
          paymentLabel,
          u.status === 'occupied' ? formatPaymentSchedule(u) : '',
          u.leaseStart,
          u.leaseEnd,
          u.notes,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }

  return `\uFEFF${rows.join('\r\n')}`;
}

export function parseAndValidateBackupJson(jsonText: string): {
  payload: PortfolioBackupPayload;
  buildingCount: number;
  unitCount: number;
} {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new Error('JSON 파일 형식이 올바르지 않습니다.');
  }

  if (!raw || typeof raw !== 'object') {
    throw new Error('올바른 빌딩노트 백업 파일이 아닙니다.');
  }

  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'building-note' || !Array.isArray(obj.buildings)) {
    throw new Error('빌딩노트에서 생성된 백업 파일(.json)이 아닙니다.');
  }

  if (obj.buildings.length === 0) {
    throw new Error('백업 파일에 복원할 건물 데이터가 없습니다.');
  }

  const sanitizedBuildings: BackupBuildingRecord[] = [];
  let totalUnits = 0;

  for (const item of obj.buildings) {
    if (!item || typeof item !== 'object') {
      throw new Error('백업 파일 내 건물 데이터 구조가 손상되었습니다.');
    }
    const b = item as Record<string, unknown>;
    const cleanBuilding = sanitizeBuildingPayload({
      name: typeof b.name === 'string' ? b.name : '',
      address: typeof b.address === 'string' ? b.address : '',
      totalFloors: typeof b.totalFloors === 'number' ? b.totalFloors : 1,
      basementFloors: typeof b.basementFloors === 'number' ? b.basementFloors : 0,
      memo: typeof b.memo === 'string' ? b.memo : '',
    });

    const rawUnits = Array.isArray(b.units) ? b.units : [];
    const cleanUnits: BackupUnitRecord[] = [];

    for (const rawUnit of rawUnits) {
      if (!rawUnit || typeof rawUnit !== 'object') continue;
      const u = rawUnit as Record<string, unknown>;
      const unitNumber = typeof u.unitNumber === 'string' ? u.unitNumber.trim() : '';
      if (!unitNumber) continue;

      const floorNum = typeof u.floor === 'number' ? u.floor : 1;
      const sanitizedUnit = sanitizeUnitPayload({
        unitNumber,
        floor: floorNum,
        spaceType: sanitizeSpaceType(u.spaceType, floorNum),
        areaPyeong: typeof u.areaPyeong === 'number' ? u.areaPyeong : 0,
        status: u.status === 'vacant' ? 'vacant' : 'occupied',
        tenantName: typeof u.tenantName === 'string' ? u.tenantName : '',
        businessName: typeof u.businessName === 'string' ? u.businessName : '',
        businessType: typeof u.businessType === 'string' ? u.businessType : '',
        tenantPhone: typeof u.tenantPhone === 'string' ? u.tenantPhone : '',
        deposit: typeof u.deposit === 'number' ? u.deposit : 0,
        monthlyRent: typeof u.monthlyRent === 'number' ? u.monthlyRent : 0,
        rentCycle: sanitizeRentCycle(u.rentCycle),
        maintenanceFee: typeof u.maintenanceFee === 'number' ? u.maintenanceFee : 0,
        paymentStatus:
          u.paymentStatus === 'unpaid'
            ? 'unpaid'
            : u.paymentStatus === 'na'
              ? 'na'
              : 'paid',
        paymentMonth: typeof u.paymentMonth === 'number' ? u.paymentMonth : 1,
        paymentDay: typeof u.paymentDay === 'number' ? u.paymentDay : 1,
        leaseStart: typeof u.leaseStart === 'string' ? u.leaseStart : '',
        leaseEnd: typeof u.leaseEnd === 'string' ? u.leaseEnd : '',
        notes: typeof u.notes === 'string' ? u.notes : '',
      });

      cleanUnits.push(sanitizedUnit);
      totalUnits += 1;
    }

    sanitizedBuildings.push({
      ...cleanBuilding,
      units: cleanUnits,
    });
  }

  return {
    payload: {
      app: 'building-note',
      version: 1,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      buildings: sanitizedBuildings,
    },
    buildingCount: sanitizedBuildings.length,
    unitCount: totalUnits,
  };
}

export async function restorePortfolioBackup(
  ownerId: string,
  payload: PortfolioBackupPayload,
  mode: 'append' | 'replace',
  existingBuildingIds: string[]
): Promise<{ restoredBuildings: number; restoredUnits: number; firstBuildingId: string | null }> {
  try {
    if (mode === 'replace') {
      for (const existingId of existingBuildingIds) {
        await deleteBuildingWithUnits(existingId, ownerId);
      }
    }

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

      // Commit building document first so Master Gate isBuildingOwner() passes for units
      await commitOfflineSafe(
        setDoc(doc(db, 'buildings', buildingId), {
          id: buildingId,
          ownerId,
          ...cleanBuilding,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        `buildings/${buildingId}`,
        OperationType.WRITE
      );

      for (let i = 0; i < b.units.length; i += 400) {
        const batch = writeBatch(db);
        const chunk = b.units.slice(i, i + 400);
        for (const u of chunk) {
          const unitId = generateSafeId('unit');
          const cleanUnit = sanitizeUnitPayload(u);
          batch.set(doc(db, 'buildings', buildingId, 'units', unitId), {
            id: unitId,
            buildingId,
            ownerId,
            ...cleanUnit,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          restoredUnits += 1;
        }
        await commitOfflineSafe(
          batch.commit(),
          `buildings/${buildingId}/units`,
          OperationType.WRITE
        );
      }
    }

    return {
      restoredBuildings: payload.buildings.length,
      restoredUnits,
      firstBuildingId,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'buildings');
  }
}
