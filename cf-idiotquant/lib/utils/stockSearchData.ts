import type { StaticStockData } from './stockSearchDirectory';
import type { StockSearchName } from './stockSuggestions';

export type { StaticStockData } from './stockSearchDirectory';

let usNamesPromise: Promise<StockSearchName[]> | undefined;

export function loadUsStockNames(): Promise<StockSearchName[]> {
  return usNamesPromise ??= Promise.all([
    import('@/public/data/usStockSymbols/nasdaq_full_tickers.json'),
    import('@/public/data/usStockSymbols/nyse_full_tickers.json'),
    import('@/public/data/usStockSymbols/amex_full_tickers.json'),
  ]).then(lists => lists.flatMap(list => list.default)).catch(error => {
    usNamesPromise = undefined;
    throw error;
  });
}

let cachedStaticData: StaticStockData | null = null;
let staticDataPromise: Promise<StaticStockData> | null = null;
let loadFailed = false;
const listeners = new Set<() => void>();

export function getStockDirectory(): StaticStockData | "failed" | undefined {
  return cachedStaticData ?? (loadFailed ? "failed" : undefined);
}

export function subscribeToStockDirectory(listener: () => void) {
  listeners.add(listener);
  void loadStaticStockData().catch(() => {});
  return () => { listeners.delete(listener); };
}

export const loadStaticStockData = (): Promise<StaticStockData> => {
  if (cachedStaticData) return Promise.resolve(cachedStaticData);
  if (staticDataPromise) return staticDataPromise;

  loadFailed = false;
  staticDataPromise = Promise.all([
    import('./stockSearchDirectory'),
    loadUsStockNames(),
    import('@/public/data/validCorpCodeArray.json'),
    import('@/public/data/validCorpNameArray.json'),
    import('@/public/data/validCorpCode.json'),
    fetch('/api/proxy/ticker-map?source=overrides&country=all&limit=500')
      .then(r => r.json())
      .catch(() => ({ success: false, data: [] })),
  ]).then(([{ buildStockDirectory }, usNames, corpCode, corpName, corpCodeData, overrides]) => {
    cachedStaticData = buildStockDirectory(usNames, corpCode.default, corpName.default, corpCodeData.default, overrides.data ?? []);
    for (const listener of listeners) listener();
    return cachedStaticData;
  }).catch(error => {
    staticDataPromise = null;
    loadFailed = true;
    for (const listener of listeners) listener();
    throw error;
  });

  for (const listener of listeners) listener();
  return staticDataPromise;
};

