import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import {
  buildPortfolioBackup,
  buildPortfolioCsv,
  parseAndValidateBackupJson,
} from '../services/rentalService';
import type { Building, PortfolioBackupPayload, Unit } from '../types/rental';
import { getTodayISO } from '../utils/format';

interface BackupModalProps {
  open: boolean;
  buildings: Building[];
  unitsByBuilding: Record<string, Unit[]>;
  isOnline?: boolean;
  onClose: () => void;
  onRestore: (
    payload: PortfolioBackupPayload,
    mode: 'append' | 'replace'
  ) => Promise<{ restoredBuildings: number; restoredUnits: number }>;
}

const LAST_BACKUP_STORAGE_KEY = 'buildingnote_last_backup_at';

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function BackupModal({
  open,
  buildings,
  unitsByBuilding,
  isOnline = true,
  onClose,
  onRestore,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [parsedBackup, setParsedBackup] = useState<{
    fileName: string;
    payload: PortfolioBackupPayload;
    buildingCount: number;
    unitCount: number;
  } | null>(null);
  const [restoreMode, setRestoreMode] = useState<'append' | 'replace'>('append');
  const [restoring, setRestoring] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setParsedBackup(null);
    setRestoreMode('append');
    setStatusMessage(null);
    try {
      setLastBackupAt(localStorage.getItem(LAST_BACKUP_STORAGE_KEY));
    } catch {
      setLastBackupAt(null);
    }
  }, [open]);

  if (!open) return null;

  const totalUnits = buildings.reduce(
    (sum, b) => sum + (unitsByBuilding[b.id]?.length ?? 0),
    0
  );

  const handleDownloadJson = () => {
    const payload = buildPortfolioBackup(buildings, unitsByBuilding);
    const filename = `빌딩노트_백업_${getTodayISO()}.json`;
    triggerFileDownload(
      filename,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );

    const nowLabel = new Date().toLocaleString('ko-KR');
    setLastBackupAt(nowLabel);
    try {
      localStorage.setItem(LAST_BACKUP_STORAGE_KEY, nowLabel);
    } catch {
      // Ignore storage quota errors
    }
    setStatusMessage({
      type: 'success',
      text: `전체 백업 파일(${filename})을 저장했습니다.`,
    });
  };

  const handleDownloadCsv = () => {
    const csv = buildPortfolioCsv(buildings, unitsByBuilding);
    const filename = `빌딩노트_임대대장_${getTodayISO()}.csv`;
    triggerFileDownload(filename, csv, 'text/csv;charset=utf-8');
    setStatusMessage({
      type: 'success',
      text: `엑셀용 임대 대장(${filename})을 저장했습니다.`,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setStatusMessage(null);
    try {
      const text = await file.text();
      const validated = parseAndValidateBackupJson(text);
      setParsedBackup({
        fileName: file.name,
        ...validated,
      });
    } catch (error) {
      setParsedBackup(null);
      setStatusMessage({
        type: 'error',
        text: error instanceof Error ? error.message : '백업 파일을 읽을 수 없습니다.',
      });
    }
  };

  const handleExecuteRestore = async () => {
    if (!parsedBackup) return;
    if (restoreMode === 'replace' && !isOnline) {
      setStatusMessage({
        type: 'error',
        text: '오프라인 상태에서는 전체 덮어쓰기 복원을 실행할 수 없습니다. 인터넷 연결 후 다시 시도해 주세요.',
      });
      return;
    }
    setRestoring(true);
    setStatusMessage(null);
    try {
      const result = await onRestore(parsedBackup.payload, restoreMode);
      setParsedBackup(null);
      setStatusMessage({
        type: 'success',
        text: `건물 ${result.restoredBuildings}개 · 호실 ${result.restoredUnits}개를 성공적으로 복원했습니다.`,
      });
    } catch (error) {
      setStatusMessage({
        type: 'error',
        text: error instanceof Error ? error.message : '복원 중 오류가 발생했습니다.',
      });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="backup-modal-title"
        className="w-full sm:max-w-lg max-h-[92dvh] sm:max-h-[90dvh] flex flex-col bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-lg overflow-hidden"
      >
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <h2 id="backup-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              데이터 백업 및 복원
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              현재 관리 중: 건물 {buildings.length}개 · 호실 {totalUnits}개
              {lastBackupAt && ` · 최근 백업 ${lastBackupAt}`}
            </p>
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

        <div className="p-4 sm:p-6 space-y-6 overflow-y-auto">
          {/* Export / Backup Section */}
          <section className="space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">1. 현재 데이터 백업 저장</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                모든 건물, 층별 호실, 임차인·계약 정보를 내 기기에 파일로 안전하게 보관합니다.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={buildings.length === 0}
                onClick={handleDownloadJson}
                className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>전체 백업 저장 (.json)</span>
              </button>

              <button
                type="button"
                disabled={buildings.length === 0}
                onClick={handleDownloadCsv}
                className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span>엑셀용 내보내기 (.csv)</span>
              </button>
            </div>
          </section>

          <hr className="border-slate-200 dark:border-slate-800" />

          {/* Import / Restore Section */}
          <section className="space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">2. 백업 파일에서 복원</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                저장해 둔 빌딩노트 백업 파일(.json)을 불러와 건물과 호실 데이터를 복원합니다.
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />

            {!parsedBackup ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-5 px-4 border border-dashed border-slate-300 dark:border-slate-700 rounded-md bg-slate-50/70 dark:bg-slate-800/40 hover:bg-slate-100/70 dark:hover:bg-slate-800 hover:border-slate-400 dark:hover:border-slate-500 transition-colors flex flex-col items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-5 h-5 text-slate-500 dark:text-slate-400" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  백업 파일(.json) 선택하기
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  선택 후 건물 수와 호실 수를 미리 확인하고 복원 방식을 고를 수 있습니다
                </span>
              </button>
            ) : (
              <div className="border border-slate-200 dark:border-slate-700 rounded-md bg-slate-50 dark:bg-slate-800/60 p-4 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {parsedBackup.fileName}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
                      건물 {parsedBackup.buildingCount}개 · 호실 {parsedBackup.unitCount}개
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setParsedBackup(null)}
                    className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 underline shrink-0 cursor-pointer"
                  >
                    다시 선택
                  </button>
                </div>

                <div className="space-y-2">
                  <label className="flex items-start gap-2.5 p-2.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer">
                    <input
                      type="radio"
                      name="restore-mode"
                      checked={restoreMode === 'append'}
                      onChange={() => setRestoreMode('append')}
                      className="mt-0.5 text-slate-900 focus:ring-slate-900 dark:focus:ring-slate-300"
                    />
                    <div>
                      <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
                        기존 건물 유지 + 추가 복원
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        현재 등록된 건물들을 지우지 않고 백업 파일의 건물을 새로 추가합니다.
                      </span>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-2.5 p-2.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 ${
                      isOnline ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <input
                      type="radio"
                      name="restore-mode"
                      disabled={!isOnline}
                      checked={restoreMode === 'replace'}
                      onChange={() => setRestoreMode('replace')}
                      className="mt-0.5 text-slate-900 focus:ring-slate-900 dark:focus:ring-slate-300"
                    />
                    <div>
                      <span className="block text-xs font-semibold text-red-700 dark:text-red-400">
                        기존 데이터 모두 삭제 후 덮어쓰기
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {isOnline
                          ? `현재 건물 ${buildings.length}개와 호실 데이터를 모두 삭제한 뒤 백업 상태로 되돌립니다.`
                          : '오프라인 상태에서는 안전을 위해 덮어쓰기 복원이 비활성화됩니다.'}
                      </span>
                    </div>
                  </label>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={restoring || (restoreMode === 'replace' && !isOnline)}
                    onClick={handleExecuteRestore}
                    className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors disabled:opacity-50 cursor-pointer ${
                      restoreMode === 'replace'
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white'
                    }`}
                  >
                    {restoring ? '복원 진행 중...' : '백업 데이터 복원 실행'}
                  </button>
                </div>
              </div>
            )}
          </section>

          {statusMessage && (
            <div
              role="status"
              className={`px-3.5 py-2.5 rounded-md border text-xs flex items-center gap-2 ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
              }`}
            >
              {statusMessage.type === 'success' && (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}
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
