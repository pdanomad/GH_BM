import { useEffect, useRef, useState } from 'react';
import { Copy, Trash2, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  SPECIAL_FLOOR_CODES,
  type RentCycle,
  type SpaceType,
  type Unit,
  type UnitFormInput,
} from '../types/rental';
import {
  resolveRentCycle,
  resolveUnitSpaceType,
  suggestCopiedUnitNumber,
} from '../utils/format';

interface UnitDrawerProps {
  open: boolean;
  editingUnit: Unit | null;
  copySourceUnit?: Unit | null;
  existingUnits?: Unit[];
  defaultFloor?: number;
  onClose: () => void;
  onSave: (input: UnitFormInput, existingUnitId?: string) => Promise<void>;
  onDelete?: (unitId: string) => Promise<void>;
  onCopyUnit?: (unit: Unit) => void;
}

const BUSINESS_TYPE_PRESETS = [
  '카페·디저트',
  '음식점',
  '병원·의원',
  '약국',
  '미용·뷰티',
  '사무실',
  '학원·교육',
  '소매·편집샵',
  '운동·피트니스',
  '통신사 기지국·중계기',
  'LED 전광판·디지털광고',
  '옥외광고·간판',
  '태양광·에너지설비',
  '주차장 운영',
  '무인기기·키오스크',
  '창고·보관',
  '기타',
];

const SPACE_TYPE_OPTIONS: Array<{ id: SpaceType; label: string; hint: string }> = [
  { id: 'unit', label: '일반 호실', hint: '층별 상가·사무실' },
  { id: 'rooftop', label: '옥상 공간', hint: '통신안테나·광고판' },
  { id: 'exterior', label: '건물 외벽', hint: 'LED 전광판·간판' },
  { id: 'facility', label: '특수 · 부대', hint: '주차장·창고·키오스크' },
];

const SPECIAL_PRESETS: Record<
  Exclude<SpaceType, 'unit'>,
  Array<{ label: string; unitNumber: string; businessType: string; defaultCycle?: RentCycle }>
> = {
  rooftop: [
    {
      label: '통신 안테나·중계기',
      unitNumber: '옥상 통신안테나',
      businessType: '통신사 기지국·중계기',
      defaultCycle: 'yearly',
    },
    { label: '옥상 광고판·간판', unitNumber: '옥상 광고판', businessType: '옥외광고·간판' },
    { label: '태양광 설비', unitNumber: '옥상 태양광 설비', businessType: '태양광·에너지설비' },
  ],
  exterior: [
    { label: '외벽 LED 전광판', unitNumber: '외벽 LED 전광판', businessType: 'LED 전광판·디지털광고' },
    { label: '외벽 광고판·현수막', unitNumber: '외벽 광고판', businessType: '옥외광고·간판' },
  ],
  facility: [
    { label: '주차장 임대', unitNumber: '주차장 임대', businessType: '주차장 운영' },
    { label: '창고·적치장', unitNumber: '부대 창고', businessType: '창고·보관' },
    { label: '키오스크·자판기', unitNumber: '로비 키오스크', businessType: '무인기기·키오스크' },
  ],
};

function getInitialSpaceTypeFromFloor(floorValue: number): SpaceType {
  if (floorValue === SPECIAL_FLOOR_CODES.rooftop) return 'rooftop';
  if (floorValue === SPECIAL_FLOOR_CODES.exterior) return 'exterior';
  if (floorValue === SPECIAL_FLOOR_CODES.facility) return 'facility';
  return 'unit';
}

interface CurrencyInputProps {
  id: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}

