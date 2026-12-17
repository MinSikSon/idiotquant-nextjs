import { krStockEnglishName, krStockJapaneseName } from './krStockNames.ts';
import type { StockSearchName } from './stockSuggestions.ts';

export interface StaticStockData {
  allTickers: string[];
  krTickers: string[];
  usTickers: string[];
  usStocks: StockSearchName[];
  krStocks: StockSearchName[];
  corpCodeJson: Record<string, { stock_code: string }>;
  hasSearchOverrides: boolean;
}

type StockOverride = { country?: string; ticker?: string; name?: string };

export function buildStockDirectory(
  usNames: StockSearchName[],
  corpCodes: string[],
  corpNames: string[],
  corpCodeJson: StaticStockData['corpCodeJson'],
  overrides: StockOverride[] = [],
): StaticStockData {
  // override 항목: KR은 코드+이름 모두, US는 코드만 추가 (검색 유효성 검사 + 자동완성 확장)
  const overrideEntries: string[] = overrides.flatMap((o) =>
    o.country === 'KR' ? [o.ticker, o.name].filter((value): value is string => !!value) : [o.ticker].filter((value): value is string => !!value)
  );
  const usStocks = [...usNames];
  // 같은 티커의 관리자 이름도 검색 별칭으로 남긴다.
  for (const entry of overrides) {
    if (entry.country === 'US' && entry.ticker && entry.name) {
      usStocks.push({ symbol: entry.ticker.toUpperCase(), name: entry.name });
    }
  }
  const krOverrides = overrides.filter((entry) => entry.country === 'KR');
  const listedNames = new Set(corpNames);
  const krNames = new Map<string, string>();
  for (const [name, { stock_code }] of Object.entries(corpCodeJson)) {
    if (listedNames.has(name) && !krNames.has(stock_code)) krNames.set(stock_code, name);
  }
  for (const { ticker, name } of krOverrides) {
    if (ticker && name) krNames.set(ticker, name);
  }
  const krStocks: StockSearchName[] = [...new Set([...corpCodes, ...krNames.keys()])].map(symbol => ({
    symbol,
    market: 'KR',
    koreanName: krNames.get(symbol),
    japaneseName: krStockJapaneseName(symbol),
    name: krStockEnglishName(symbol) ?? krNames.get(symbol) ?? symbol,
  }));
  return {
    hasSearchOverrides: overrides.length > 0,
    krTickers: [...new Set([...corpCodes, ...corpNames, ...krOverrides.flatMap((entry) => [entry.ticker, entry.name].filter((value): value is string => !!value))])],
    usTickers: [...new Set(usStocks.map(stock => stock.symbol))],
    allTickers: [...new Set([
      ...usStocks.map(stock => stock.symbol),
      ...corpCodes, ...corpNames,
      ...overrideEntries,
    ])],
    usStocks,
    krStocks,
    corpCodeJson,
  };
}
