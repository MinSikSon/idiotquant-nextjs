import { discoveryPoints, readDiscoveryCode, type DiscoveryRecipe } from './discovery';

export type MarketView = 'KR' | 'US' | 'both';
export type SavedScreenerBuild = { code: string; view: MarketView };

const VIEWS: readonly MarketView[] = ['KR', 'US', 'both'];

export function readSavedScreenerBuild(value: unknown): SavedScreenerBuild | null {
    const input = value as { code?: unknown; view?: unknown } | null;
    if (typeof input?.code !== 'string' || !readDiscoveryCode(input.code)) return null;
    if (!VIEWS.includes(input.view as MarketView)) return null;
    return { code: input.code, view: input.view as MarketView };
}

export function shouldRestoreSavedBuild(draft: DiscoveryRecipe, saved: DiscoveryRecipe) {
    return !discoveryPoints(draft.build) && (!!discoveryPoints(saved.build) || !!saved.strategy);
}