function CurrencyInput({ id, value, max, onChange }: CurrencyInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [displayText, setDisplayText] = useState(() =>
    value > 0 ? Math.round(value).toLocaleString('ko-KR') : '0'
  );

  useEffect(() => {
    const formatted = value > 0 ? Math.round(value).toLocaleString('ko-KR') : '0';
    setDisplayText((prev) => {
      const prevDigits = prev.replace(/[^0-9]/g, '');
      const prevNum = prevDigits ? Number(prevDigits) : 0;
      if (prev === '' && value === 0) return '';
      return prevNum === Math.round(value) ? prev : formatted;
    });
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = e.target;
    const raw = el.value;
    const selectionStart = el.selectionStart ?? raw.length;
    const digitsBeforeCursor = raw.slice(0, selectionStart).replace(/[^0-9]/g, '').length;

    const onlyDigits = raw.replace(/[^0-9]/g, '');
    if (!onlyDigits) {
      setDisplayText('');
      onChange(0);
      return;
    }

    const parsed = Math.min(max, Number(onlyDigits));
    const formatted = parsed.toLocaleString('ko-KR');
    setDisplayText(formatted);
    onChange(parsed);

    requestAnimationFrame(() => {
      const node = inputRef.current;
      if (!node) return;
      if (digitsBeforeCursor === 0) {
        node.setSelectionRange(0, 0);
        return;
      }
      let digitCount = 0;
      let nextPos = formatted.length;
      for (let i = 0; i < formatted.length; i++) {
        if (/[0-9]/.test(formatted[i])) {
          digitCount += 1;
        }
        if (digitCount === digitsBeforeCursor) {
          nextPos = i + 1;
          break;
        }
      }
      node.setSelectionRange(nextPos, nextPos);
    });
  };

  const handleBlur = () => {
    if (displayText === '') {
      setDisplayText('0');
      onChange(0);
    }
  };

  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        value={displayText}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder="0"
        className="w-full pl-3 pr-7 py-2 text-base sm:text-sm text-right font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
      />
      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">
        원
      </span>
    </div>
  );
}

