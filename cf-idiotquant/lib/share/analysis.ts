import { buildKrBars, buildUsBars } from '@/app/(search)/search/components/financialBarsData';
import { technicalSummary, type PriceBar } from '@/lib/research/technical';
import { valuationModels } from '@/lib/utils/valuationModels';
import { financialFreshness, financialSourceLabel, analysisFinancialPeriods } from '@/lib/utils/financialFreshness';
import type { Locale } from '@/i18n/locales';
import { shareNumber } from './builders';
import { financialText, shareText, sharerLocale } from './text';
import type { ResultSnapshot } from './snapshot';

type AnalysisValues = { per: number; pbr: number; eps: number; bps: number; curPrice: number };
export function analysisSnapshot({ title, sourcePath, market, values, ncav, roe, data, bars, includeDetails, verdict, locale = sharerLocale() }: {
  title: string; sourcePath: string; market: 'KR' | 'US'; values: AnalysisValues;
  ncav: number | null; roe: number | null; data: any; bars: PriceBar[]; includeDetails: boolean;
  verdict: { lead: string; checks: { label: string; criterion: string; value: string; ok: boolean }[] } | null;
  locale?: Locale;
}): ResultSnapshot {
  const t = shareText(locale);
  const fresh = shareText(locale, 'shareFreshness');
  const label = financialText(locale);
  const times = t('unitTimes');
  const currency = market === 'US' ? '$' : '₩';
  const snapshot: ResultSnapshot = {
    version: 1, kind: 'analyze', locale, title: t('snapAnalysis', { name: title }), sourcePath, createdAt: new Date().toISOString(),
    summary: [{ label: t('sumMarket'), value: t(market === 'US' ? 'sumUs' : 'sumKr') }, { label: t('sumPrice'), value: shareNumber(values.curPrice, '', currency) }],
    tables: [{ title: t('tblMetrics'), columns: [t('colMetric'), t('colValue')], rows: [
      ['PER', shareNumber(values.per, times)], ['PBR', shareNumber(values.pbr, times)],
      ['ROE', shareNumber(roe, '%')], [t('colNcav'), shareNumber(ncav, times)],
      ['EPS', shareNumber(values.eps, '', currency)], ['BPS', shareNumber(values.bps, '', currency)],
    ] }],
    notes: [t('noteLiveAnalysis'), t('noteModel')],
  };
  const source = market === 'US' ? financialSourceLabel(data?.finnhubData?.source, fresh) : '';
  if (source) snapshot.notes.push(t('noteFinSource', { source }));
  const freshness = financialFreshness(analysisFinancialPeriods(data, market, fresh), undefined, fresh);
  snapshot.notes.push(t('noteFinBasis', { periods: freshness.periods || t('unconfirmed'), message: freshness.message || freshness.label }));
  if (verdict) {
    snapshot.notes.push(verdict.lead);
    snapshot.tables.push({ title: t('tblVerdict'), columns: [t('colMetric'), t('colCriterion'), t('colQueried'), t('colMet')], rows: verdict.checks.map(check => [check.label, check.criterion, check.value, t(check.ok ? 'met' : 'unmet')]) });
  }
  if (bars.length) {
    snapshot.tables.push({ title: t('tblPrices'), columns: [t('colTradeDate'), t('colClose'), t('colVolume')], rows: bars.map(bar => [bar.date, shareNumber(bar.close, '', currency), shareNumber(bar.volume)]) });
    const tech = technicalSummary(bars);
    snapshot.tables.push({ title: t('tblMomentum'), columns: [t('colMetric'), t('colValue')], rows: [
      [t('mom20'), shareNumber(tech.momentum20, '%')], [t('mom60'), shareNumber(tech.momentum60, '%')],
      [t('rsi14'), shareNumber(tech.rsi14)], [t('sma20'), shareNumber(tech.sma20, '', currency)],
      [t('sma60'), shareNumber(tech.sma60, '', currency)], [t('volRatio'), shareNumber(tech.volumeRatio, times)],
    ] });
  }
  if (includeDetails) {
    for (const { result } of valuationModels(data, market === 'US')) {
      const modelTitle = label(result.title);
      snapshot.tables.push({ title: modelTitle, columns: [t('colAssumption'), t('colEvalPrice'), t('colVsBase')], rows: result.rows.map(row => [String(row.multiplier), shareNumber(row.targetPrice, '', currency), shareNumber(row.returnPct, '%')]) });
      snapshot.notes.push(`${modelTitle}: ${label(result.footerNotice)}`);
    }
    const finance = market === 'US' ? buildUsBars(data.finnhubData?.data ?? []) : buildKrBars(data.kiBS, data.kiIS);
    for (const model of [finance.bs, finance.is]) {
      if (!model?.periods.length) continue;
      snapshot.tables.push({
        title: `${label(model.title)} · ${market === 'US' ? 'USD' : t('unitEok')}`,
        columns: [t('colAccount'), ...model.periods],
        rows: model.groups.flatMap(group => group.items.map(item => [label(item.label), ...item.values.map(value => shareNumber(value))])),
      });
    }
  }
  return snapshot;
}
