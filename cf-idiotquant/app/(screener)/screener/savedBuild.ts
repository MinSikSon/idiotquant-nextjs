import { readDiscoveryCode } from './discovery';

/** 투자 빌드에서 보는 시장. both 는 국내·미국을 함께 센다. */
export type MarketView = 'KR' | 'US' | 'both';
export type SavedScreenerBuild = { code: string; view: MarketView };

const VIEWS: readonly MarketView[] = ['KR', 'US', 'both'];

/** 계정에 저장할(또는 저장된) 빌드를 읽는다. 공유 링크와 같은 빌드 코드와 보던 시장이 맞아야 한다. */
export function readSavedScreenerBuild(value: unknown): SavedScreenerBuild | null {
    const input = value as { code?: unknown; view?: unknown } | null;
    if (typeof input?.code !== 'string' || !readDiscoveryCode(input.code)) return null;
    if (!VIEWS.includes(input.view as MarketView)) return null;
    return { code: input.code, view: input.view as MarketView };
}
