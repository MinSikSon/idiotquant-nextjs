import { discoveryCode, readDiscoveryCode, switchedRecipe } from './discovery';

export type MarketView = 'KR' | 'US' | 'both';
export type SavedScreenerBuild = { code: string; view: MarketView };
export const SCREENER_BUILD_GENERATION = 'v4';

const VIEWS: readonly MarketView[] = ['KR', 'US', 'both'];
const STORAGE_PREFIX = `${SCREENER_BUILD_GENERATION}:`;

export function readSavedScreenerBuild(value: unknown): SavedScreenerBuild | null {
    const input = value as { code?: unknown; view?: unknown } | null;
    if (typeof input?.code !== 'string') return null;
    const read = readDiscoveryCode(input.code);
    if (!read || !VIEWS.includes(input.view as MarketView)) return null;
    return { code: discoveryCode(read.country, read.recipe), view: input.view as MarketView };
}

export function readOwnScreenerBuild(value: unknown, sharedCode: string | null): SavedScreenerBuild | null {
    const saved = readSavedScreenerBuild(value);
    const shared = readDiscoveryCode(sharedCode);
    return saved && shared?.recipe.progression && saved.code === discoveryCode(shared.country, switchedRecipe(shared.recipe)) ? saved : null;
}

export const fetchSavedScreenerBuild = (signal: AbortSignal) => fetch('/api/user/screener-build', { signal })
    .then(response => response.ok ? response.json() as Promise<{ build: SavedScreenerBuild | null }> : null);

export function storedScreenerBuildCode(build: SavedScreenerBuild) {
    return `${STORAGE_PREFIX}${build.code}`;
}

export function readStoredScreenerBuild(value: unknown): SavedScreenerBuild | null {
    const input = value as { code?: unknown; view?: unknown } | null;
    if (typeof input?.code !== 'string' || !input.code.startsWith(STORAGE_PREFIX)) return null;
    return readSavedScreenerBuild({ code: input.code.slice(STORAGE_PREFIX.length), view: input.view });
}

export const readMailedBuildCode = (code: string) =>
    readDiscoveryCode(code.startsWith(STORAGE_PREFIX) ? code.slice(STORAGE_PREFIX.length) : code);

export function readScreenerBuildSubmission(value: unknown): SavedScreenerBuild | null {
    const input = value as { generation?: unknown } | null;
    return input?.generation === SCREENER_BUILD_GENERATION ? readSavedScreenerBuild(value) : null;
}

export type SaveState = 'saving' | 'saved' | 'unchanged';

export function saveStateOf(progress: 'saving' | 'saved' | undefined, saved: SavedScreenerBuild | null, draft: SavedScreenerBuild): SaveState | undefined {
    if (progress === 'saving') return progress;
    return saved?.code === draft.code && saved.view === draft.view ? progress ?? 'unchanged' : undefined;
}
