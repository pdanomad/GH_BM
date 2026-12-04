import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'topbar' | 'sidebar' | 'card';
  onActionComplete?: () => void;
}

export function PWAInstallButton({
  variant = 'topbar',
  onActionComplete,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isDevPreviewOrigin, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  // In topbar, only show automatically when native prompt is ready or on iOS mobile
  if (variant === 'topbar' && !isInstallable && !isIOS) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onActionComplete?.();
      return;
    }
    setShowGuide(true);
  };

  const buttonNode =
    variant === 'sidebar' ? (
      <button
        type="button"
        onClick={handleClick}
        className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-2.5">
          <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>핸드폰에 앱 설치</span>
        </span>
        {isInstallable && (
          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            가능
          </span>
        )}
      </button>
    ) : variant === 'card' ? (
      <button
        type="button"
        onClick={handleClick}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-emerald-600 text-white rounded-md hover:bg-emerald-700 transition-colors cursor-pointer"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{isInstallable ? '지금 바로 앱으로 설치하기' : '핸드폰 홈 화면에 앱 설치 방법'}</span>
      </button>
    ) : (
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>앱 설치</span>
      </button>
    );

  return (
    <>
      {buttonNode}

      {showGuide && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
            className="w-full sm:max-w-md max-h-[92dvh] sm:max-h-[90dvh] flex flex-col bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-lg overflow-hidden"
          >
            <div className="px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h3
                  id="pwa-install-guide-title"
                  className="text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  빌딩노트 앱 설치 안내
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="닫기"
                className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isIOS ? (
                <div className="space-y-3">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    아이폰 · 아이패드 (Safari) 설치 순서
                  </p>
                  <ol className="space-y-2.5">
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                        1
                      </span>
                      <span>
                        Safari 화면 하단(또는 상단)의{' '}
                        <strong className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-slate-100">
                          <Share className="w-3.5 h-3.5 inline" /> 공유 버튼
                        </strong>
                        을 누르세요.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                        2
                      </span>
                      <span>
                        메뉴를 아래로 내려{' '}
                        <strong className="font-semibold text-slate-900 dark:text-slate-100">
                          홈 화면에 추가
                        </strong>
                        를 선택하세요.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                        3
                      </span>
                      <span>
                        오른쪽 위의{' '}
                        <strong className="font-semibold text-slate-900 dark:text-slate-100">
                          추가
                        </strong>
                        를 누르면 주소창 없는 단독 앱으로 실행됩니다.
                      </span>
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      안드로이드 (Chrome) 단독 앱 설치 방법
                    </p>
                    <p>
                      Chrome 오른쪽 상단 메뉴(⋮)에서{' '}
                      <strong className="font-semibold text-slate-900 dark:text-slate-100">
                        홈 화면에 추가 → 설치
                      </strong>{' '}
                      또는{' '}
                      <strong className="font-semibold text-slate-900 dark:text-slate-100">
                        앱 설치
                      </strong>
                      를 선택해야 주소창과 크롬 메뉴가 없는 독립 앱으로 설치됩니다.
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      ※ &ldquo;바로가기 만들기&rdquo;를 누르면 일반 웹사이트 바로가기로 열려 주소창이 보입니다.
                    </p>
                  </div>

                  {isDevPreviewOrigin && (
                    <div className="p-3 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200 space-y-1">
                      <p className="font-semibold">
                        개발용 미리보기 주소(ais-dev) 안내
                      </p>
                      <p>
                        현재 주소는 개발자 인증이 걸려 있어 Android Chrome이 &ldquo;설치&rdquo; 대신 일반 바로가기만 표시할 수 있습니다. 주소창 없는 단독 앱으로 설치하려면 AI Studio 상단의{' '}
                        <strong className="font-semibold">공유(Share) / 배포된 앱 주소(ais-pre)</strong>를 Chrome에서 열어 설치해 주세요.
                      </p>
                    </div>
                  )}

                  <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      아이폰 (Safari)
                    </p>
                    <p>
                      Safari 하단{' '}
                      <strong className="font-semibold text-slate-900 dark:text-slate-100">
                        공유(□↑) → 홈 화면에 추가
                      </strong>
                      를 선택하면 주소창 없는 전체 화면 앱으로 설치됩니다.
                    </p>
                  </div>
                </div>
              )}

              <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400">
                현재 화면을 PC에서 보고 계신다면 왼쪽 메뉴의{' '}
                <strong className="text-slate-700 dark:text-slate-200">핸드폰 연결 · 동기화</strong>에서 QR 코드를 스캔한 뒤 휴대폰 Chrome 또는 Safari에서 열어 설치해 주세요.
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 min-h-[40px] sm:min-h-0 sm:py-1.5 text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
