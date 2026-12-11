import type { BarModel } from '@/app/(search)/search/components/financialBarsData';
import type { YearRow } from '@/app/(calculator)/calculator/calc';
import { financialLabelKeys } from '@/i18n/financial-labels';
import type { Locale } from '@/i18n/locales';
import { financialText, shareText } from './text';
import type { ResultSnapshot, SnapshotTable } from './snapshot';

const LOCALES: Locale[] = ['ko', 'en', 'ja'];
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// 배수·주식 수의 단위는 언어마다 다르다. 스냅샷을 만든 언어를 몰라도 읽을 수 있게 세 언어를 모두 받는다.
const UNIT = LOCALES.flatMap((locale) => [shareText(locale)('unitTimes'), shareText(locale)('unitShares')]).map(escapeRegex).join('|');
const NUMBER = new RegExp(`^[₩$]?[+-]?\\d+(?:,\\d{3})*(?:\\.\\d+)?(?:%|${UNIT})?$`);
const NUMBER_SUFFIX = new RegExp(`^[₩$]|(?:%|${UNIT})$`, 'g');

// 화면용으로 저장한 숫자만 읽는다. 결측값·설명 문장을 숫자 0으로 바꾸지 않는다.
export function snapshotNumber(value: string): number | null {
  const normalized = value.trim().replaceAll('−', '-');
  if (!NUMBER.test(normalized)) return null;
  const number = Number(normalized.replace(NUMBER_SUFFIX, '').replaceAll(',', ''));
  return Number.isFinite(number) ? number : null;
}

const COMPACT = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 } as const;

/** 계산기 금액 표기(ko 억·만원, en ₩262.62M, ja 2億6,262万ウォン)를 같은 단위인 만원으로 복원한다. */
export function snapshotMoney(value: string): number | null {
  const plain = value.replaceAll(',', '');
  const korean = plain.match(/^([−-]?)(?:(\d+)억(?:\s*(\d+)만)?|(\d+)만)원$/); // i18n-ignore 한국어 금액 표기를 읽는 정규식
  if (korean) {
    const amount =
      Number(korean[2] ?? 0) * 10000 + Number(korean[3] ?? korean[4] ?? 0);
    return Number.isFinite(amount) ? amount * (korean[1] ? -1 : 1) : null;
  }
  const english = plain.match(/^([−-]?)₩(\d+(?:\.\d+)?)([KMBT]?)$/);
  if (english) {
    const amount = (Number(english[2]) * (english[3] ? COMPACT[english[3] as keyof typeof COMPACT] : 1)) / 10000;
    return Number.isFinite(amount) ? amount * (english[1] ? -1 : 1) : null;
  }
  const japanese = plain.match(/^([−-]?)(?:(\d+)億)?(?:(\d+)万)?(\d+)?ウォン$/); // i18n-ignore 일본어 금액 표기를 읽는 정규식
  if (japanese && (japanese[2] || japanese[3] || japanese[4])) {
    const amount =
      Number(japanese[2] ?? 0) * 10000 + Number(japanese[3] ?? 0) + Number(japanese[4] ?? 0) / 10000;
    return Number.isFinite(amount) ? amount * (japanese[1] ? -1 : 1) : null;
  }
  return null;
}

export function snapshotGrowthRows(snapshot: ResultSnapshot): YearRow[] {
  const t = shareText(snapshot.locale ?? 'ko');
  const table = snapshot.tables.find((table) => table.title === t('tblYearly'));
  if (!table) return [];
  const yearAt = table.columns.indexOf(t('colYear'));
  const principalAt = table.columns.indexOf(t('colPrincipal'));
  const valueAt = table.columns.indexOf(t('colEvalValue'));
  if ([yearAt, principalAt, valueAt].some((index) => index < 0)) return [];
  const rows: YearRow[] = [];
  const initial = snapshot.tables
    .find((table) => table.title === t('tblCalcInputs'))
    ?.rows.find((row) => row[0] === t('rInitial'))?.[1];
  const initialValue = initial ? snapshotMoney(initial) : null;
  if (initialValue !== null)
    rows.push({ year: 0, principal: initialValue, value: initialValue });
  for (const row of table.rows) {
    const principal = snapshotMoney(row[principalAt]);
    const value = snapshotMoney(row[valueAt]);
    const year = row[yearAt].match(/\d+/);
    if (principal === null || value === null || !year) return [];
    rows.push({ year: Number(year[0]), principal, value });
  }
  return rows;
}

/** `labelKey` 는 `share` 사전의 키 — 화면이 자기 언어로 읽는다. */
export const ANALYSIS_TABS = [
  { key: 'valuation', labelKey: 'tabValuation' },
  { key: 'metrics', labelKey: 'tabMetrics' },
  { key: 'risk', labelKey: 'tabRisk' },
  { key: 'financials', labelKey: 'tabFinancials' },
] as const;
export type AnalysisTab = (typeof ANALYSIS_TABS)[number]['key'];
export function analysisTableTab(table: SnapshotTable, locale: Locale = 'ko'): AnalysisTab {
  const t = shareText(locale);
  const label = financialText(locale);
  if (table.title.startsWith(t('tblRiskPrefix'))) return 'risk';
  if (
    table.title.startsWith(label('재무상태표')) || // i18n-ignore financial-labels 원문 키
    table.title.startsWith(label('손익계산서')) // i18n-ignore financial-labels 원문 키
  )
    return 'financials';
  if (table.columns.includes(t('colEvalPrice'))) return 'valuation';
  return 'metrics';
}

export function snapshotStockName(value: string): {
  name: string;
  code: string;
} {
  const match = value.match(/^(.*) \(([^()]+)\)$/);
  return match ? { name: match[1], code: match[2] } : { name: value, code: '' };
}

export function snapshotPriceSeries(
  table: SnapshotTable,
  locale: Locale = 'ko'
): { date: string; close: number | null }[] {
  const t = shareText(locale);
  const dateAt = table.columns.indexOf(t('colTradeDate'));
  const closeAt = table.columns.indexOf(t('colClose'));
  if (dateAt < 0 || closeAt < 0) return [];
  return table.rows.map((row) => ({
    date: row[dateAt],
    close: snapshotNumber(row[closeAt]),
  }));
}

export function snapshotFinancialModel(table: SnapshotTable, locale: Locale = 'ko'): BarModel {
  // 계정과목은 만든 사람의 언어로 적혀 있다. 증감 색을 정하는 규칙은 한국어 원문 기준이라 원문으로 되돌려 판단한다.
  const label = financialText(locale);
  const original = new Map(Object.keys(financialLabelKeys).map((key) => [label(key), key]));
  return {
    title: table.title.split(' · ')[0],
    periods: table.columns.slice(1),
    stacks: [],
    groups: [
      {
        labelEn: shareText(locale)('sharedFinanceGroup'),
        tone: 'green',
        items: table.rows.map((row) => {
          const name = original.get(row[0]) ?? row[0];
          const costLike = /부채|원가|판관비/.test(name); // i18n-ignore financial-labels 원문 키
          return {
            label: row[0],
            values: row.slice(1).map(snapshotNumber),
            tone: costLike ? 'rose' : /이익/.test(name) ? 'violet' : 'green', // i18n-ignore financial-labels 원문 키
            costLike,
            neutral: /활동/.test(name), // i18n-ignore financial-labels 원문 키
          };
        }),
      },
    ],
  };
}
