'use client';

import { Flame } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { PageHeader, PAGE_ACTION_CLS, PAGE_WIDTH } from '@/components/pageHeader';
import SearchAutocomplete from '@/components/searchAutoComplete';
import StockLikeStats from '@/components/stockLikeStats';
import { selectKrMarketHistory } from '@/lib/features/searchHistory/searchHistorySlice';
import { reqGetSearchLog, selectPopularStocks } from '@/lib/features/searchLog/searchLogSlice';
import { useAppDispatch, useAppSelector } from '@/lib/hooks';
import { analysisHref } from '@/lib/investmentFlow';
import { cn } from '@/lib/utils';
import { krStockCode, krStockDisplayName } from '@/lib/utils/krStockNames';
import { loadStaticStockData, type StaticStockData } from '@/lib/utils/stockSearchData';
import { resolveStockSearchInput } from '@/lib/utils/stockSearchInput';
import { useUsStockDirectory, usStockDisplayName } from '@/lib/utils/usStockNames';
import styles from '../analyze.module.css';
import AnalysisIntro from './AnalysisIntro';

const ANALYZE_WIDTH = cn(PAGE_WIDTH.data, styles.container);
const EMPTY_TICKERS: string[] = [];

export default function AnalyzeSearchEntry() {
  const t = useTranslations('analysis');
  const search = useTranslations('search');
  const locale = useLocale();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const recentStocks = useAppSelector(selectKrMarketHistory);
  const popularStocks = useAppSelector(selectPopularStocks);
  const usDirectory = useUsStockDirectory();
  const [catalog, setCatalog] = useState<StaticStockData | 'failed'>();
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [invalid, setInvalid] = useState(false);
  const data = catalog === 'failed' ? undefined : catalog;
  const stockNames = useMemo(() => data && [...data.krStocks, ...data.usStocks], [data]);

  useEffect(() => { void dispatch(reqGetSearchLog('10')); }, [dispatch]);

  useEffect(() => {
    let active = true;
    loadStaticStockData().then(result => { if (active) setCatalog(result); })
      .catch(() => { if (active) setCatalog('failed'); });
    return () => { active = false; };
  }, [loadAttempt]);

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

  return (
    <div id="analyze-page" className={styles.page}>
      <PageHeader title={t('search')} className={styles.header} containerClassName={ANALYZE_WIDTH} share={{ path: '/analyze' }} mobileCompact>
        <div data-analyze-search role="search" aria-label={search('title')} className={cn(ANALYZE_WIDTH, styles.searchRow, styles.searchField)}>
          <SearchAutocomplete validCorpNameArray={data?.allTickers ?? EMPTY_TICKERS} stockNames={stockNames}
            onSearchButton={select} onQueryChange={() => setInvalid(false)} loading={catalog === undefined}
            placeHolder={search('analyzePlaceholder')} />
          {invalid && <p role="alert" className="mt-2 text-sm">{t('invalidStock')}</p>}
          {catalog === 'failed' && <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <p role="status">{search('loadFailed')}</p>
            <button type="button" className={PAGE_ACTION_CLS} onClick={() => {
              setCatalog(undefined);
              setLoadAttempt(attempt => attempt + 1);
            }}>{search('reload')}</button>
          </div>}
        </div>
      </PageHeader>

      <div className={cn(ANALYZE_WIDTH, styles.content, 'pb-6')}>
        {(popularStocks.length > 0 || recentStocks.length > 0) && <div className="mb-4 space-y-2">
          {popularStocks.length > 0 && <div className="flex items-center gap-3">
            <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold" title={t('popularHint')}>
              <Flame size={14} className="text-brand-ink" aria-hidden="true" />{t('popular')}
            </span>
            <div className={cn(styles.historyList, 'min-w-0')}>
              {popularStocks.slice(0, 8).map(({ ticker, name }, index) => (
                <Link key={ticker} href={analysisHref(ticker)} className={cn('service-button', styles.stockShortcut)}>
                  <span className={cn(styles.rank, 'flex size-4 shrink-0 items-center justify-center rounded-full')}>{index + 1}</span>
                  {shortcutLabel(ticker, name)}
                </Link>
              ))}
            </div>
          </div>}
          {recentStocks.length > 0 && <div className="flex items-center gap-3">
            <span className="shrink-0 text-sm font-semibold">{t('recent')}</span>
            <div className={cn(styles.historyList, 'min-w-0')}>
              {recentStocks.slice(-8).reverse().map((ticker, index) => (
                <Link key={`${ticker}:${index}`} href={analysisHref(ticker)} className={cn('service-button', styles.stockShortcut)}>
                  {shortcutLabel(ticker, ticker)}
                </Link>
              ))}
            </div>
          </div>}
        </div>}
        <StockLikeStats />
        <AnalysisIntro />
      </div>

      <footer className={cn(ANALYZE_WIDTH, styles.footer, 'border-t py-5')}>
        <p className="mx-auto max-w-md text-center text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">{t('disclaimer')}</p>
      </footer>
    </div>
  );
}
