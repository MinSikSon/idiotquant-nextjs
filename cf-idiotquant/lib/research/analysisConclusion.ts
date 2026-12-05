// 모형별 기본 적정가를 한 장의 결론으로 묶는다. 자산 모형과 이익 모형이 현재가를 어떻게 보는지가 결론 문장을 정한다.
const ASSET_MODELS = new Set(['NCAV', 'PBR']);

export type Stance = 'bothCheap' | 'earningCheap' | 'assetCheap' | 'bothExpensive';
export interface ModelGap { type: string; gap: number }
export interface Conclusion {
  price: number;
  low: number;
  high: number;
  median: number;
  upside: number;
  above: ModelGap[];
  below: ModelGap[];
  stance: Stance | null;
}

const middle = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
};

export function analysisConclusion(models: { type: string; targetPrice: number | null }[], price: number): Conclusion | null {
  if (!Number.isFinite(price) || price <= 0) return null;
  const estimates = models.filter((model): model is { type: string; targetPrice: number } =>
    model.targetPrice !== null && Number.isFinite(model.targetPrice) && model.targetPrice > 0);
  if (estimates.length < 2) return null;

  const targets = estimates.map(model => model.targetPrice);
  const median = middle(targets);
  const gaps = estimates.map(model => ({ type: model.type, gap: (model.targetPrice / price - 1) * 100 }));
  const cheap = (asset: boolean) => {
    const group = estimates.filter(model => ASSET_MODELS.has(model.type) === asset).map(model => model.targetPrice);
    return group.length ? middle(group) > price : null;
  };
  const asset = cheap(true);
  const earning = cheap(false);
  const stance: Stance | null = asset === null || earning === null ? null
    : asset && earning ? 'bothCheap' : earning ? 'earningCheap' : asset ? 'assetCheap' : 'bothExpensive';

  return {
    price,
    low: Math.min(...targets),
    high: Math.max(...targets),
    median,
    upside: (median / price - 1) * 100,
    above: gaps.filter(model => model.gap > 0).sort((a, b) => a.gap - b.gap),
    below: gaps.filter(model => model.gap <= 0).sort((a, b) => b.gap - a.gap),
    stance,
  };
}