export function UnitDrawer({
  open,
  editingUnit,
  copySourceUnit = null,
  existingUnits = [],
  defaultFloor = 1,
  onClose,
  onSave,
  onDelete,
  onCopyUnit,
}: UnitDrawerProps) {
  const unitNumberInputRef = useRef<HTMLInputElement>(null);
  const [spaceType, setSpaceType] = useState<SpaceType>('unit');
  const [unitNumber, setUnitNumber] = useState('');
  const [floor, setFloor] = useState(1);
  const [areaPyeong, setAreaPyeong] = useState(20);
  const [status, setStatus] = useState<'occupied' | 'vacant'>('occupied');
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [tenantName, setTenantName] = useState('');
  const [tenantPhone, setTenantPhone] = useState('');
  const [deposit, setDeposit] = useState(50_000_000);
  const [monthlyRent, setMonthlyRent] = useState(3_000_000);
  const [rentCycle, setRentCycle] = useState<RentCycle>('monthly');
  const [maintenanceFee, setMaintenanceFee] = useState(250_000);
  const [paymentStatus, setPaymentStatus] = useState<'paid' | 'unpaid'>('paid');
  const [paymentMonth, setPaymentMonth] = useState(1);
  const [paymentDay, setPaymentDay] = useState(1);
  const [leaseStart, setLeaseStart] = useState('');
  const [leaseEnd, setLeaseEnd] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const sourceUnit = editingUnit ?? copySourceUnit;
    if (sourceUnit) {
      const resolvedType = resolveUnitSpaceType(sourceUnit);
      setSpaceType(resolvedType);
      setUnitNumber(
        editingUnit
          ? sourceUnit.unitNumber
          : suggestCopiedUnitNumber(sourceUnit.unitNumber, existingUnits)
      );
      setFloor(sourceUnit.floor);
      setAreaPyeong(sourceUnit.areaPyeong);
      setStatus(sourceUnit.status);
      setBusinessName(sourceUnit.businessName);
      setBusinessType(sourceUnit.businessType);
      setTenantName(sourceUnit.tenantName);
      setTenantPhone(sourceUnit.tenantPhone);
      setDeposit(Math.round(sourceUnit.deposit || 0));
      setMonthlyRent(Math.round(sourceUnit.monthlyRent || 0));
      setRentCycle(resolveRentCycle(sourceUnit));
      setMaintenanceFee(Math.round(sourceUnit.maintenanceFee || 0));
      setPaymentStatus(sourceUnit.paymentStatus === 'unpaid' ? 'unpaid' : 'paid');
      setPaymentMonth(
        sourceUnit.paymentMonth && sourceUnit.paymentMonth >= 1 && sourceUnit.paymentMonth <= 12
          ? sourceUnit.paymentMonth
          : 1
      );
      setPaymentDay(sourceUnit.paymentDay || 1);
      setLeaseStart(sourceUnit.leaseStart || '');
      setLeaseEnd(sourceUnit.leaseEnd || '');
      setNotes(sourceUnit.notes || '');

      if (!editingUnit && copySourceUnit) {
        requestAnimationFrame(() => {
          const input = unitNumberInputRef.current;
          if (input) {
            input.focus();
            input.select();
          }
        });
      }
    } else {
      const initType = getInitialSpaceTypeFromFloor(defaultFloor);
      setSpaceType(initType);
      if (initType === 'unit') {
        const regularFloor = defaultFloor === 0 ? 1 : defaultFloor;
        setUnitNumber(`${regularFloor < 0 ? `B${Math.abs(regularFloor)}` : regularFloor}01호`);
        setFloor(regularFloor);
        setAreaPyeong(20);
        setBusinessType('카페·디저트');
        setDeposit(50_000_000);
        setMonthlyRent(3_000_000);
        setRentCycle('monthly');
        setMaintenanceFee(250_000);
      } else {
        const firstPreset = SPECIAL_PRESETS[initType][0];
        const initCycle = firstPreset.defaultCycle ?? 'monthly';
        setUnitNumber(firstPreset.unitNumber);
        setFloor(SPECIAL_FLOOR_CODES[initType]);
        setAreaPyeong(0);
        setBusinessType(firstPreset.businessType);
        setDeposit(10_000_000);
        setRentCycle(initCycle);
        setMonthlyRent(initCycle === 'yearly' ? 10_000_000 : 1_000_000);
        setMaintenanceFee(0);
      }
      setStatus('occupied');
      setBusinessName('');
      setTenantName('');
      setTenantPhone('');
      setPaymentStatus('paid');
      setPaymentMonth(new Date().getMonth() + 1);
      setPaymentDay(1);
      setLeaseStart('');
      setLeaseEnd('');
      setNotes('');
    }
    setConfirmDelete(false);
    setErrorMsg(null);
  }, [open, editingUnit, copySourceUnit, defaultFloor, existingUnits]);

  if (!open) return null;

  const isSpecialSpace = spaceType !== 'unit';

  const handleSelectSpaceType = (nextType: SpaceType) => {
    setSpaceType(nextType);
    if (nextType === 'unit') {
      const fallbackFloor =
        defaultFloor >= -20 && defaultFloor <= 100 && defaultFloor !== 0 ? defaultFloor : 1;
      setFloor(fallbackFloor);
      if (!editingUnit) {
        const isPresetOrSpecialName = Object.values(SPECIAL_PRESETS)
          .flat()
          .some((p) => p.unitNumber === unitNumber);
        if (!unitNumber.trim() || isPresetOrSpecialName) {
          setUnitNumber(`${fallbackFloor < 0 ? `B${Math.abs(fallbackFloor)}` : fallbackFloor}01호`);
        }
        if (areaPyeong === 0) setAreaPyeong(20);
        if (
          Object.values(SPECIAL_PRESETS)
            .flat()
            .some((p) => p.businessType === businessType)
        ) {
          setBusinessType('카페·디저트');
        }
        setRentCycle('monthly');
      }
    } else {
      setFloor(SPECIAL_FLOOR_CODES[nextType]);
      if (!editingUnit) {
        const firstPreset = SPECIAL_PRESETS[nextType][0];
        const isDefaultUnitName =
          /^(B?\d+01호)$/.test(unitNumber.trim()) ||
          Object.values(SPECIAL_PRESETS)
            .flat()
            .some((p) => p.unitNumber === unitNumber);
        if (!unitNumber.trim() || isDefaultUnitName) {
          setUnitNumber(firstPreset.unitNumber);
        }
        setAreaPyeong(0);
        setBusinessType(firstPreset.businessType);
        setRentCycle(firstPreset.defaultCycle ?? 'monthly');
      }
    }
  };

  const handleApplyPreset = (preset: {
    unitNumber: string;
    businessType: string;
    defaultCycle?: RentCycle;
  }) => {
    setUnitNumber(preset.unitNumber);
    setBusinessType(preset.businessType);
    if (!editingUnit && preset.defaultCycle) {
      setRentCycle(preset.defaultCycle);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitNumber.trim()) {
      setErrorMsg(isSpecialSpace ? '공간/시설명을 입력해 주세요.' : '호실 번호를 입력해 주세요.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const finalFloor =
        spaceType === 'unit'
          ? floor
          : SPECIAL_FLOOR_CODES[spaceType];

      await onSave(
        {
          unitNumber,
          floor: finalFloor,
          spaceType,
          areaPyeong,
          status,
          businessName,
          businessType,
          tenantName,
          tenantPhone,
          deposit: Math.max(0, deposit),
          monthlyRent: Math.max(0, monthlyRent),
          rentCycle,
          maintenanceFee: Math.max(0, maintenanceFee),
          paymentStatus: status === 'vacant' ? 'na' : paymentStatus,
          paymentMonth,
          paymentDay,
          leaseStart,
          leaseEnd,
          notes,
        },
        editingUnit?.id
      );
      onClose();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : '저장 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingUnit || !onDelete) return;
    setSubmitting(true);
    try {
      await onDelete(editingUnit.id);
      onClose();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : '삭제 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-slate-950/60">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="unit-drawer-title"
        className="w-full sm:max-w-xl bg-white dark:bg-slate-900 h-[92dvh] sm:h-full sm:h-dvh rounded-t-2xl sm:rounded-none border-t sm:border-t-0 sm:border-l border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 shrink-0" aria-hidden="true" />
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 id="unit-drawer-title" className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {editingUnit
                ? `${editingUnit.unitNumber} 임대 정보`
                : copySourceUnit
                  ? `${copySourceUnit.unitNumber} 복사 등록`
                  : '새 호실 · 임대 공간 등록'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate sm:whitespace-normal">
              {copySourceUnit && !editingUnit
                ? '복사된 임대 조건을 확인하고 호실명·층수를 조정해 등록하세요'
                : '상가 호실뿐 아니라 옥상 통신안테나·광고판·외벽 LED 전광판도 등록할 수 있습니다'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {editingUnit && onCopyUnit && (
              <button
                type="button"
                onClick={() => onCopyUnit(editingUnit)}
                className="inline-flex items-center gap-1 px-2.5 min-h-[38px] sm:min-h-0 sm:py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{isSpecialSpace ? '공간 복사' : '호실 복사'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {!editingUnit && copySourceUnit && (
            <div className="px-3.5 py-2.5 rounded-md bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-sky-800 dark:text-sky-200">
                <strong>{copySourceUnit.unitNumber}</strong> 정보를 복사했습니다. 호실명과 조건을 확인해 주세요.
              </span>
              {status === 'occupied' && (businessName || tenantName || tenantPhone) && (
                <button
                  type="button"
                  onClick={() => {
                    setBusinessName('');
                    setTenantName('');
                    setTenantPhone('');
                  }}
                  className="px-2 py-1 text-[11px] font-semibold bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-700 rounded hover:bg-sky-100/60 dark:hover:bg-sky-900/50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  임차인만 비우기
                </button>
              )}
            </div>
          )}

          {/* Space Type Selector */}
          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              임대 공간 구분
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
              {SPACE_TYPE_OPTIONS.map((opt) => {
                const active = spaceType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectSpaceType(opt.id)}
                    className={`py-2 px-2 text-center rounded transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span className="block text-xs font-semibold">{opt.label}</span>
                    <span
                      className={`block text-[10px] mt-0.5 ${
                        active
                          ? 'text-slate-300 dark:text-slate-600'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            {isSpecialSpace && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                  빠른 선택:
                </span>
                {SPECIAL_PRESETS[spaceType].map((preset) => (
                  <button
                    key={preset.unitNumber}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                      unitNumber === preset.unitNumber
                        ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-700'
                        : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Status Toggle */}
          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">임대 상태</span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
              <button
                type="button"
                onClick={() => setStatus('occupied')}
                className={`py-2 text-xs font-semibold rounded transition-colors cursor-pointer ${
                  status === 'occupied'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                임대중 ({isSpecialSpace ? '계약 완료' : '입점 완료'})
              </button>
              <button
                type="button"
                onClick={() => setStatus('vacant')}
                className={`py-2 text-xs font-semibold rounded transition-colors cursor-pointer ${
                  status === 'vacant'
                    ? 'bg-slate-700 dark:bg-slate-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                공실 (임차인 모집중)
              </button>
            </div>
          </div>

          {/* Unit / Space Basic Spec */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className={isSpecialSpace ? 'sm:col-span-2' : ''}>
              <label htmlFor="unit-number" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {isSpecialSpace ? '공간 / 시설명' : '호실명'}{' '}
                <span className="text-red-600 dark:text-red-400">*</span>
              </label>
              <input
                ref={unitNumberInputRef}
                id="unit-number"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.UNIT_NUMBER_MAX}
                value={unitNumber}
                onChange={(e) => setUnitNumber(e.target.value)}
                placeholder={
                  spaceType === 'rooftop'
                    ? '예: 옥상 통신안테나 (SKT)'
                    : spaceType === 'exterior'
                      ? '예: 정면 외벽 LED 전광판'
                      : spaceType === 'facility'
                        ? '예: 기계식 주차장 1호기'
                        : '101호'
                }
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
              />
            </div>

            {!isSpecialSpace && (
              <div>
                <label htmlFor="unit-floor" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  층수 (지하는 음수)
                </label>
                <input
                  id="unit-floor"
                  type="number"
                  min={-20}
                  max={100}
                  value={floor}
                  onChange={(e) => setFloor(Number(e.target.value))}
                  className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
                />
              </div>
            )}

            <div>
              <label htmlFor="unit-area" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {isSpecialSpace ? '면적 (평, 선택)' : '전용면적 (평)'}
              </label>
              <input
                id="unit-area"
                type="number"
                min={0}
                step="0.1"
                max={10000}
                value={areaPyeong}
                onChange={(e) => setAreaPyeong(Number(e.target.value))}
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
              />
            </div>
          </div>

          {/* Tenant Details (only when occupied) */}
          {status === 'occupied' && (
            <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {isSpecialSpace ? '계약 업체 · 담당자 정보' : '임차인 · 매장 정보'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="unit-biz" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    {isSpecialSpace ? '업체 / 브랜드명' : '상호명'}
                  </label>
                  <input
                    id="unit-biz"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.BUSINESS_NAME_MAX}
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder={
                      spaceType === 'rooftop'
                        ? '예: SK텔레콤, KT, 옥외광고'
                        : spaceType === 'exterior'
                          ? '예: 미디어광고, 브랜드명'
                          : '예: 로우커피 성수점'
                    }
                    className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
                  />
                </div>
                <div>
                  <label htmlFor="unit-type" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    {isSpecialSpace ? '시설 / 업종 구분' : '업종'}
                  </label>
                  <input
                    id="unit-type"
                    list="business-type-presets"
                    maxLength={BLUEPRINT_LIMITS.BUSINESS_TYPE_MAX}
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    placeholder={
                      isSpecialSpace ? '예: 통신사 기지국·LED 전광판' : '예: 카페·디저트'
                    }
                    className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
                  />
                  <datalist id="business-type-presets">
                    {BUSINESS_TYPE_PRESETS.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="unit-tenant" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    {isSpecialSpace ? '담당자 / 임차인 성명' : '임차인 성명'}
                  </label>
                  <input
                    id="unit-tenant"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.TENANT_NAME_MAX}
                    value={tenantName}
                    onChange={(e) => setTenantName(e.target.value)}
                    placeholder="홍길동"
                    className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
                  />
                </div>
                <div>
                  <label htmlFor="unit-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    연락처
                  </label>
                  <input
                    id="unit-phone"
                    type="tel"
                    maxLength={BLUEPRINT_LIMITS.TENANT_PHONE_MAX}
                    value={tenantPhone}
                    onChange={(e) => setTenantPhone(e.target.value)}
                    placeholder="010-0000-0000"
                    className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md placeholder:text-slate-400 dark:placeholder:text-slate-500 tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Lease Financial Terms */}
          <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {status === 'occupied' ? '임대 조건 및 수납 정보' : '희망 임대 조건'}
              </h3>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                보증금·임대료·관리비는 원 단위로 전체 금액을 입력합니다 (예: 10,000,000)
              </p>
            </div>

            {/* Rent Billing Cycle Toggle */}
            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                임대료 납부 주기
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                <button
                  type="button"
                  onClick={() => setRentCycle('monthly')}
                  className={`min-h-[38px] sm:min-h-0 sm:py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                    rentCycle === 'monthly'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  월세 (매월 납부)
                </button>
                <button
                  type="button"
                  onClick={() => setRentCycle('yearly')}
                  className={`min-h-[38px] sm:min-h-0 sm:py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                    rentCycle === 'yearly'
                      ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  연세 (연 1회 납부)
                </button>
              </div>
              {rentCycle === 'yearly' && (
                <p className="text-[11px] text-sky-700 dark:text-sky-400 mt-1.5">
                  연 1회 납부 계약입니다. 연간 임대료는 월세 합계에 합산되지 않고 연세로 별도 집계됩니다.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="unit-deposit" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  보증금
                </label>
                <CurrencyInput
                  id="unit-deposit"
                  value={deposit}
                  max={BLUEPRINT_LIMITS.DEPOSIT_MAX}
                  onChange={setDeposit}
                />
              </div>
              <div>
                <label htmlFor="unit-rent" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {rentCycle === 'yearly' ? '연 임대료 (연세)' : isSpecialSpace ? '월 임대료' : '월세'}
                </label>
                <CurrencyInput
                  id="unit-rent"
                  value={monthlyRent}
                  max={BLUEPRINT_LIMITS.RENT_MAX}
                  onChange={setMonthlyRent}
                />
              </div>
              <div>
                <label htmlFor="unit-maint" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  {isSpecialSpace ? '관리비 · 전기료 (월)' : '관리비'}
                </label>
                <CurrencyInput
                  id="unit-maint"
                  value={maintenanceFee}
                  max={BLUEPRINT_LIMITS.RENT_MAX}
                  onChange={setMaintenanceFee}
                />
              </div>
            </div>

            {status === 'occupied' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      {rentCycle === 'yearly' ? '금년 수납 상태 (연납)' : '당월 수납 상태'}
                    </span>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                      <button
                        type="button"
                        onClick={() => setPaymentStatus('paid')}
                        className={`min-h-[38px] sm:min-h-0 sm:py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                          paymentStatus === 'paid'
                            ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        완납
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentStatus('unpaid')}
                        className={`min-h-[38px] sm:min-h-0 sm:py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                          paymentStatus === 'unpaid'
                            ? 'bg-white dark:bg-slate-900 text-red-600 dark:text-red-400 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        미납
                      </button>
                    </div>
                  </div>
                  {rentCycle === 'yearly' ? (
                    <div>
                      <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        약정 납부일 (매년)
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          aria-label="납부 월"
                          value={paymentMonth}
                          onChange={(e) => setPaymentMonth(Number(e.target.value))}
                          className="w-full px-2.5 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
                        >
                          {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                            <option key={m} value={m}>
                              {m}월
                            </option>
                          ))}
                        </select>
                        <div className="relative">
                          <input
                            id="unit-payday"
                            aria-label="납부 일"
                            type="number"
                            min={1}
                            max={31}
                            value={paymentDay}
                            onChange={(e) => setPaymentDay(Number(e.target.value))}
                            className="w-full pl-3 pr-7 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 pointer-events-none">
                            일
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="unit-payday" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        약정 납부일 (매월)
                      </label>
                      <input
                        id="unit-payday"
                        type="number"
                        min={1}
                        max={31}
                        value={paymentDay}
                        onChange={(e) => setPaymentDay(Number(e.target.value))}
                        className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <label htmlFor="unit-start" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      계약 시작일
                    </label>
                    <input
                      id="unit-start"
                      type="date"
                      value={leaseStart}
                      onChange={(e) => setLeaseStart(e.target.value)}
                      className="w-full min-w-0 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
                    />
                  </div>
                  <div className="min-w-0">
                    <label htmlFor="unit-end" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      계약 종료일
                    </label>
                    <input
                      id="unit-end"
                      type="date"
                      value={leaseEnd}
                      onChange={(e) => setLeaseEnd(e.target.value)}
                      className="w-full min-w-0 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          <div>
            <label htmlFor="unit-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              비고 / 특이사항
            </label>
            <textarea
              id="unit-notes"
              rows={2}
              maxLength={BLUEPRINT_LIMITS.NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                isSpecialSpace
                  ? '설치 위치(북동측·정면 외벽 등), 전력 계량 방식, 안전 점검 및 재계약 메모'
                  : '시설 특이사항, 주차 지원, 재계약 협의 메모 등'
              }
              className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-300"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-red-600 dark:text-red-400" role="alert">
              {errorMsg}
            </p>
          )}
        </form>

        <div className="px-4 sm:px-6 py-3.5 sm:py-4 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between gap-3 shrink-0">
          {editingUnit && onDelete ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDelete}
                  className="px-3 min-h-[40px] sm:min-h-0 sm:py-2 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700 cursor-pointer"
                >
                  삭제 확인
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
                <span>{isSpecialSpace ? '공간 삭제' : '호실 삭제'}</span>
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
              {submitting ? '저장 중...' : editingUnit ? '수정 완료' : '등록하기'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
