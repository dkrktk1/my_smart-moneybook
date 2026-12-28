import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Check,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  MetaRow,
  Transaction,
  TransactionType,
} from '../types/ledger';
import { buildSeparatedCategories } from '../constants/categories';
import { formatKRW, getTodayISO, splitCategory } from '../utils/format';
import {
  RecurringRule,
  RecurringRuleInput,
  getNextYearMonth,
  getScheduledDateForMonth,
  isRuleAlreadyInTransactions,
} from '../utils/recurring';

interface RecurringManagerModalProps {
  isOpen: boolean;
  rules: RecurringRule[];
  currentMonthTransactions: Transaction[];
  metaRows: MetaRow[];
  existingTransactions: Transaction[];
  onClose: () => void;
  onAddRule: (rule: RecurringRuleInput, postThisMonthNow: boolean) => void;
  onUpdateRule: (oldRule: RecurringRule, updated: RecurringRuleInput) => void;
  onToggleRuleActive: (rule: RecurringRule) => void;
  onDeleteRule: (rule: RecurringRule) => void;
  onPostRuleNow: (rule: RecurringRule) => void;
}

export const RecurringManagerModal: React.FC<RecurringManagerModalProps> = ({
  isOpen,
  rules,
  currentMonthTransactions,
  metaRows,
  existingTransactions,
  onClose,
  onAddRule,
  onUpdateRule,
  onToggleRuleActive,
  onDeleteRule,
  onPostRuleNow,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pressedOutsideRef = useRef(false);

  const [mode, setMode] = useState<'list' | 'form'>('list');
  const [editingRule, setEditingRule] = useState<RecurringRule | null>(null);

  // Form fields
  const [type, setType] = useState<TransactionType>('지출');
  const [dayStr, setDayStr] = useState('25');
  const [memo, setMemo] = useState('');
  const [merchant, setMerchant] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'card'>('cash');
  const [selectedMajor, setSelectedMajor] = useState('');
  const [selectedMinor, setSelectedMinor] = useState('');
  const [bank, setBank] = useState('');
  const [cardType, setCardType] = useState('');
  const [tag, setTag] = useState('');
  const [postThisMonthNow, setPostThisMonthNow] = useState(false);
  const [formError, setFormError] = useState('');

  const todayISO = getTodayISO();
  const [todayYear, todayMonth, todayDay] = todayISO.split('-').map(Number);
  const currentYM = todayISO.slice(0, 7);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      setMode('list');
      setEditingRule(null);
      setFormError('');
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const separatedCategories = useMemo(
    () => buildSeparatedCategories(existingTransactions, metaRows),
    [existingTransactions, metaRows]
  );

  const activeCatalog =
    type === '수입' ? separatedCategories.income : separatedCategories.expense;

  const { bankOptions, cardOptions } = useMemo(() => {
    const bankSet = new Set<string>();
    const cardSet = new Set<string>();
    for (const row of metaRows) {
      if (!row.값) continue;
      if (row.유형 === '통장') bankSet.add(row.값);
      else if (row.유형 === '카드분류') cardSet.add(row.값);
    }
    for (const tx of existingTransactions) {
      if (tx.통장) bankSet.add(tx.통장);
      if (tx.카드분류) cardSet.add(tx.카드분류);
    }
    return {
      bankOptions: [...bankSet].sort((a, b) => a.localeCompare(b, 'ko')),
      cardOptions: [...cardSet].sort((a, b) => a.localeCompare(b, 'ko')),
    };
  }, [metaRows, existingTransactions]);

  const sortedRules = useMemo(() => {
    return [...rules].sort((a, b) => {
      if (a.활성 !== b.활성) return a.활성 ? -1 : 1;
      if (a.매월일자 !== b.매월일자) return a.매월일자 - b.매월일자;
      return a.이름.localeCompare(b.이름, 'ko');
    });
  }, [rules]);

  const totals = useMemo(() => {
    let expense = 0;
    let income = 0;
    let activeCount = 0;
    for (const r of rules) {
      if (!r.활성) continue;
      activeCount += 1;
      if (r.구분 === '수입') income += r.금액;
      else expense += r.금액;
    }
    return { expense, income, activeCount };
  }, [rules]);

  const openCreateForm = () => {
    setEditingRule(null);
    setType('지출');
    setDayStr('25');
    setMemo('');
    setMerchant('');
    setAmountStr('');
    setPayMethod('cash');
    setSelectedMajor('');
    setSelectedMinor('');
    setBank(bankOptions[0] || '');
    setCardType('');
    setTag('고정비용');
    setPostThisMonthNow(false);
    setFormError('');
    setMode('form');
  };

  const openEditForm = (rule: RecurringRule) => {
    setEditingRule(rule);
    setType(rule.구분);
    setDayStr(String(rule.매월일자));
    setMemo(rule.내역 || rule.이름 || '');
    setMerchant(rule.사용처 || '');
    setAmountStr(rule.금액 ? String(rule.금액) : '');
    setPayMethod(rule.카드 > 0 && rule.현금 === 0 ? 'card' : 'cash');
    const cat = splitCategory(rule.분류);
    setSelectedMajor(cat.대분류 === '미분류' && !rule.분류 ? '' : cat.대분류);
    setSelectedMinor(cat.소분류);
    setBank(rule.통장 || '');
    setCardType(rule.카드분류 || '');
    setTag(rule.태그 || '');
    setPostThisMonthNow(false);
    setFormError('');
    setMode('form');
  };

  const handleTypeSwitch = (nextType: TransactionType) => {
    if (nextType === type) return;
    setType(nextType);
    setSelectedMajor('');
    setSelectedMinor('');
    if (nextType === '수입') {
      setCardType('');
    }
  };

  const handleMajorChange = (major: string) => {
    setSelectedMajor(major);
    if (!major) {
      setSelectedMinor('');
      return;
    }
    const minors = activeCatalog.byMajor[major] || [];
    setSelectedMinor(minors[0] || '');
  };

  const dayNum = Math.min(31, Math.max(1, Math.round(Number(dayStr) || 1)));
  const isDayPassedOrToday = dayNum <= todayDay;
  const scheduledDateThisMonth = getScheduledDateForMonth(
    todayYear,
    todayMonth,
    dayNum
  );

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanMemo = memo.trim();
    const cleanMerchant = merchant.trim();
    if (!cleanMemo && !cleanMerchant) {
      setFormError('내역 또는 사용처를 입력해 주세요.');
      return;
    }

    const amount = Math.max(0, Math.round(Number(amountStr) || 0));
    if (amount <= 0) {
      setFormError('금액은 0원보다 커야 합니다.');
      return;
    }

    const categoryStr = selectedMajor
      ? selectedMinor
        ? `${selectedMajor}>${selectedMinor}`
        : selectedMajor
      : '기타';

    const startYM = editingRule
      ? editingRule.시작연월
      : isDayPassedOrToday && !postThisMonthNow
        ? getNextYearMonth(currentYM)
        : currentYM;

    const payload: RecurringRuleInput = {
      이름: cleanMemo || cleanMerchant,
      구분: type,
      매월일자: dayNum,
      활성: editingRule ? editingRule.활성 : true,
      시작연월: startYM,
      사용처: cleanMerchant,
      내역: cleanMemo,
      금액: amount,
      현금: type === '지출' && payMethod === 'cash' ? amount : 0,
      카드: type === '지출' && payMethod === 'card' ? amount : 0,
      통장: bank.trim(),
      카드분류: type === '지출' && payMethod === 'card' ? cardType.trim() : '',
      분류: categoryStr,
      태그: tag.trim(),
      낭비: '',
    };

    if (editingRule) {
      onUpdateRule(editingRule, payload);
    } else {
      onAddRule(payload, isDayPassedOrToday && postThisMonthNow);
    }

    setMode('list');
    setEditingRule(null);
  };

  const isPointerOutside = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  const minorOptions = selectedMajor
    ? activeCatalog.byMajor[selectedMajor] || []
    : [];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="recurring-manager-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isPointerOutside(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isPointerOutside(e)) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
      className="m-auto w-[calc(100vw-1.5rem)] max-w-2xl max-h-[90vh] p-0 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden backdrop:bg-slate-900/55 backdrop:backdrop-blur-[2px] open:flex open:flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <CalendarClock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1
              id="recurring-manager-title"
              className="text-base font-semibold text-slate-900 truncate"
            >
              {mode === 'form'
                ? editingRule
                  ? '고정비 자동입력 수정'
                  : '새 고정비 자동입력 등록'
                : '매월 고정비 자동입력 관리'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {mode === 'form'
                ? '매월 지정한 날짜가 되면 앱 접속 시 자동으로 거래내역에 입력됩니다.'
                : '보험료 · 통신료 · 이자 등 매달 반복되는 내역을 자동으로 기록합니다.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {mode === 'form' ? (
        <form
          onSubmit={handleSubmitForm}
          className="overflow-y-auto overflow-x-hidden px-5 py-4 space-y-4"
        >
          {/* 구분 & 매월 날짜 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1.5">
                구분
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg h-10">
                <button
                  type="button"
                  onClick={() => handleTypeSwitch('지출')}
                  className={`text-xs font-semibold rounded-md transition-colors ${
                    type === '지출'
                      ? 'bg-white text-red-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  지출 (고정비)
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeSwitch('수입')}
                  className={`text-xs font-semibold rounded-md transition-colors ${
                    type === '수입'
                      ? 'bg-white text-blue-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  수입 (고정수입)
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="recur-day"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                매월 자동 입력일 (1~31일)
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 shrink-0">매월</span>
                <input
                  id="recur-day"
                  type="number"
                  min="1"
                  max="31"
                  inputMode="numeric"
                  value={dayStr}
                  onChange={(e) => setDayStr(e.target.value)}
                  required
                  className="flex-1 min-w-0 h-10 px-3 text-sm font-mono-num font-semibold text-right text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
                <span className="text-xs text-slate-500 shrink-0">일</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                2월 등 짧은 달은 말일에 자동 입력됩니다.
              </p>
            </div>
          </div>

          {/* 내역 & 사용처 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="recur-memo"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                내역 (메인 표시)
              </label>
              <input
                id="recur-memo"
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder={
                  type === '수입'
                    ? '예: 월 급여'
                    : '예: 실비보험료, 인터넷 요금, 대출 이자'
                }
                required
                className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="recur-merchant"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {type === '수입' ? '입금처' : '사용처'}
              </label>
              <input
                id="recur-merchant"
                type="text"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                placeholder={
                  type === '수입' ? '예: 회사명' : '예: 메리츠화재, KT, 신한은행'
                }
                className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          </div>

          {/* 금액 & 결제수단 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="recur-amount"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                금액 (원)
              </label>
              <input
                id="recur-amount"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="예: 50000"
                required
                className={`w-full h-10 px-3 text-sm font-mono-num font-semibold text-right bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 ${
                  type === '수입' ? 'text-blue-600' : 'text-red-600'
                }`}
              />
            </div>

            {type === '지출' && (
              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">
                  결제 방식
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg h-10">
                  <button
                    type="button"
                    onClick={() => {
                      setPayMethod('cash');
                      setCardType('');
                    }}
                    className={`text-xs font-semibold rounded-md transition-colors ${
                      payMethod === 'cash'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    현금 / 계좌이체
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayMethod('card')}
                    className={`text-xs font-semibold rounded-md transition-colors ${
                      payMethod === 'card'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    카드 자동결제
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 분류 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="recur-major"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                대분류
              </label>
              <select
                id="recur-major"
                value={selectedMajor}
                onChange={(e) => handleMajorChange(e.target.value)}
                required
                className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                <option value="">대분류 선택</option>
                {activeCatalog.majors.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="recur-minor"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                소분류
              </label>
              <select
                id="recur-minor"
                value={selectedMinor}
                disabled={!selectedMajor}
                onChange={(e) => setSelectedMinor(e.target.value)}
                className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-400"
              >
                {!selectedMajor ? (
                  <option value="">대분류를 먼저 선택</option>
                ) : minorOptions.length === 0 ? (
                  <option value="">소분류 없음</option>
                ) : (
                  minorOptions.map((minor) => (
                    <option key={minor} value={minor}>
                      {minor}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* 통장 / 카드 / 태그 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="recur-bank"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {type === '수입' ? '입금통장' : '출금통장'}
              </label>
              <input
                id="recur-bank"
                type="text"
                list="recur-bank-list"
                value={bank}
                onChange={(e) => setBank(e.target.value)}
                placeholder="예: 신한"
                className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg"
              />
              <datalist id="recur-bank-list">
                {bankOptions.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>

            {type === '지출' && payMethod === 'card' && (
              <div>
                <label
                  htmlFor="recur-cardtype"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  카드분류
                </label>
                <input
                  id="recur-cardtype"
                  type="text"
                  list="recur-card-list"
                  value={cardType}
                  onChange={(e) => setCardType(e.target.value)}
                  placeholder="예: 신한카드"
                  className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg"
                />
                <datalist id="recur-card-list">
                  {cardOptions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            )}

            <div className={type === '지출' && payMethod === 'card' ? '' : 'sm:col-span-2'}>
              <label
                htmlFor="recur-tag"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                태그 (선택)
              </label>
              <input
                id="recur-tag"
                type="text"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="예: 고정비용"
                className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {/* 이번 달 즉시 입력 옵션 (신규 등록 & 입력일이 오늘 이전/당일인 경우) */}
          {!editingRule && isDayPassedOrToday && (
            <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={postThisMonthNow}
                onChange={(e) => setPostThisMonthNow(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <div className="text-xs leading-relaxed">
                <span className="font-semibold text-blue-900">
                  이번 달({scheduledDateThisMonth}) 내역도 지금 바로 입력
                </span>
                <p className="text-blue-700/80 mt-0.5">
                  체크하지 않으면 이번 달은 건너뛰고 다음 달부터 자동 입력됩니다.
                </p>
              </div>
            </label>
          )}

          {formError && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {formError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                setMode('list');
                setEditingRule(null);
              }}
              className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              목록으로
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              {editingRule ? '수정 저장' : '고정비 등록'}
            </button>
          </div>
        </form>
      ) : (
        <>
          {/* Summary Strip + Add Button */}
          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="text-slate-600">
                활성{' '}
                <strong className="font-mono-num font-bold text-slate-900">
                  {totals.activeCount}건
                </strong>
              </span>
              {totals.expense > 0 && (
                <span className="text-slate-600 font-mono-num">
                  월 고정지출{' '}
                  <strong className="font-semibold text-red-600">
                    {formatKRW(totals.expense)}
                  </strong>
                </span>
              )}
              {totals.income > 0 && (
                <span className="text-slate-600 font-mono-num">
                  월 고정수입{' '}
                  <strong className="font-semibold text-blue-600">
                    {formatKRW(totals.income)}
                  </strong>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              고정비 추가
            </button>
          </div>

          {/* Rules List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {sortedRules.length === 0 ? (
              <div className="py-14 px-6 text-center">
                <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
                  <CalendarClock className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-slate-700">
                  등록된 고정비 자동입력 항목이 없습니다
                </p>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  보험료, 통신비, 월세, 대출 이자 등을 등록해 두면 매월 지정한 날짜에 자동으로 가계부에 기록됩니다.
                </p>
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  첫 고정비 등록하기
                </button>
              </div>
            ) : (
              sortedRules.map((rule) => {
                const alreadyPosted = isRuleAlreadyInTransactions(
                  rule,
                  currentMonthTransactions,
                  todayYear,
                  todayMonth
                );
                const startsNextMonth = rule.시작연월 > currentYM;
                const paymentText = [rule.통장, rule.카드분류]
                  .filter(Boolean)
                  .join(' · ');

                return (
                  <div
                    key={rule.id}
                    className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      rule.활성 ? 'bg-white' : 'bg-slate-50/70 opacity-75'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono-num font-bold rounded-md bg-slate-900 text-white">
                          매월 {rule.매월일자}일
                        </span>
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded ${
                            rule.구분 === '수입'
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-red-50 text-red-600'
                          }`}
                        >
                          {rule.구분}
                        </span>
                        {!rule.활성 ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium rounded bg-slate-200 text-slate-600">
                            일시정지
                          </span>
                        ) : alreadyPosted ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded bg-emerald-50 text-emerald-700">
                            이번 달 입력됨
                          </span>
                        ) : startsNextMonth ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium rounded bg-amber-50 text-amber-700">
                            {rule.시작연월}부터 자동입력
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium rounded bg-blue-50 text-blue-700">
                            이번 달 예정
                          </span>
                        )}
                      </div>

                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {rule.내역 || rule.이름}
                        </p>
                        <span
                          className={`text-sm font-mono-num font-bold shrink-0 ${
                            rule.구분 === '수입'
                              ? 'text-blue-600'
                              : 'text-slate-900'
                          }`}
                        >
                          {rule.구분 === '수입' ? '+' : '-'}
                          {formatKRW(rule.금액)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
                        {rule.분류 && <span>{rule.분류}</span>}
                        {rule.사용처 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{rule.사용처}</span>
                          </>
                        )}
                        {paymentText && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-400">{paymentText}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1 shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                      {!alreadyPosted && (
                        <button
                          type="button"
                          onClick={() => onPostRuleNow(rule)}
                          title="이번 달 내역 즉시 입력"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Zap className="w-3 h-3" />
                          지금 입력
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleRuleActive(rule)}
                        title={rule.활성 ? '일시정지' : '다시 활성화'}
                        aria-label={rule.활성 ? '일시정지' : '다시 활성화'}
                        className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                      >
                        {rule.활성 ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4 text-emerald-600" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(rule)}
                        title="수정"
                        aria-label={`${rule.이름} 수정`}
                        className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRule(rule)}
                        title="삭제"
                        aria-label={`${rule.이름} 삭제`}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
            <span className="text-[11px] text-slate-400">
              구글 시트와 자동 동기화 (PC·모바일 공유)
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
            >
              닫기
            </button>
          </div>
        </>
      )}
    </dialog>
  );
};
