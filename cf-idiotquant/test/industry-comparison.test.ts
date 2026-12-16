import assert from 'node:assert/strict';
import test from 'node:test';
import { compareIndustry } from '../lib/research/industryComparison.ts';

test('compares to unique same-day industry peers and counts valid observations per metric', () => {
    const stock = { country: 'KR', ticker: '005930', sector: '전기·전자', scan_date: '20261211', per: 20, pbr: 2, roe: .1, market_cap: 100 };
    const peer = { ...stock, ticker: '000660', per: 10, pbr: 1, roe: -.02, market_cap: 50 };
    const result = compareIndustry([
        stock,
        peer,
        { ...peer, scan_date: '20261210', per: 1000 },
        { ...stock, ticker: '000661', sector: ' 전기·전자 ', scan_date: '2026-12-11', per: -7, pbr: 3, roe: null, market_cap: ' ' },
        { ...peer, ticker: '000662', scan_date: '20261210', per: 1000 },
        { ...peer, ticker: '000663', sector: '기계', per: 1000 },
        { ...peer, ticker: '000664', country: 'US', per: 1000 },
    ], 'KR', '005930');

    assert.deepEqual(result, {
        industry: '전기·전자',
        date: '2026-12-11',
        rows: [
            { metric: 'per', value: 20, average: 10, count: 1 },
            { metric: 'pbr', value: 2, average: 2, count: 2 },
            { metric: 'roe', value: 10, average: -2, count: 1 },
            { metric: 'cap', value: 10_000_000_000, average: 5_000_000_000, count: 1 },
        ],
    });
});

test('preserves USD and signed ROE and excludes US loss-making PER', () => {
    const stock = { ticker: 'AAPL', country: 'US', sector: 'Hardware', scan_date: '20261214', per: 25, market_cap: 20_000, roe: .16 };
    const result = compareIndustry([
        stock,
        { ...stock, ticker: 'PEER1', sector: 'hardware', net_income: -1, roe: 0 },
        { ...stock, ticker: 'PEER2', sector: '', industry: 'Hardware', net_income: 2, per: 30, roe: -.06 },
    ], 'US', 'aapl');

    assert.deepEqual(result?.rows, [
        { metric: 'per', value: 25, average: 30, count: 1 },
        { metric: 'pbr', value: null, average: null, count: 0 },
        { metric: 'roe', value: 16, average: -3, count: 2 },
        { metric: 'cap', value: 20_000, average: 20_000, count: 2 },
    ]);
});

test('reports missing classifications and peer data without inventing averages', () => {
    const stock = { ticker: 'AAPL', sector: 'Hardware', scan_date: '20261214', per: 25 };
    assert.equal(compareIndustry([], 'US', 'AAPL'), null);
    assert.equal(compareIndustry([{ ...stock, sector: '' }], 'US', 'AAPL'), null);
    assert.ok(compareIndustry([stock], 'US', 'AAPL')?.rows.every(row => row.count === 0 && row.average === null));
});
