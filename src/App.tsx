import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { Menu, Plus, WifiOff } from 'lucide-react';
import { auth, ensureRealtimeSync } from './firebase';
import { AuthGate } from './components/AuthGate';
import { BackupModal } from './components/BackupModal';
import { BuildingDashboard } from './components/BuildingDashboard';
import { BuildingModal } from './components/BuildingModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MobileSyncModal } from './components/MobileSyncModal';
import { PortfolioOverview } from './components/PortfolioOverview';
import { PWAInstallButton } from './components/PWAInstallButton';
import { Sidebar } from './components/Sidebar';
import { UnitDrawer } from './components/UnitDrawer';
import { useTheme } from './hooks/useTheme';
import {
  createBuilding,
  createUnit,
  deleteBuildingWithUnits,
  deleteUnit,
  restorePortfolioBackup,
  seedSamplePortfolio,
  subscribeBuildings,
  subscribeUnitsForBuilding,
  toggleUnitPaymentStatus,
  updateBuilding,
  updateUnit,
} from './services/rentalService';
import type {
  Building,
  BuildingFormInput,
  BuildingStats,
  PortfolioBackupPayload,
  Unit,
  UnitFormInput,
} from './types/rental';
import { computeBuildingStats } from './utils/format';

function WorkspaceApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [buildings, setBuildings] = useState<Building[]>([]);
  const [buildingsLoading, setBuildingsLoading] = useState(true);
  const [unitsByBuilding, setUnitsByBuilding] = useState<Record<string, Unit[]>>({});

  const [selectedView, setSelectedView] = useState<'overview' | string>(() => {
    try {
      return localStorage.getItem('buildingnote_selected_view') || 'overview';
    } catch {
      return 'overview';
    }
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Building modal state
  const [buildingModalOpen, setBuildingModalOpen] = useState(false);
  const [editingBuilding, setEditingBuilding] = useState<Building | null>(null);

  // Unit drawer state
  const [unitDrawerOpen, setUnitDrawerOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [copySourceUnit, setCopySourceUnit] = useState<Unit | null>(null);
  const [unitDefaultFloor, setUnitDefaultFloor] = useState(1);

  const [seeding, setSeeding] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [mobileSyncModalOpen, setMobileSyncModalOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [buildingsPending, setBuildingsPending] = useState(false);
  const [unitsPendingByBuilding, setUnitsPendingByBuilding] = useState<Record<string, boolean>>({});
  const { theme, toggleTheme } = useTheme();
  const unitUnsubsRef = useRef<Map<string, () => void>>(new Map());

  useEffect(() => {
    try {
      localStorage.setItem('buildingnote_selected_view', selectedView);
    } catch {
      // Ignore storage quota errors
    }
  }, [selectedView]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void ensureRealtimeSync();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        setIsOnline(true);
        void ensureRealtimeSync();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        for (const fn of unitUnsubsRef.current.values()) fn();
        unitUnsubsRef.current.clear();
        setBuildings([]);
        setUnitsByBuilding({});
        setBuildingsPending(false);
        setUnitsPendingByBuilding({});
        setBuildingsLoading(false);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    setBuildingsLoading(true);
    const unsub = subscribeBuildings(user.uid, (list, meta) => {
      setBuildings(list);
      setBuildingsPending(meta.hasPendingWrites);
      setBuildingsLoading(false);
      setSelectedView((prev) => {
        if (prev === 'overview') return 'overview';
        return list.some((b) => b.id === prev) ? prev : 'overview';
      });
    });
    return unsub;
  }, [authReady, user]);

  // Incrementally manage real-time unit listeners per building without tearing down existing ones
  useEffect(() => {
    const activeMap = unitUnsubsRef.current;

    if (!authReady || !user) {
      for (const fn of activeMap.values()) fn();
      activeMap.clear();
      setUnitsByBuilding({});
      setUnitsPendingByBuilding({});
      return;
    }

    const currentIds = new Set(buildings.map((b) => b.id));
    let removedAny = false;

    for (const [bId, unsub] of activeMap.entries()) {
      if (!currentIds.has(bId)) {
        unsub();
        activeMap.delete(bId);
        removedAny = true;
      }
    }

    if (removedAny) {
      setUnitsByBuilding((prev) => {
        const next: Record<string, Unit[]> = {};
        for (const id of currentIds) {
          if (prev[id]) next[id] = prev[id];
        }
        return next;
      });
      setUnitsPendingByBuilding((prev) => {
        const next: Record<string, boolean> = {};
        for (const id of currentIds) {
          if (prev[id]) next[id] = prev[id];
        }
        return next;
      });
    }

    for (const b of buildings) {
      if (!activeMap.has(b.id)) {
        const unsub = subscribeUnitsForBuilding(b.id, user.uid, (units, meta) => {
          setUnitsByBuilding((prev) => ({
            ...prev,
            [b.id]: units,
          }));
          setUnitsPendingByBuilding((prev) => ({
            ...prev,
            [b.id]: meta.hasPendingWrites,
          }));
        });
        activeMap.set(b.id, unsub);
      }
    }
  }, [authReady, user, buildings]);

  useEffect(() => {
    const activeMap = unitUnsubsRef.current;
    return () => {
      for (const fn of activeMap.values()) fn();
      activeMap.clear();
    };
  }, [user?.uid]);

  const hasPendingOfflineWrites = useMemo(
    () => buildingsPending || Object.values(unitsPendingByBuilding).some(Boolean),
    [buildingsPending, unitsPendingByBuilding]
  );

  const statsByBuilding = useMemo(() => {
    const map: Record<string, BuildingStats> = {};
    for (const b of buildings) {
      map[b.id] = computeBuildingStats(unitsByBuilding[b.id] || []);
    }
    return map;
  }, [buildings, unitsByBuilding]);

  const activeBuilding = useMemo(
    () => (selectedView === 'overview' ? null : buildings.find((b) => b.id === selectedView) ?? null),
    [buildings, selectedView]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <p className="text-sm text-slate-500 dark:text-slate-400">작업 공간을 불러오는 중입니다...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate theme={theme} onToggleTheme={toggleTheme} isOnline={isOnline} />;
  }

  const handleOpenAddBuilding = () => {
    setEditingBuilding(null);
    setBuildingModalOpen(true);
  };

  const handleOpenEditBuilding = (building: Building) => {
    setEditingBuilding(building);
    setBuildingModalOpen(true);
  };

  const handleSaveBuilding = async (input: BuildingFormInput, existingId?: string) => {
    if (existingId) {
      await updateBuilding(existingId, input);
    } else {
      const newId = await createBuilding(user.uid, input);
      setSelectedView(newId);
    }
  };

  const handleDeleteBuilding = async (buildingId: string) => {
    await deleteBuildingWithUnits(buildingId, user.uid);
    if (selectedView === buildingId) {
      setSelectedView('overview');
    }
  };

  const handleOpenAddUnit = (defaultFloor = 1) => {
    setEditingUnit(null);
    setCopySourceUnit(null);
    setUnitDefaultFloor(defaultFloor);
    setUnitDrawerOpen(true);
  };

  const handleOpenEditUnit = (unit: Unit) => {
    setEditingUnit(unit);
    setCopySourceUnit(null);
    setUnitDefaultFloor(unit.floor);
    setUnitDrawerOpen(true);
  };

  const handleOpenCopyUnit = (unit: Unit) => {
    setEditingUnit(null);
    setCopySourceUnit(unit);
    setUnitDefaultFloor(unit.floor);
    setUnitDrawerOpen(true);
  };

  const handleSaveUnit = async (input: UnitFormInput, existingUnitId?: string) => {
    if (!activeBuilding) return;
    if (existingUnitId) {
      await updateUnit(activeBuilding.id, existingUnitId, input);
    } else {
      await createUnit(activeBuilding.id, user.uid, input);
    }
  };

  const handleDeleteUnit = async (unitId: string) => {
    if (!activeBuilding) return;
    await deleteUnit(activeBuilding.id, unitId);
  };

  const handleSeedSample = async () => {
    setSeeding(true);
    try {
      const firstId = await seedSamplePortfolio(user.uid);
      setSelectedView(firstId);
    } finally {
      setSeeding(false);
    }
  };

  const handleRestoreBackup = async (
    payload: PortfolioBackupPayload,
    mode: 'append' | 'replace'
  ) => {
    const existingIds = buildings.map((b) => b.id);
    const result = await restorePortfolioBackup(user.uid, payload, mode, existingIds);
    if (result.firstBuildingId) {
      setSelectedView(result.firstBuildingId);
    }
    return {
      restoredBuildings: result.restoredBuildings,
      restoredUnits: result.restoredUnits,
    };
  };

  return (
    <div className="min-h-screen min-h-dvh bg-slate-50 dark:bg-slate-950 flex">
      <Sidebar
        buildings={buildings}
        statsByBuilding={statsByBuilding}
        selectedView={selectedView}
        onSelectView={setSelectedView}
        onOpenAddBuilding={handleOpenAddBuilding}
        onOpenEditBuilding={handleOpenEditBuilding}
        onOpenMobileSync={() => setMobileSyncModalOpen(true)}
        onOpenBackup={() => setBackupModalOpen(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
        userEmail={user.email || ''}
        userName={user.displayName || ''}
        onSignOut={() => void signOut(auth)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Top Bar */}
        <header className="min-h-14 pt-[env(safe-area-inset-top)] bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="건물 메뉴 열기"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-1.5 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="현재 위치" className="flex items-center gap-1.5 sm:gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => setSelectedView('overview')}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 py-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                포트폴리오
              </button>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeBuilding ? activeBuilding.name : '전체 현황'}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="topbar" />
            {activeBuilding ? (
              <button
                type="button"
                onClick={() => handleOpenAddUnit(1)}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 min-h-[38px] sm:min-h-[34px] text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="sm:hidden">공간 추가</span>
                <span className="hidden sm:inline">공간 · 호실 추가</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpenAddBuilding}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 min-h-[38px] sm:min-h-[34px] text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>건물 추가</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-3.5 sm:p-5 lg:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-w-[1440px] w-full mx-auto">
          {!isOnline && (
            <div
              role="status"
              className="mb-4 px-4 py-2.5 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2"
            >
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>
                {hasPendingOfflineWrites
                  ? '오프라인 모드 — 로컬 데이터로 작업 중이며, 대기 중인 변경 사항이 연결 복구 시 자동 동기화됩니다.'
                  : '오프라인 모드 — 기기에 저장된 데이터를 보고 수정할 수 있으며, 연결 복구 시 자동 동기화됩니다.'}
              </span>
            </div>
          )}
          {activeBuilding ? (
            <BuildingDashboard
              building={activeBuilding}
              units={unitsByBuilding[activeBuilding.id] || []}
              stats={
                statsByBuilding[activeBuilding.id] || {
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
                }
              }
              onEditBuilding={() => handleOpenEditBuilding(activeBuilding)}
              onAddUnit={handleOpenAddUnit}
              onSelectUnit={handleOpenEditUnit}
              onCopyUnit={handleOpenCopyUnit}
              onTogglePayment={(unitId, nextStatus) =>
                toggleUnitPaymentStatus(activeBuilding.id, unitId, nextStatus)
              }
            />
          ) : (
            <PortfolioOverview
              buildings={buildings}
              unitsByBuilding={unitsByBuilding}
              statsByBuilding={statsByBuilding}
              loading={buildingsLoading}
              seeding={seeding}
              onSelectBuilding={(id) => setSelectedView(id)}
              onOpenAddBuilding={handleOpenAddBuilding}
              onSeedSample={handleSeedSample}
              onTogglePayment={(buildingId, unitId, nextStatus) =>
                toggleUnitPaymentStatus(buildingId, unitId, nextStatus)
              }
            />
          )}
        </main>
      </div>

      <BuildingModal
        open={buildingModalOpen}
        editingBuilding={editingBuilding}
        onClose={() => setBuildingModalOpen(false)}
        onSave={handleSaveBuilding}
        onDelete={handleDeleteBuilding}
      />

      <UnitDrawer
        open={unitDrawerOpen}
        editingUnit={editingUnit}
        copySourceUnit={copySourceUnit}
        existingUnits={activeBuilding ? unitsByBuilding[activeBuilding.id] || [] : []}
        defaultFloor={unitDefaultFloor}
        onClose={() => {
          setUnitDrawerOpen(false);
          setCopySourceUnit(null);
        }}
        onSave={handleSaveUnit}
        onDelete={handleDeleteUnit}
        onCopyUnit={handleOpenCopyUnit}
      />

      <BackupModal
        open={backupModalOpen}
        buildings={buildings}
        unitsByBuilding={unitsByBuilding}
        isOnline={isOnline}
        onClose={() => setBackupModalOpen(false)}
        onRestore={handleRestoreBackup}
      />

      <MobileSyncModal
        open={mobileSyncModalOpen}
        userEmail={user.email || ''}
        onClose={() => setMobileSyncModalOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
