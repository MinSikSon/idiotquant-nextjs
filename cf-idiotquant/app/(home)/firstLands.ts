import { PROGRESSION_RECIPE, applyDiscovery, discoveryCode, readDiscoveryCode, recipePoints, withStar, type DiscoveryRecipe } from '@/app/(screener)/screener/discovery';
import { fetchSavedScreenerBuild, progressKey, readSavedScreenerBuild } from '@/app/(screener)/screener/savedBuild';

export const FIRST_LANDS = ['pbr.1', 'per.1', 'profit.1', 'clean.1'] as const;
export type FirstLand = typeof FIRST_LANDS[number];
export type OwnMap = { country: 'KR' | 'US'; recipe: DiscoveryRecipe };
export type FirstLandCounts = Record<string, number>;
export const LANDS_TO_PICK = 3;

export const firstMap = (lands: readonly FirstLand[]): OwnMap => ({ country: 'KR', recipe: withStar(PROGRESSION_RECIPE, new Set(lands)) });
export const mapCode = ({ country, recipe }: OwnMap) => discoveryCode(country, recipe);

export function countFirstLands(rows: Record<string, unknown>[]): FirstLandCounts {
    const choices = FIRST_LANDS.reduce<FirstLand[][]>((sets, land) => [...sets, ...sets.map(set => [...set, land])], [[]]);
    return Object.fromEntries(choices.filter(lands => lands.length <= LANDS_TO_PICK).map(firstMap)
        .map(map => [mapCode(map), applyDiscovery(rows, map.country, map.recipe).length]));
}

export const loadFirstLandCounts = (signal: AbortSignal): Promise<FirstLandCounts> => fetch('/api/public/first-lands', { signal }).then(response => {
    if (!response.ok) throw new Error(`First land counts failed: ${response.status}`);
    return response.json();
});

const progressKeys = (accountId: string | undefined) => accountId ? [progressKey(accountId, false), progressKey(accountId, true)] : [progressKey(undefined, true)];

export function readOwnMap(stored: unknown): OwnMap | null {
    const saved = readSavedScreenerBuild(stored), map = saved && readDiscoveryCode(saved.code);
    return map?.recipe.progression && recipePoints(map.recipe) > 0 ? map : null;
}

function readStoredMap(key: string) {
    try { return readOwnMap(JSON.parse(localStorage.getItem(key) ?? 'null')); }
    catch { return null; }
}

export const loadOwnMap = (accountId: string | undefined) => async (signal: AbortSignal): Promise<OwnMap | null> => {
    for (const key of progressKeys(accountId)) {
        const map = readStoredMap(key);
        if (map) return map;
    }
    return accountId ? readOwnMap((await fetchSavedScreenerBuild(signal))?.build) : null;
};

export function keepFirstMap(accountId: string | undefined, map: OwnMap) {
    for (const key of progressKeys(accountId)) if (!readStoredMap(key)) {
        try { localStorage.setItem(key, JSON.stringify({ code: mapCode(map), view: map.country, base: null })); } catch {}
    }
}
