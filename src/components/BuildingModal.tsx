import { useEffect, useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { BLUEPRINT_LIMITS, type Building, type BuildingFormInput } from '../types/rental';

interface BuildingModalProps {
  open: boolean;
  editingBuilding: Building | null;
  onClose: () => void;
  onSave: (input: BuildingFormInput, existingId?: string) => Promise<void>;
  onDelete?: (buildingId: string) => Promise<void>;
}

export function BuildingModal({
  open,
  editingBuilding,
  onClose,
  onSave,
  onDelete,
}: BuildingModalProps) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [totalFloors, setTotalFloors] = useState(4);
  const [basementFloors, setBasementFloors] = useState(1);
  const [memo, setMemo] = useState('');
  const [autoGenerateUnits, setAutoGenerateUnits] = useState(true);
  const [unitsPerFloor, setUnitsPerFloor] = useState(2);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingBuilding) {
      setName(editingBuilding.name);
      setAddress(editingBuilding.address);
      setTotalFloors(editingBuilding.totalFloors);
      setBasementFloors(editingBuilding.basementFloors);
      setMemo(editingBuilding.memo);
      setAutoGenerateUnits(false);
    } else {
      setName('');
      setAddress('');
      setTotalFloors(4);
      setBasementFloors(1);
      setMemo('');
      setAutoGenerateUnits(true);
      setUnitsPerFloor(2);
    }
    setConfirmDelete(false);
    setErrorMsg(null);
  }, [open, editingBuilding]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('건물명을 입력해 주세요.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSave(
        {
          name,
          address,
          totalFloors,
          basementFloors,
          memo,
          autoGenerateUnits: !editingBuilding && autoGenerateUnits,
          unitsPerFloor,
        },
        editingBuilding?.id
      );
      onClose();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : '저장 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingBuilding || !onDelete) return;
    setSubmitting(true);
    try {
      await onDelete(editingBuilding.id);
      onClose();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : '삭제 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="building-modal-title"
        className="w-full sm:max-w-lg max-h-[92dvh] sm:max-h-[90dvh] flex flex-col bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-lg overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 shrink-0" aria-hidden="true" />
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <h2 id="building-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {editingBuilding ? '건물 정보 수정' : '새 상가 건물 추가'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 p-4 sm:p-6 space-y-4 overflow-y-auto">
          <div>
            <label htmlFor="bld-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              건물명 <span className="text-red-600 dark:text-red-400">*</span>
            </label>
            <input
              id="bld-name"
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.BUILDING_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 성수 아틀리에 타워"
              className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300 focus:border-slate-900 dark:focus:border-slate-300"
            />
          </div>

          <div>
            <label htmlFor="bld-address" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              주소 / 위치
            </label>
            <input
              id="bld-address"
              type="text"
              maxLength={BLUEPRINT_LIMITS.BUILDING_ADDRESS_MAX}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="예: 서울시 성동구 연무장길 45"
              className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300 focus:border-slate-900 dark:focus:border-slate-300"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="bld-floors" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                지상 층수
              </label>
              <input
                id="bld-floors"
                type="number"
                min={1}
                max={100}
                value={totalFloors}
                onChange={(e) => setTotalFloors(Number(e.target.value))}
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
              />
            </div>
            <div>
              <label htmlFor="bld-basement" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                지하 층수
              </label>
              <input
                id="bld-basement"
                type="number"
                min={0}
                max={20}
                value={basementFloors}
                onChange={(e) => setBasementFloors(Number(e.target.value))}
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
              />
            </div>
          </div>

          {!editingBuilding && (
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-md space-y-2.5">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoGenerateUnits}
                  onChange={(e) => setAutoGenerateUnits(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-slate-900 focus:ring-slate-900 dark:focus:ring-slate-300"
                />
                <span>층별 기본 호실 자동 생성 (생성 후 호실별 수정 가능)</span>
              </label>
              {autoGenerateUnits && (
                <div className="flex items-center gap-3 pl-5">
                  <label htmlFor="units-per-floor" className="text-xs text-slate-600 dark:text-slate-400">
                    층당 호실 수:
                  </label>
                  <select
                    id="units-per-floor"
                    value={unitsPerFloor}
                    onChange={(e) => setUnitsPerFloor(Number(e.target.value))}
                    className="px-2 py-1.5 text-base sm:text-xs border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 tabular-nums"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n}개 호실 (총 {(totalFloors + basementFloors) * n}개)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div>
            <label htmlFor="bld-memo" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              건물 관리 메모
            </label>
            <textarea
              id="bld-memo"
              rows={2}
              maxLength={BLUEPRINT_LIMITS.BUILDING_MEMO_MAX}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="주차 대수, 관리비 정산일, 주요 특이사항 등"
              className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300 focus:border-slate-900 dark:focus:border-slate-300"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-red-600 dark:text-red-400" role="alert">
              {errorMsg}
            </p>
          )}
        </form>

        <div className="px-4 sm:px-6 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-3 shrink-0">
          {editingBuilding && onDelete ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDelete}
                  className="px-3 min-h-[40px] sm:min-h-0 sm:py-2 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors cursor-pointer"
                >
                  영구 삭제
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 min-h-[40px] sm:min-h-0 sm:py-2 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                >
                  취소
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 min-h-[40px] sm:min-h-0 sm:py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-100/70 dark:hover:bg-red-950/40 rounded-md transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>건물 삭제</span>
              </button>
            )
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 min-h-[42px] sm:min-h-0 sm:py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="px-4 min-h-[42px] sm:min-h-0 sm:py-2 text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? '저장 중...' : editingBuilding ? '변경 저장' : '건물 등록'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
