import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { asyncThunkCreator, buildCreateSlice, configureStore } from '@reduxjs/toolkit';
import ts from 'typescript';

test('스캔 기록이 없는 관심종목은 서버가 뺀 값을 빈 값으로 채운다', async () => {
    const script = ts.transpileModule(readFileSync(new URL('../lib/features/stockLikes/stockLikesSlice.tsx', import.meta.url), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const slice = { exports: {} as any };
    const data = [
        { ticker: 'VOO', stock_name: 'VANGUARD S&P 500', is_us: 1, added_at: 1, strategies: [] },
        { ticker: '005930', stock_name: '삼성전자', is_us: 0, added_at: 1, strategies: [], scan_date: '20261222', last_price: 177100, roe: 7.5 },
    ];
    const modules: Record<string, unknown> = {
        '@/lib/createAppSlice': { createAppSlice: buildCreateSlice({ creators: { asyncThunk: asyncThunkCreator } }) },
        './stockLikesAPI': { getMyLikes: async () => ({ success: true, data }) },
    };
    runInNewContext(script, { exports: slice.exports, module: slice, require: (name: string) => modules[name] });
    const { stockLikesSlice, reqGetMyLikes, selectLikedList } = slice.exports;
    const store = configureStore({ reducer: { stockLikes: stockLikesSlice.reducer } });
    await store.dispatch(reqGetMyLikes());

    const [etf, stock] = selectLikedList(store.getState());
    assert.equal(etf.ticker, 'VOO');
    for (const key of ['per', 'pbr', 'eps', 'bps', 'roe', 'last_price', 'market_cap', 'scan_date', 'ncav_ratio', 'current_assets', 'total_liabilities', 'net_income']) {
        assert.equal(etf[key], null, key);
    }
    assert.equal(stock.roe, 7.5);
    assert.equal(stock.last_price, 177100);
});
