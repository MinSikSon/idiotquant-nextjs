import { snapshotStockName } from './presentation';
import type { ResultSnapshot } from './snapshot';
import { shareText, type ShareT } from './text';

/** `labelKey`·`descriptionKey` 는 `share` 사전의 키 — 화면이 자기 언어로 읽는다. */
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

/** 스냅샷 제목 "{이름} 분석 결과" 에서 종목 이름만 꺼낸다. 접미사는 만든 사람의 언어를 따른다. */
export function analysisSubject(snapshot: ResultSnapshot): string {
  const suffix = shareText(snapshot.locale ?? 'ko')('snapAnalysisSuffix');
  return snapshot.title.endsWith(suffix) ? snapshot.title.slice(0, -suffix.length) : snapshot.title;
}

/** `t` 는 화면(받는 사람)의 언어, 종목 이름은 스냅샷에서 온다. */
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
