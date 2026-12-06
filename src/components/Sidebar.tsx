import {
  Building2,
  HardDriveDownload,
  LayoutGrid,
  LogOut,
  Moon,
  Plus,
  Settings2,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import type { Building, BuildingStats } from '../types/rental';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  buildings: Building[];
  statsByBuilding: Record<string, BuildingStats>;
  selectedView: 'overview' | string;
  onSelectView: (view: 'overview' | string) => void;
  onOpenAddBuilding: () => void;
  onOpenEditBuilding: (building: Building) => void;
  onOpenMobileSync: () => void;
  onOpenBackup: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  userEmail: string;
  userName: string;
  isLocalMode?: boolean;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  buildings,
  statsByBuilding,
  selectedView,
  onSelectView,
  onOpenAddBuilding,
  onOpenEditBuilding,
  onOpenMobileSync,
  onOpenBackup,
  theme,
  onToggleTheme,
  userEmail,
  userName,
  isLocalMode = false,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (view: 'overview' | string) => {
    onSelectView(view);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 w-[280px] lg:w-[244px] xl:w-[268px] shrink-0">
      {/* Brand Header */}
      <div className="h-14 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="flex items-center gap-2.5 text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <img src={`${import.meta.env.BASE_URL}pwa-192x192.png`} alt="" className="w-7 h-7 shrink-0" />
          <span>빌딩노트</span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="메뉴 닫기"
          className="lg:hidden min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Body */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Portfolio Overview Link */}
        <div>
          <button
            type="button"
            onClick={() => handleSelect('overview')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
              selectedView === 'overview'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <LayoutGrid className="w-4 h-4 shrink-0" />
            <span className="truncate">전체 포트폴리오 현황</span>
          </button>
        </div>

        {/* Building-by-Building Management Menu */}
        <div className="space-y-2">
          <div className="px-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              건물별 관리 ({buildings.length})
            </span>
            <button
              type="button"
              onClick={onOpenAddBuilding}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>건물 추가</span>
            </button>
          </div>

          {buildings.length === 0 ? (
            <div className="px-3 py-4 border border-dashed border-slate-200 dark:border-slate-700 rounded-md text-center space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">등록된 건물이 없습니다.</p>
              <button
                type="button"
                onClick={onOpenAddBuilding}
                className="w-full py-1.5 px-3 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
              >
                첫 건물 등록하기
              </button>
            </div>
          ) : (
            <nav aria-label="건물별 관리 메뉴" className="space-y-1">
              {buildings.map((building) => {
                const isActive = selectedView === building.id;
                const stats = statsByBuilding[building.id];
                const totalUnits = stats?.totalUnits ?? 0;
                const occupiedUnits = stats?.occupiedUnits ?? 0;
                const unpaidCount = stats?.unpaidCount ?? 0;
                const occupancyLabel =
                  totalUnits > 0 ? `${occupiedUnits}/${totalUnits}호` : '호실 없음';

                return (
                  <div
                    key={building.id}
                    className={`group flex items-center rounded-md transition-colors ${
                      isActive
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelect(building.id)}
                      className="flex-1 min-w-0 flex items-start gap-2.5 px-3 py-2 text-left cursor-pointer"
                    >
                      <Building2
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isActive ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-sm truncate ${
                              isActive ? 'font-semibold text-slate-900 dark:text-slate-100' : 'font-medium'
                            }`}
                          >
                            {building.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                          <span>{occupancyLabel}</span>
                          {unpaidCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-red-600 dark:text-red-400 font-medium">미납 {unpaidCount}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEditBuilding(building);
                        onCloseMobile();
                      }}
                      aria-label={`${building.name} 정보 수정`}
                      title="건물 정보 수정"
                      className="opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 p-1.5 mr-1 text-slate-400 dark:text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded transition-opacity cursor-pointer"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </nav>
          )}
        </div>
      </div>

      {/* Utilities: Mobile Sync, PWA Install, Theme Toggle & Backup */}
      <div className="px-3 py-2.5 border-t border-slate-200 dark:border-slate-800 space-y-1">
        <PWAInstallButton variant="sidebar" onActionComplete={onCloseMobile} />

        <button
          type="button"
          onClick={() => {
            onOpenMobileSync();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
        >
          <Smartphone className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          <span>핸드폰 연결 · 동기화</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2.5">
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <Moon className="w-4 h-4 text-slate-500 shrink-0" />
            )}
            <span>화면 테마</span>
          </span>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {theme === 'dark' ? '다크 모드' : '라이트 모드'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenBackup();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
        >
          <HardDriveDownload className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          <span>데이터 백업 · 복원</span>
        </button>
      </div>

      {/* User Account Footer */}
      <div className="border-t border-slate-200 dark:border-slate-800 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1 px-1">
          <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
            {isLocalMode ? '로컬 오프라인 모드' : userName || '임대인 계정'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {isLocalMode ? '이 기기에 저장됨 · 로그인하여 동기화' : userEmail}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          title={isLocalMode ? 'Google 로그인 화면으로' : '로그아웃'}
          aria-label={isLocalMode ? 'Google 로그인 화면으로' : '로그아웃'}
          className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop & iPad Landscape Fixed Sidebar */}
      <aside className="hidden lg:block h-screen h-dvh sticky top-0 shrink-0">
        {sidebarContent}
      </aside>

      {/* Phone & iPad Portrait Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
