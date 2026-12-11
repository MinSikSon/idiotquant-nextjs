'use client';

import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { krStockCode, krStockDisplayName } from '@/lib/utils/krStockNames';
import { useUsStockDirectory, usStockDisplayName } from '@/lib/utils/usStockNames';
import { ChevronDown } from 'lucide-react';
import styles from '../analyze.module.css';

const examples = [
  ['005930', '삼성전자'], ['000660', 'SK하이닉스'], ['035420', 'NAVER'], // i18n-ignore 예시 종목 원문명, 표시는 krStockDisplayName
  ['AAPL', 'AAPL'], ['NVDA', 'NVDA'], ['MSFT', 'MSFT'],
];
const models = ["NCAV", "PBR", "SRIM", "DCF", "PER", "PEG"] as const;

/** examples 는 인기 종목을 불러오지 못했을 때만 켠다. 둘 다 보이면 같은 종목이 두 번 나온다. */
export default function AnalysisIntro({ examples: showExamples }: { examples: boolean }) {
  const t = useTranslations("analysisIntro");
  const valuation = useTranslations("valuation");
  const locale = useLocale();
  const usDirectory = useUsStockDirectory();
  return (
    <section aria-label={t("section")}>
      {showExamples && <div className={styles.quickSearches}>
        <span>{t("examples")}</span>
        {examples.map(([ticker, name]) => {
          const displayName = krStockCode(ticker) ? krStockDisplayName(ticker, name, locale)
            : usStockDisplayName(usDirectory?.get(ticker), name, locale);
          return <Link key={ticker} className={`service-button ${styles.stockShortcut}`} href={`/analyze?ticker=${ticker}`}>
            {displayName}{locale !== "ko" && displayName !== ticker && ` · ${ticker}`}
          </Link>;
        })}
      </div>}
      <details className={styles.methods}>
        <summary>{t("method")}<ChevronDown size={15} aria-hidden="true" /></summary>
        <div className={styles.models}>
          {models.map(name => (
            <article key={name} className={styles.model}>
              <h3>{name === 'SRIM' ? 'S-RIM' : name}</h3>
              <p>{valuation(`${name}Detail`)}</p><p className={styles.caution}>{valuation(`${name}Caution`)}</p>
            </article>
          ))}
        </div>
      </details>
    </section>
  );
}
