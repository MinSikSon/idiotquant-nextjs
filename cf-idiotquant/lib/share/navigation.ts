import { snapshotStockName } from './presentation';
import type { ResultSnapshot } from './snapshot';
import { shareText, type ShareT } from './text';

export const SHARE_SERVICE_PAGES = [
  {
    kind: 'screener',
    href: '/screener',
    labelKey: 'navScreenerLabel',
    descriptionKey: 'navScreenerDesc',
  },
  {
    kind: 'analyze',
    href: '/analyze',
    labelKey: 'navAnalyzeLabel',
    descriptionKey: 'navAnalyzeDesc',
  },
  {
    kind: 'calculator',
    href: '/calculator',
    labelKey: 'navCalculatorLabel',
    descriptionKey: 'navCalculatorDesc',
  },
] as const;

export function analysisSubject(snapshot: ResultSnapshot): string {
  const suffix = shareText(snapshot.locale ?? 'ko')('snapAnalysisSuffix');
  return snapshot.title.endsWith(suffix) ? snapshot.title.slice(0, -suffix.length) : snapshot.title;
}

export function shareServiceTarget(snapshot: ResultSnapshot, t: ShareT = shareText('ko')) {
  const copy = {
    screener: {
      title: t('targetScreenerTitle'),
      label: t('targetScreenerLabel'),
      description: t('targetScreenerDesc'),
    },
    compare: {
      title: t('targetCompareTitle'),
      label: t('targetCompareLabel'),
      description: t('targetCompareDesc'),
    },
    analyze: {
      title: t('targetAnalyzeTitle', { name: analysisSubject(snapshot) }),
      label: t('targetAnalyzeLabel'),
      description: t('targetAnalyzeDesc'),
    },
    calculator: {
      title: t('targetCalculatorTitle'),
      label: t('targetCalculatorLabel'),
      description: t('targetCalculatorDesc'),
    },
  }[snapshot.kind];
  return { ...copy, href: snapshot.sourcePath };
}

export function sharedStockAnalysisHref(value: string): string {
  const { name, code } = snapshotStockName(value);
  const ticker = (code.split(' · ')[0] || name).trim();
  return ticker ? `/analyze?ticker=${encodeURIComponent(ticker)}` : '/analyze';
}
