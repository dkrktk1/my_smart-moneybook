import {
  Template,
  TemplateDraft,
  Transaction,
  TransactionDraft,
  TransactionType,
} from '../types/ledger';
import {
  generateDedupKey,
  getTodayISO,
  isWasteValue,
  splitCategory,
} from './format';

const RECUR_META_REGEX = /__recur:(\d{1,2}):([01]):(\d{4}-\d{2})__/;
const POSTED_STORAGE_KEY = 'smart_ledger_recurring_posted_v1';

export interface RecurringRule {
  id: string; // matches Template.template_id
  이름: string;
  구분: TransactionType;
  매월일자: number; // 1..31
  활성: boolean;
  시작연월: string; // YYYY-MM (first month eligible for auto-post)
  사용처: string;
  내역: string;
  금액: number;
  현금: number;
  카드: number;
  통장: string;
  카드분류: string;
  분류: string;
  태그: string; // user-visible tags without internal marker
  낭비: string;
  loan_id?: string;
}

export type RecurringRuleInput = Omit<RecurringRule, 'id'>;

export function isRecurringTemplate(tpl: Pick<Template, '태그'>): boolean {
  return RECUR_META_REGEX.test(String(tpl.태그 || ''));
}

export function stripRecurringMarker(tag: string): string {
  return String(tag || '')
    .replace(RECUR_META_REGEX, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function buildRecurringTag(
  userTag: string,
  dayOfMonth: number,
  active: boolean,
  startYM: string
): string {
  const safeDay = Math.min(31, Math.max(1, Math.round(dayOfMonth) || 1));
  const safeYM = /^\d{4}-\d{2}$/.test(startYM)
    ? startYM
    : getTodayISO().slice(0, 7);
  const marker = `__recur:${safeDay}:${active ? 1 : 0}:${safeYM}__`;
  const cleanUser = stripRecurringMarker(userTag);
  return cleanUser ? `${cleanUser} ${marker}` : marker;
}

export function parseRecurringRule(tpl: Template): RecurringRule | null {
  const match = String(tpl.태그 || '').match(RECUR_META_REGEX);
  if (!match) return null;

  const dayOfMonth = Math.min(31, Math.max(1, Number(match[1]) || 1));
  const active = match[2] === '1';
  const startYM = match[3];

  return {
    id: tpl.template_id,
    이름: tpl.템플릿명,
    구분: tpl.구분,
    매월일자: dayOfMonth,
    활성: active,
    시작연월: startYM,
    사용처: tpl.사용처,
    내역: tpl.내역,
    금액: tpl.금액,
    현금: tpl.현금,
    카드: tpl.카드,
    통장: tpl.통장,
    카드분류: tpl.카드분류,
    분류: tpl.분류,
    태그: stripRecurringMarker(tpl.태그),
    낭비: tpl.낭비,
    ...(tpl.loan_id ? { loan_id: tpl.loan_id } : {}),
  };
}

export function buildRecurringTemplateDraft(
  rule: RecurringRuleInput
): TemplateDraft {
  return {
    템플릿명: rule.이름.trim() || rule.내역.trim() || rule.사용처.trim() || '고정비',
    구분: rule.구분,
    사용처: rule.사용처.trim(),
    내역: rule.내역.trim(),
    금액: Math.max(0, Math.round(rule.금액 || 0)),
    현금: rule.구분 === '지출' ? Math.max(0, Math.round(rule.현금 || 0)) : 0,
    카드: rule.구분 === '지출' ? Math.max(0, Math.round(rule.카드 || 0)) : 0,
    통장: rule.통장.trim(),
    카드분류: rule.구분 === '지출' ? rule.카드분류.trim() : '',
    분류: rule.분류.trim(),
    태그: buildRecurringTag(rule.태그, rule.매월일자, rule.활성, rule.시작연월),
    낭비: rule.구분 === '지출' && isWasteValue(rule.낭비) ? 'Y' : '',
    ...(rule.loan_id ? { loan_id: rule.loan_id } : {}),
  };
}

export function getScheduledDateForMonth(
  year: number,
  month: number,
  dayOfMonth: number
): string {
  const lastDay = new Date(year, month, 0).getDate();
  const clampedDay = Math.min(lastDay, Math.max(1, Math.round(dayOfMonth)));
  return `${year}-${String(month).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function getNextYearMonth(ym: string): string {
  const match = ym.match(/^(\d{4})-(\d{2})$/);
  if (!match) {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
  }
  const y = Number(match[1]);
  const m = Number(match[2]);
  const next = new Date(y, m, 1); // m is already 1-indexed, so Date(y, m, 1) is next month
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
}

export function buildTransactionFromRule(
  rule: RecurringRule,
  dateISO: string
): TransactionDraft {
  const catInfo = splitCategory(rule.분류);
  const cash = rule.구분 === '지출' ? rule.현금 : 0;
  const card = rule.구분 === '지출' ? rule.카드 : 0;
  const amount =
    rule.금액 > 0 ? rule.금액 : rule.구분 === '지출' ? cash + card : 0;
  const desc = rule.내역.trim() || rule.이름.trim();
  const merchant = rule.사용처.trim();

  return {
    구분: rule.구분,
    날짜: dateISO,
    사용처: merchant,
    내역: desc,
    금액: amount,
    현금: cash,
    카드: card,
    통장: rule.통장.trim(),
    카드분류: rule.구분 === '지출' ? rule.카드분류.trim() : '',
    분류: catInfo.분류,
    대분류: catInfo.대분류,
    소분류: catInfo.소분류,
    태그: rule.태그.trim(),
    낭비: rule.구분 === '지출' && isWasteValue(rule.낭비) ? 'Y' : '',
    ...(rule.loan_id ? { loan_id: rule.loan_id } : {}),
    dedup_key: generateDedupKey({
      날짜: dateISO,
      구분: rule.구분,
      사용처: merchant,
      내역: desc,
      금액: amount,
      현금: cash,
      카드: card,
      분류: catInfo.분류,
    }),
  };
}

function getRuleSignature(rule: RecurringRule): string {
  return [
    rule.구분,
    rule.매월일자,
    rule.사용처.trim(),
    rule.내역.trim() || rule.이름.trim(),
    Math.round(rule.금액),
  ].join('|');
}

function loadPostedMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(POSTED_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function savePostedMap(map: Record<string, number>): void {
  try {
    // Keep only recent 200 entries to prevent unbounded growth
    const entries = Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 200);
    localStorage.setItem(POSTED_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore storage errors
  }
}

export function isRulePostedLocally(rule: RecurringRule, ym: string): boolean {
  const map = loadPostedMap();
  return Boolean(
    map[`${rule.id}::${ym}`] || map[`${getRuleSignature(rule)}::${ym}`]
  );
}

export function markRulePostedLocally(rule: RecurringRule, ym: string): void {
  const map = loadPostedMap();
  const now = Date.now();
  map[`${rule.id}::${ym}`] = now;
  map[`${getRuleSignature(rule)}::${ym}`] = now;
  savePostedMap(map);
}

export function isRuleAlreadyInTransactions(
  rule: RecurringRule,
  txList: Transaction[],
  year: number,
  month: number
): boolean {
  const scheduledDate = getScheduledDateForMonth(year, month, rule.매월일자);
  const ymPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const candidate = buildTransactionFromRule(rule, scheduledDate);
  const targetDesc = (rule.내역.trim() || rule.이름.trim()).toLowerCase();
  const targetMerchant = rule.사용처.trim().toLowerCase();

  return txList.some((tx) => {
    if (!tx.날짜.startsWith(ymPrefix)) return false;
    if (candidate.dedup_key && tx.dedup_key === candidate.dedup_key) return true;
    return (
      tx.날짜 === scheduledDate &&
      tx.구분 === rule.구분 &&
      Math.round(tx.금액) === Math.round(candidate.금액) &&
      tx.내역.trim().toLowerCase() === targetDesc &&
      tx.사용처.trim().toLowerCase() === targetMerchant
    );
  });
}

/**
 * Finds all active recurring rules that are due in the current month (today >= scheduledDate),
 * eligible (currentYM >= rule.시작연월), and not yet entered in existingMonthTxs or local posted cache.
 */
export function findDueRecurringTransactions(
  rules: RecurringRule[],
  existingMonthTxs: Transaction[],
  todayISO = getTodayISO()
): Array<{ rule: RecurringRule; tx: TransactionDraft; ym: string }> {
  const [yStr, mStr] = todayISO.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const currentYM = `${yStr}-${mStr}`;

  const due: Array<{ rule: RecurringRule; tx: TransactionDraft; ym: string }> = [];

  for (const rule of rules) {
    if (!rule.활성) continue;
    if (rule.금액 <= 0) continue;
    if (rule.시작연월 && currentYM < rule.시작연월) continue;

    const scheduledDate = getScheduledDateForMonth(year, month, rule.매월일자);
    if (todayISO < scheduledDate) continue;

    if (isRuleAlreadyInTransactions(rule, existingMonthTxs, year, month)) {
      markRulePostedLocally(rule, currentYM);
      continue;
    }

    if (isRulePostedLocally(rule, currentYM)) {
      continue;
    }

    due.push({
      rule,
      tx: buildTransactionFromRule(rule, scheduledDate),
      ym: currentYM,
    });
  }

  return due;
}
