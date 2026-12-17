'use client';

import { Flame } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { PageHeader, PAGE_ACTION_CLS, PAGE_WIDTH } from '@/components/pageHeader';
import SearchAutocomplete from '@/components/searchAutoComplete';
import StockLikeStats from '@/components/stockLikeStats';
import { selectKrMarketHistory } from '@/lib/features/searchHistory/searchHistorySlice';
import { getSearchLog } from '@/lib/features/searchLog/searchLogAPI';
import { useClientQuery } from '@/lib/utils/clientQuery';
import { useAppSelector } from '@/lib/hooks';
import { analysisHref } from '@/lib/investmentFlow';
import { cn } from '@/lib/utils';
import { krStockCode, krStockDisplayName } from '@/lib/utils/krStockNames';
import { loadStaticStockData } from '@/lib/utils/stockSearchData';
import { useStockDirectory } from '@/lib/utils/useStockDirectory';
import { resolveStockSearchInput } from '@/lib/utils/stockSearchInput';
import { useUsStockDirectory, usStockDisplayName } from '@/lib/utils/usStockNames';
import styles from '../analyze.module.css';
import AnalysisIntro from './AnalysisIntro';

const ANALYZE_WIDTH = cn(PAGE_WIDTH.data, styles.container);
const EMPTY_TICKERS: string[] = [];
const loadPopularStocks = () => getSearchLog('10');

export default function AnalyzeSearchEntry() {
  const t = useTranslations('analysis');
  const search = useTranslations('search');
  const locale = useLocale();
  const router = useRouter();
  const recentStocks = useAppSelector(selectKrMarketHistory);
  const { result: popular } = useClientQuery(loadPopularStocks);
  const popularStocks = Array.isArray(popular?.data) ? popular.data : [];
  const usDirectory = useUsStockDirectory();
  const catalog = useStockDirectory();
  const [invalid, setInvalid] = useState(false);
  const data = catalog === 'failed' ? undefined : catalog;
  const stockNames = useMemo(() => data && [...data.krStocks, ...data.usStocks], [data]);

  function select(value: string) {
    const ticker = resolveStockSearchInput(value, data?.allTickers ?? EMPTY_TICKERS) ?? krStockCode(value);
    if (!ticker) {
      setInvalid(true);
      return;
    }
    router.push(analysisHref(ticker));
  }

  function shortcutLabel(ticker: string, name: string) {
    const code = krStockCode(ticker) ?? krStockCode(name);
    const localized = code ? krStockDisplayName(code, name, locale)
      : usStockDisplayName(usDirectory?.get(ticker.toUpperCase()), name, locale);
    return locale !== 'ko' && localized !== (code ?? ticker) ? `${localized} · ${code ?? ticker}` : localized;
  }

  // 같은 종목을 여러 번 찾았어도 최근 순으로 한 번만 보여 준다. 예전에 겹쳐 저장된 기록도 여기서 걸러진다.
  const recent = [...new Set([...recentStocks].reverse())].slice(0, 8);
  const popularList = popularStocks.slice(0, 8);

  return (
    <div id="analyze-page" className={styles.page}>
      <PageHeader title={t('search')} className={cn(styles.header, styles.entryHeader)} containerClassName={cn(ANALYZE_WIDTH, styles.entry)} share={{ path: '/analyze' }} mobileCompact>
        <div data-analyze-search role="search" aria-label={search('title')} className={cn(ANALYZE_WIDTH, styles.entry, styles.searchRow, styles.searchField, styles.entrySearch)}>
          <h2 className={styles.entryHeading}>{t('entryHeading')}</h2>
          <SearchAutocomplete validCorpNameArray={data?.allTickers ?? EMPTY_TICKERS} stockNames={stockNames}
            useFullStockIndex={!!data && !data.hasSearchOverrides}
            onSearchButton={select} onQueryChange={() => setInvalid(false)} loading={catalog === undefined}
            placeHolder={search('analyzePlaceholder')} />
          {invalid && <p role="alert" className="mt-2 text-sm">{t('invalidStock')}</p>}
          {catalog === 'failed' && <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <p role="status">{search('loadFailed')}</p>
            <button type="button" className={PAGE_ACTION_CLS} onClick={() => { void loadStaticStockData().catch(() => {}); }}>{search('reload')}</button>
          </div>}
        </div>
      </PageHeader>

      <div className={cn(ANALYZE_WIDTH, styles.entry, styles.content, 'pb-6')}>
        {/* 데스크톱은 왼쪽 인기, 오른쪽 최근 검색과 관심 통계. 모바일은 최근 검색 · 인기 · 관심 통계 순서로 쌓는다. */}
        <div className={styles.entryGrid}>
          {popularList.length > 0 && <section aria-labelledby="analyze-popular" className={styles.entryCard}>
            <div className={styles.entryHead}>
              <h3 id="analyze-popular" title={t('popularHint')}><Flame size={14} className="text-brand-ink" aria-hidden="true" />{t('popular')}</h3>
              <span>{t('popularBasis')}</span>
            </div>
            <ol className={styles.popularList}>
              {popularList.map(({ ticker, name }, index) => {
                const label = shortcutLabel(ticker, name);
                const code = krStockCode(ticker) ?? krStockCode(name) ?? ticker;
                return <li key={ticker}>
                  <Link href={analysisHref(ticker)} className={styles.popularItem}>
                    <span className={styles.popularRank}>{index + 1}</span>
                    <span className={styles.popularName}>{label}</span>
                    {code !== label && <span className={styles.popularTicker}>{code}</span>}
                  </Link>
                </li>;
              })}
            </ol>
          </section>}
          <div className={styles.entrySide}>
            {recent.length > 0 && <section aria-labelledby="analyze-recent" className={cn(styles.entryCard, styles.entryRecent)}>
              <div className={styles.entryHead}><h3 id="analyze-recent">{t('recent')}</h3></div>
              <div className={styles.historyList}>
                {recent.map(ticker => (
                  <Link key={ticker} href={analysisHref(ticker)} className={cn('service-button', styles.stockShortcut)}>
                    {shortcutLabel(ticker, ticker)}
                  </Link>
                ))}
              </div>
            </section>}
            <StockLikeStats />
          </div>
        </div>
        <AnalysisIntro examples={popularList.length === 0} />
      </div>

      <footer className={cn(ANALYZE_WIDTH, styles.footer, 'border-t py-5')}>
        <p className="mx-auto max-w-md text-center text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">{t('disclaimer')}</p>
      </footer>
    </div>
  );
}
