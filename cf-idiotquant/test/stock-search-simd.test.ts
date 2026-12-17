import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { balanceStockOptions, buildBalanceStockMaster } from '../lib/utils/balanceStockMaster.ts';
import { buildStockDirectory } from '../lib/utils/stockSearchDirectory.ts';
import { decodeBalanceSimdStockSearch, decodeSimdStockSearch, isBalanceStockOption, type SimdExports } from '../lib/utils/stockSearchSimd/index.ts';
import { buildStockSearchIndex, findStockSuggestions } from '../lib/utils/stockSuggestions.ts';

test('빌드한 SIMD 인덱스는 자동완성 순위와 회사명 정확 일치 선택을 유지한다', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'stock-search-index-'));
    try {
        execFileSync(process.execPath, [
            fileURLToPath(new URL('../scripts/generate-stock-search.mjs', import.meta.url)), folder,
        ]);
        const wasm = readFileSync(join(folder, 'stock-search-v1.wasm'));
        const { instance } = await WebAssembly.instantiate(Uint8Array.from(wasm));
        const indexBytes = gunzipSync(Uint8Array.from(readFileSync(join(folder, 'stock-search-v1.bin.gz'))));
        const search = decodeSimdStockSearch(instance.exports as SimdExports, Uint8Array.from(indexBytes).buffer);

        const data = new URL('../public/data/', import.meta.url);
        const json = (name: string) => JSON.parse(readFileSync(new URL(name, data), 'utf8'));
        const us = ['nasdaq', 'nyse', 'amex'].flatMap(exchange => json(`usStockSymbols/${exchange}_full_tickers.json`));
        const directory = buildStockDirectory(us, json('validCorpCodeArray.json'), json('validCorpNameArray.json'), json('validCorpCode.json'));
        const index = buildStockSearchIndex(directory.allTickers, [...directory.krStocks, ...directory.usStocks]);
        const aliasTickers = new Map<string, Set<string>>();
        for (const { text, aliases } of index) {
            for (const { lower } of aliases) {
                const tickers = aliasTickers.get(lower) ?? new Set<string>();
                tickers.add(text);
                aliasTickers.set(lower, tickers);
            }
        }
        const examples = ['', 'A', 'AP', 'Apple', '  AAPL ', 'alphabet', '엔비디아', 'ㅇㅂㄷㅇ', '삼성전ㅈ', '삼성전자', 'サムスン電子', '없는종목'];
        for (const [alias, tickers] of aliasTickers) {
            if (tickers.size > 1) examples.push(alias);
        }
        for (const query of examples) {
            const tickers = aliasTickers.get(query.trim().toLowerCase());
            const exactTicker = tickers?.size === 1 ? tickers.values().next().value : undefined;
            assert.deepEqual(search(query), { suggestions: findStockSuggestions(index, query), exactTicker }, query);
        }
        assert.equal(search('Apple').exactTicker, 'AAPL');

        const exchanges = ['nasdaq', 'nyse', 'amex'].map(exchange => json(`usStockSymbols/${exchange}_tickers.json`));
        for (const market of ['KR', 'US'] as const) {
            const { instance } = await WebAssembly.instantiate(Uint8Array.from(wasm));
            const bytes = gunzipSync(Uint8Array.from(readFileSync(join(folder, `balance-stock-search-${market.toLowerCase()}-v1.bin.gz`))));
            const search = decodeBalanceSimdStockSearch(instance.exports as SimdExports, Uint8Array.from(bytes).buffer);
            const options = balanceStockOptions(buildBalanceStockMaster(market, json('validCorpCode.json'), exchanges));
            const allowed = new Set(options);
            const names = (market === 'KR' ? directory.krStocks : directory.usStocks).filter(stock => allowed.has(stock.symbol));
            const index = buildStockSearchIndex(options, names);
            assert.equal(search.order.length, options.length);
            for (const option of options) assert.ok(isBalanceStockOption(options, search.order, option));
            assert.equal(isBalanceStockOption(options, search.order, '없는종목'), false);
            const queries = ['', '삼', '삼성전ㅈ', 'ㅅㅅ', '005930', 'A', 'AP', 'Apple', 'aapl', 'ㅇㅂㄷㅇ', '없는종목',
                ...options.filter((_, position) => position % 97 === 0)];
            for (const query of queries) {
                const matches = index.filter(item => item.aliases.some(alias => alias.lower === query.trim().toLowerCase()));
                const result = search(query);
                assert.deepEqual(result, {
                    suggestions: findStockSuggestions(index, query),
                    exactTicker: matches.length === 1 ? matches[0].text : undefined,
                }, `${market}: ${query}`);
                assert.ok(result.suggestions.every(ticker => allowed.has(ticker)));
            }
        }
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});
