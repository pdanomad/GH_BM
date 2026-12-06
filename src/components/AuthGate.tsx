import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Building2, Layers, CheckCircle2, ArrowRight, Moon, Sun } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import type { ThemeMode } from '../hooks/useTheme';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  isOnline?: boolean;
  onEnterLocalMode: () => void;
}

export function AuthGate({ theme, onToggleTheme, isOnline = true, onEnterLocalMode }: AuthGateProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    if (!isOnline) {
      setErrorMsg('현재 오프라인 상태입니다. 최초 로그인 시 인터넷 연결이 필요하며, 한 번 로그인한 뒤에는 오프라인에서도 바로 사용할 수 있습니다.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '로그인 중 오류가 발생했습니다.';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg('로그인 창이 닫혔습니다. 다시 시도해 주세요.');
      } else if (msg.includes('popup-blocked')) {
        setErrorMsg('브라우저에서 팝업이 차단되었습니다. 팝업 허용 후 다시 시도하거나 Chrome/Safari로 열어 주세요.');
      } else if (msg.includes('operation-not-supported') || msg.includes('web-storage')) {
        setErrorMsg('현재 인앱 브라우저에서는 로그인이 제한됩니다. Safari 또는 Chrome 브라우저로 열어 주세요.');
      } else {
        setErrorMsg('Google 로그인에 실패했습니다. Safari/Chrome 브라우저 및 팝업 허용 여부를 확인한 뒤 다시 시도해 주세요.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen min-h-dvh bg-slate-50 dark:bg-slate-950 flex flex-col justify-between">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pt-[env(safe-area-inset-top)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <img src={`${import.meta.env.BASE_URL}pwa-192x192.png`} alt="" className="w-7 h-7 shrink-0" />
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              빌딩노트
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <PWAInstallButton variant="topbar" />
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="px-3 sm:px-4 min-h-[40px] text-xs sm:text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? '로그인 중...' : 'Google 로그인'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-8 sm:py-16">
        <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5 sm:space-y-6">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 tracking-wide">
              상가 건물 임대 자산 관리 워크스페이스
            </p>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight text-balance">
              여러 상가 건물의 임대 현황을 건물별로 한눈에 관리하세요
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
              보유 건물을 등록하고 층별·호실별 입점 현황, 보증금과 월세, 당월 수납 여부 및 계약 만기 일정을
              단일 대시보드에서 빠짐없이 관리할 수 있습니다.
            </p>

            <div className="pt-2 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-5 min-h-[48px] text-sm font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <span>{loading ? '계정 연결 중...' : 'Google 계정으로 로그인'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onEnterLocalMode}
                  className="w-full sm:w-auto inline-flex items-center justify-center px-4 min-h-[48px] text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {isOnline ? '로그인 없이 이 기기에서 바로 쓰기' : '오프라인 · 이 기기에서 바로 시작'}
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isOnline
                  ? 'PC와 핸드폰에서 같은 Google 계정으로 로그인하면 실시간으로 자동 동기화됩니다.'
                  : '현재 오프라인 상태입니다. 이 기기에 바로 저장하고, 나중에 온라인에서 Google 계정과 합칠 수 있습니다.'}
              </p>
              {errorMsg && (
                <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                  {errorMsg}
                </p>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
            <div className="p-5 flex items-start gap-3.5">
              <Building2 className="w-5 h-5 text-slate-700 dark:text-slate-300 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">건물별 독립 관리 메뉴</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  건물명을 추가하고 사이드바에서 건물을 전환해 각 건물의 전용 대시보드를 바로 확인합니다.
                </p>
              </div>
            </div>
            <div className="p-5 flex items-start gap-3.5">
              <Layers className="w-5 h-5 text-slate-700 dark:text-slate-300 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">층별 호실 임대 배치도</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  지하층부터 최상층까지 호실별 임대중·공실·만기임박 상태를 직관적인 매트릭스로 파악합니다.
                </p>
              </div>
            </div>
            <div className="p-5 flex items-start gap-3.5">
              <CheckCircle2 className="w-5 h-5 text-slate-700 dark:text-slate-300 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">PC · 모바일 실시간 동기화</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  보증금·월세·관리비 합계와 당월 수납 현황을 어디서든 즉시 수정하고 모든 기기에 실시간 반영합니다.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-1 text-xs text-slate-500 dark:text-slate-400">
          <span>빌딩노트 상가 임대 관리</span>
          <span>데이터는 사용자 Google 계정에 안전하게 실시간 동기화됩니다</span>
        </div>
      </footer>
    </div>
  );
}
