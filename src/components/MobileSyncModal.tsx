import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, CheckCircle2, Copy, RefreshCw, Share2, Smartphone, X } from 'lucide-react';
import { ensureRealtimeSync } from '../firebase';
import { PWAInstallButton } from './PWAInstallButton';

interface MobileSyncModalProps {
  open: boolean;
  userEmail: string;
  onClose: () => void;
}

export function MobileSyncModal({ open, userEmail, onClose }: MobileSyncModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  useEffect(() => {
    if (!open || !appUrl) return;
    setCopied(false);
    setSyncFeedback(null);

    let cancelled = false;
    void QRCode.toDataURL(appUrl, {
      width: 220,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [open, appUrl]);

  if (!open) return null;

  const handleCopyUrl = async () => {
    if (!appUrl) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for restricted clipboard permissions
      setSyncFeedback('주소창의 링크를 직접 복사해 주세요.');
    }
  };

  const handleShare = async () => {
    if (!appUrl || typeof navigator.share !== 'function') {
      await handleCopyUrl();
      return;
    }
    try {
      await navigator.share({
        title: '빌딩노트 — 상가 건물 임대 관리',
        text: 'PC와 실시간으로 동기화되는 빌딩노트 임대 관리 화면입니다.',
        url: appUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    setSyncFeedback(null);
    try {
      await ensureRealtimeSync();
      const nowTime = new Date().toLocaleTimeString('ko-KR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setSyncFeedback(`${nowTime} 기준 클라우드 실시간 동기화가 확인되었습니다.`);
    } finally {
      setSyncing(false);
    }
  };

  const canWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-sync-title"
        className="w-full sm:max-w-lg max-h-[92dvh] sm:max-h-[90dvh] flex flex-col bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-lg overflow-hidden"
      >
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Smartphone className="w-4 h-4 text-slate-700 dark:text-slate-300 shrink-0" />
            <div className="min-w-0">
              <h2 id="mobile-sync-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                핸드폰 · 태블릿 연결 동기화
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                PC·아이패드·휴대폰에서 같은 계정으로 로그인하면 실시간 반영됩니다
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
          {/* QR & Link Card */}
          <div className="flex flex-col sm:flex-row items-center gap-5 p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-lg">
            <div className="w-36 h-36 bg-white rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 overflow-hidden p-1.5">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="빌딩노트 모바일 접속 QR 코드"
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-xs text-slate-400">QR 생성 중</span>
              )}
            </div>

            <div className="flex-1 min-w-0 w-full space-y-3 text-center sm:text-left">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  휴대폰 카메라로 QR 코드 스캔
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 break-all font-mono-tabular">
                  {appUrl}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? '링크 복사됨' : '접속 링크 복사'}</span>
                </button>
                {canWebShare && (
                  <button
                    type="button"
                    onClick={handleShare}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>공유하기</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <PWAInstallButton variant="card" />

          {/* 3-Step Mobile Sync Guide */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              모바일 사용 및 동기화 방법
            </h3>
            <ol className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                  1
                </span>
                <span>
                  휴대폰의 <strong className="font-semibold text-slate-900 dark:text-slate-100">Safari 또는 Chrome</strong> 브라우저로 위 링크를 여세요. (카카오톡·네이버 인앱 브라우저에서는 Google 로그인이 차단될 수 있습니다.)
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                  2
                </span>
                <span>
                  현재 계정(<strong className="font-semibold text-slate-900 dark:text-slate-100">{userEmail || '동일 Google 계정'}</strong>)으로 로그인하면 건물·호실·수납 내역이 양방향 실시간 동기화됩니다.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                  3
                </span>
                <span>
                  Android Chrome은 <strong className="font-semibold text-slate-900 dark:text-slate-100">앱 설치</strong>(또는 홈 화면에 추가 → 설치), 아이폰 Safari는 <strong className="font-semibold text-slate-900 dark:text-slate-100">공유 → 홈 화면에 추가</strong>를 선택하면 주소창 없는 단독 앱으로 실행됩니다. (개발용 미리보기 주소가 아닌 공유/배포된 앱 주소에서 설치해 주세요.)
                </span>
              </li>
            </ol>
          </div>

          {/* Manual Sync Check */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                대기 중인 변경 사항 즉시 확인
              </span>
              <button
                type="button"
                disabled={syncing}
                onClick={handleSyncNow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                <span>{syncing ? '동기화 확인 중...' : '지금 동기화 확인'}</span>
              </button>
            </div>

            {syncFeedback && (
              <div
                role="status"
                className="px-3 py-2 rounded-md border bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span>{syncFeedback}</span>
              </div>
            )}
          </div>
        </div>

        <div className="px-4 sm:px-6 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 min-h-[40px] sm:min-h-0 sm:py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
