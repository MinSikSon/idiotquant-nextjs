import { pct, serialize, wonIn, type CalcInputs, type CalcResult, type Detail } from '@/app/(calculator)/calculator/calc';
import type { Locale } from '@/i18n/locales';
import { shareText, sharerLocale } from './text';
import type { ResultSnapshot } from './snapshot';

export function calculatorSnapshot(inputs: CalcInputs, detail: Detail, result: CalcResult, locale: Locale = sharerLocale()): ResultSnapshot {
  const t = shareText(locale);
  const won = (man: number) => wonIn(man, locale);
  const basis = shareText(locale, 'calculator')('basis', {
    method: inputs.method,
    period: shareText(locale, 'calculator')(`period${inputs.periods}`),
    tax: inputs.tax ? 'yes' : 'no',
    range: inputs.rateMode === 'range' ? 'yes' : 'no',
    min: inputs.rateMin.toFixed(1),
    max: inputs.rateMax.toFixed(1),
  });
  const snapshot: ResultSnapshot = {
    version: 1, kind: 'calculator', locale, title: t('snapCalculator'), createdAt: new Date().toISOString(),
    sourcePath: `/calculator?${serialize(inputs, detail)}`,
    summary: [{ label: t('sumMaturity'), value: won(result.final) }, { label: t('sumCumulative'), value: pct(result.cumret) }, { label: t('sumPeriod'), value: t('sumYears', { years: String(inputs.years) }) }],
    tables: [{ title: t('tblCalcResult'), columns: [t('colItem'), t('colValue')], rows: [
      [t('rTotalPrincipal'), won(result.principal)], [t('rTotalProfit'), won(result.profit)],
      [t('rCagr'), pct(result.cagr)], [t('rReal'), won(result.real)],
    ] }, { title: t('tblCalcInputs'), columns: [t('colItem'), t('colValue')], rows: [
      [t('rInitial'), won(inputs.initial)], [t('rMonthly'), won(inputs.monthly)],
      [t('rRate'), inputs.rateMode === 'range' ? `${inputs.rateMin}% ~ ${inputs.rateMax}%` : `${inputs.rate}%`],
      [t('rBasis'), basis], [t('rInflation'), `${inputs.inflation}%`],
    ] }, { title: t('tblYearly'), columns: [t('colYear'), t('colAppliedRate'), t('colPrincipal'), t('colProfit'), t('colEvalValue'), t('colCumulative')],
      rows: result.rows.filter(row => row.year > 0).map(row => [
        t('yearCell', { year: String(row.year) }), pct(row.rate ?? inputs.rate), won(row.principal), won(row.value - row.principal), won(row.value),
        pct(row.principal > 0 ? (row.value / row.principal - 1) * 100 : 0),
      ]),
    }],
    notes: [t('noteCalc1'), t('noteCalc2')],
  };
  if (detail === 'detailed') {
    const fx = String(inputs.usdChange);
    snapshot.tables.push({ title: t('tblValueMoney'), columns: [t('colBasis'), t('colAnnual'), t('colMaturityValue')], rows: [
      [t('vKrw'), `${inputs.inflation}%`, won(result.valueComparison.krw)],
      [t('vUsd'), t('asmFx', { fx }), won(result.valueComparison.usd)],
      [t('vGold'), t('asmGold', { gold: String(inputs.goldChange), fx }), won(result.valueComparison.gold)],
      [t('vKrwM2'), `${inputs.krwM2Growth}%`, won(result.moneySupplyComparison.krw)],
      [t('vUsdM2'), t('asmUsdM2', { m2: String(inputs.usdM2Growth), fx }), won(result.moneySupplyComparison.usd)],
    ] });
  }
  if (inputs.target > 0) {
    const first = result.rows.find(row => row.value >= inputs.target);
    snapshot.tables.push({ title: t('tblGoal'), columns: [t('colItem'), t('colValue')], rows: [
      [t('rTarget'), won(inputs.target)],
      [t('rAchieved'), `${Math.max(0, result.final / inputs.target * 100).toFixed(1)}%`],
      [t('rRemaining'), won(Math.max(0, inputs.target - result.final))],
      [t('rFirstReach'), first ? (first.year === 0 ? t('goalInitial') : t('goalYear', { year: String(first.year) })) : t('goalMiss', { years: String(inputs.years) })],
    ] });
  }
  return snapshot;
}
