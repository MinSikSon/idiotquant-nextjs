import type { ValuationSnapshot } from '@/lib/utils/newsletterValuation';

export interface TrendPoint { end: string; price: number | null; fair: number | null }
export type TrendHeadline = 'allBelow' | 'allAbove' | 'mixed';

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

export function priceFairTrend(quarters: { end: string; snapshot?: ValuationSnapshot }[], now: { price: number; fair: number }) {
  const points: TrendPoint[] = quarters.map(({ end, snapshot }) => {
    const targets = snapshot?.models.flatMap(model =>
      model.targetPrice !== null && Number.isFinite(model.targetPrice) && model.targetPrice > 0 ? [model.targetPrice] : []) ?? [];
    return { end, price: snapshot?.price ?? null, fair: targets.length ? median(targets) : null };
  });
  if (points.length) points[points.length - 1] = { ...points[points.length - 1], price: now.price, fair: now.fair };

  const compared = points.filter(point => point.price !== null && point.fair !== null);
  const below = compared.filter(point => point.price! < point.fair!).length;
  const headline: TrendHeadline = below === compared.length ? 'allBelow' : below === 0 ? 'allAbove' : 'mixed';
  return { points, compared: compared.length, below, headline };
}
