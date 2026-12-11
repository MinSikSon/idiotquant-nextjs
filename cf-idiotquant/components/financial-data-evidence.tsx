'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { DATA_SOURCES } from '@/lib/data-sources';
import { dartFiling, secFiling } from '@/lib/research/verdictEvidence';
import type { KoreaInvestmentBalanceSheet, KoreaInvestmentIncomeStatement } from '@/lib/features/koreaInvestment/koreaInvestmentSlice';
import type { FinnhubFinancialsAsReportedType } from '@/lib/features/finnhubUsMarket/finnhubUsMarketSlice';

type Props = {
  market: 'KR' | 'US';
  kiBS: KoreaInvestmentBalanceSheet;
  kiIS: KoreaInvestmentIncomeStatement;
  finnhubData: FinnhubFinancialsAsReportedType;
};
const sourceOf = (market: Props['market'], finnhubData: FinnhubFinancialsAsReportedType) =>
  market === 'KR' ? 'dart' : finnhubData.source === 'sec' ? 'sec' : 'finnhub';
type Row = { path: string; field: string; period: string; filingUrl?: string; label: string; value: unknown; unit: string };

// 관리자가 아니면 OpenDART·SEC 공시에서 받은 재무만 보여준다. 다른 제공처의 원본 값은 재배포 조건 때문에 열지 않는다.
const isDart = (record: object) => (record as { source?: string }).source === 'opendart';

function EvidenceRows({ market, kiBS, kiIS, finnhubData, isAdmin }: Props & { isAdmin: boolean }) {
  const t = useTranslations('common.dataEvidence');
  const sources = useTranslations('legal.dataSources.sources');
  const [page, setPage] = useState(0);
  const rows = useMemo(() => {
    const result: Row[] = [];
    if (market === 'KR') {
      const datasets = [
        ['kiBS.output', kiBS.state === 'fulfilled' ? kiBS.output : []],
        ['kiIS.output', kiIS.state === 'fulfilled' ? kiIS.output : []],
        ['kiIS.annualOutput', kiIS.state === 'fulfilled' ? kiIS.annualOutput : []],
      ] as const;
      for (const [path, records] of datasets) (records ?? []).forEach((record, index) => {
        if (!isAdmin && !isDart(record)) return;
        const filingUrl = dartFiling(record)?.url;
        // 원문 링크는 공시 하나에 한 번, 그 공시의 첫 줄(결산월)에만 단다.
        for (const [field, value] of Object.entries(record)) result.push({
          path: `${path}[${index}].${field}`, field, filingUrl: field === 'stac_yymm' ? filingUrl : undefined, period: record.stac_yymm,
          label: t.has(`fields.${field}` as 'fields.cras') ? t(`fields.${field}` as 'fields.cras') : field, value, unit: field === 'stac_yymm' ? 'YYYYMM' : ['endDate', 'startDate', 'filedDate', 'fs_div', 'rcept_no', 'reprt_code', 'source', 'periodType'].includes(field) ? '—' : t('unitEok'),
        });
      });
    } else if (finnhubData.state === 'fulfilled' && (isAdmin || finnhubData.source === 'sec')) {
      for (const dataset of ['data', 'annualData'] as const) (finnhubData[dataset] ?? []).forEach((record, index) => {
        const filingUrl = secFiling(finnhubData.source, record)?.url;
        for (const section of ['bs', 'ic', 'cf'] as const) (record.report?.[section] ?? []).forEach((item, itemIndex) => {
          result.push({ path: `finnhubData.${dataset}[${index}].report.${section}[${itemIndex}].value (${item.concept})`, field: item.concept,
            filingUrl: section === 'bs' && itemIndex === 0 ? filingUrl : undefined,
            period: `${record.startDate} ~ ${record.endDate} · ${record.form} · ${record.accessNumber}`,
            label: item.label, value: item.value, unit: item.unit });
        });
      });
    }
    return result;
  }, [market, kiBS, kiIS, finnhubData, isAdmin, t]);
  const lastPage = Math.max(0, Math.ceil(rows.length / 50) - 1);
  const currentPage = Math.min(page, lastPage);
  const source = sourceOf(market, finnhubData);
  const sourceName = sources(`${source}.name`);
  return <div className="mt-3 space-y-3">
    <p>{t('provider')} <a href={DATA_SOURCES[source].url} target="_blank" rel="noreferrer" className="underline">{sourceName} ↗</a></p>
    <p>{market === 'KR' ? t('krSource') : finnhubData.source === 'sec' ? t('usSourceSec') : t('usSourceFinnhub')}</p>
    <p>{market === 'KR' ? t('krFields') : t('usFields')}</p>
    {rows.length ? <>
      <div role="region" aria-label={t('tableLabel')} tabIndex={0} className="max-h-96 overflow-auto rounded-lg border border-neutral-200 dark:border-neutral-700">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">{t('caption', { source: sourceName })}</caption>
          <thead className="sticky top-[0px] bg-neutral-100 dark:bg-neutral-800"><tr>
            {[t('colPeriod'), t('colItem'), t('colField'), t('colValue'), t('colUnit')].map(label => <th key={label} scope="col" className="whitespace-nowrap p-3">{label}</th>)}
          </tr></thead>
          <tbody>{rows.slice(currentPage * 50, (currentPage + 1) * 50).map(row => <tr key={row.path} className="border-t border-neutral-200 dark:border-neutral-700">
            <td className="min-w-32 p-3">{row.period}{row.filingUrl && <> · <a href={row.filingUrl} target="_blank" rel="noreferrer" className="underline">{t('filing')} ↗</a></>}</td><th scope="row" className="min-w-28 p-3 font-normal">{row.label}</th>
            <td className="max-w-sm break-words p-3 font-mono">{isAdmin ? row.path : row.field}</td>
            <td className="whitespace-pre p-3 font-mono">{row.value === null ? 'null' : row.value === '' ? '""' : String(row.value)}</td><td className="whitespace-nowrap p-3">{row.unit}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="flex items-center gap-3" aria-live="polite">
        <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} className="min-h-11 px-3 underline disabled:opacity-40">{t('prev')}</button>
        <span>{t('pageStatus', { page: currentPage + 1, pages: lastPage + 1, count: rows.length })}</span>
        <button type="button" disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)} className="min-h-11 px-3 underline disabled:opacity-40">{t('next')}</button>
      </div>
    </> : <p role="status">{t('empty')}</p>}
  </div>;
}

export function FinancialDataEvidence(props: Props) {
  const t = useTranslations('common.dataEvidence');
  const sources = useTranslations('legal.dataSources.sources');
  const [open, setOpen] = useState(false);
  const { data: session } = useSession();
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === 'admin';
  const isPublic = props.market === 'KR'
    ? [...(props.kiBS.output ?? []), ...(props.kiIS.output ?? [])].some(isDart)
    : props.finnhubData.source === 'sec';
  if (!isAdmin && !isPublic) return null;
  const source = sourceOf(props.market, props.finnhubData);
  return <section className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
    <p>{t('financialData')} <a href={DATA_SOURCES[source].url} target="_blank" rel="noreferrer" className="underline">{sources(`${source}.name`)}</a>{isAdmin && <> · <Link href="/data-sources" className="underline">{t('termsLink')}</Link></>}</p>
    <details className="mt-2 rounded-lg border border-neutral-200 p-3 dark:border-neutral-700" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">{t('summary')}</summary>
      {open && <EvidenceRows {...props} isAdmin={isAdmin} />}
    </details>
  </section>;
}
