import { calculateKrDCF, calculateKrSRIM, calculateUsDCF, calculateUsSRIM, type ValuationResult } from '@/lib/utils/financeCalc';
import { valuationModels } from '@/lib/utils/valuationModels';
import { valuationSummary } from '@/lib/utils/valuationSummary';
import { analysisConclusion, type Conclusion } from './analysisConclusion';

export interface Assumptions { ke: number; wacc: number; growth: number }

export const defaultAssumptions = (isUs: boolean): Assumptions =>
  isUs ? { ke: 7.5, wacc: 9, growth: 2 } : { ke: 7.5, wacc: 10, growth: 1.5 };

const middleTarget = (result: ValuationResult | string | null | undefined) => {
  const target = result && typeof result !== 'string' ? result.rows[1]?.targetPrice : null;
  return target !== null && target !== undefined && Number.isFinite(target) && target > 0 ? target : null;
};

export function assumedTargets(data: any, isUs: boolean, { ke, wacc, growth }: Assumptions) {
  if (isUs) {
    if (!data?.finnhubData || !data?.usDetail) return { SRIM: null, DCF: null };
    return {
      SRIM: middleTarget(calculateUsSRIM(data.finnhubData, data.usDetail, ke)),
      DCF: middleTarget(calculateUsDCF(data.finnhubData, data.usDetail, wacc, growth)),
    };
  }
  return {
    SRIM: data?.kiBS && data?.kiIS && data?.kiChart ? middleTarget(calculateKrSRIM(data.kiBS, data.kiIS, data.kiChart, ke)) : null,
    DCF: data?.kiCF && data?.kiChart ? middleTarget(calculateKrDCF(data.kiCF, data.kiChart, wacc, growth)) : null,
  };
}

export function assumedConclusion(data: any, isUs: boolean, price: number, assumptions: Assumptions): {
  conclusion: Conclusion | null; targets: Record<'SRIM' | 'DCF', number | null>;
} {
  const targets = assumedTargets(data, isUs, assumptions);
  const models = valuationSummary(valuationModels(data, isUs)).map(model =>
    model.type === 'SRIM' || model.type === 'DCF' ? { type: model.type, targetPrice: targets[model.type] } : model);
  return { conclusion: analysisConclusion(models, price), targets };
}
