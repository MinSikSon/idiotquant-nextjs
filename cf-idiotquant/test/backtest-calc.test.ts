
import { test } from "node:test";
import assert from "node:assert/strict";

import { calcReturn, recomputePortfolioWithFilter, getDayKor, fmtDate, augmentPortfolioResult, type PortfolioResult } from "@/app/(backtest)/backtest/calc";

const near = (got: number, want: number, tol = 1e-9) =>
    assert.ok(Math.abs(got - want) <= Math.abs(want) * tol + 1e-9, `${got} ≉ ${want}`);

test("보정을 끄면 단순 수익률 — (현재가 / 매수가 − 1) × 100 · 병합 보정 — 기준가를 시가총액 ÷ 현재 상장주식수로 되돌린다", () => {
    {
        near(calcReturn(10_000, undefined, "A", 12_000, false, new Map()), 20);
        near(calcReturn(10_000, undefined, "A", 8_000, false, new Map()), -20);
        near(calcReturn(10_000, undefined, "A", 10_000, false, new Map()), 0);
    }

    {
        const lstn = new Map([["A", 1_000_000]]);
        near(calcReturn(50_000, 1000, "A", 120_000, true, lstn), 20);

        assert.notEqual(
            calcReturn(50_000, 1000, "A", 120_000, true, lstn),
            calcReturn(50_000, 1000, "A", 120_000, false, lstn),
        );
    }
});

test("보정에 필요한 값이 없으면 조용히 단순 수익률로 돌아간다 · 요일과 표기", () => {
    {
        const empty = new Map<string, number>();
        const lstn = new Map([["A", 1_000_000]]);

        near(calcReturn(10_000, 1000, "A", 12_000, true, empty), 20);
        near(calcReturn(10_000, undefined, "A", 12_000, true, lstn), 20);
        near(calcReturn(10_000, 0, "A", 12_000, true, lstn), 20);
        near(calcReturn(10_000, 1000, "A", 12_000, true, new Map([["A", 0]])), 20);
    }

    {
        assert.equal(getDayKor("20260825"), "화");
        assert.equal(fmtDate("20260825"), "08/25(화)");
    }
});


const series = (ticker: string, name: string, pts: [string, number][], final: number) => ({
    ticker, name, final_pct: final,
    data: pts.map(([date, pct]) => ({ date, pct })),
});

const result = (): PortfolioResult => ({
    start_date: "20260101",
    strategy: "ncav",
    candidate_count: 2,
    candidates: [
        { ticker: "A", name: "가", start_price: 1000 },
        { ticker: "B", name: "나", start_price: 2000 },
    ],
    time_series: [],
    ticker_series: [
        series("A", "가", [["20260101", 0], ["20260102", 10]], 10),
        series("B", "나", [["20260101", 0], ["20260102", -4]], -4),
    ],
    summary: { current_pct: 0, days: 2, top_gainer: null, top_loser: null },
});

test("필터가 전부 통과시키면 백엔드 계산을 그대로 쓴다 · 걸러진 종목만으로 날짜별 평균을 다시 낸다", () => {
    {
        const r = result();
        assert.equal(recomputePortfolioWithFilter(r, new Set(["A", "B"])), r, "원본 객체 그대로여야 한다");
    }

    {
        const out = recomputePortfolioWithFilter(result(), new Set(["A"]))!;

        assert.equal(out.candidate_count, 1);
        assert.deepEqual(out.time_series.map(p => p.portfolio_pct), [0, 10]);
        assert.deepEqual(out.time_series.map(p => p.covered), [1, 1]);
    }
});

test("평균은 걸린 종목 수로 나눈다 — 빠진 종목을 0으로 세지 않는다 · 이긴 종목 수를 함께 센다 (0% 는 이긴 것으로 본다)", () => {
    {
        const out = recomputePortfolioWithFilter(result(), new Set(["A", "B"]))!;
        const r = result();
        r.ticker_series!.push(series("C", "다", [["20260101", 0], ["20260102", 100]], 100));
        r.candidates.push({ ticker: "C", name: "다", start_price: 3000 });

        const two = recomputePortfolioWithFilter(r, new Set(["A", "B"]))!;
        near(two.time_series[1].portfolio_pct, 3);
        assert.equal(two.time_series[1].covered, 2);
        assert.ok(out);
    }

    {
        const out = recomputePortfolioWithFilter(result(), new Set(["A"]))!;
        assert.deepEqual(out.time_series.map(p => p.win_count), [1, 1]);
    }
});

test("시계열이 충분하면 필터 재계산으로 넘긴다 · 후보가 아예 없으면 받은 것을 그대로 돌려준다", () => {
    {
        const r = result();
        r.time_series = [
            { date: "20260101", portfolio_pct: 0, covered: 2, win_count: 2 },
            { date: "20260102", portfolio_pct: 3, covered: 2, win_count: 1 },
        ];
        const out = augmentPortfolioResult(r, [], new Map(), new Map(), false, new Set(["A"]), "20260102", null)!;
        assert.equal(out.candidate_count, 1);
    }

    {
        const r = result();
        r.time_series = [];
        r.candidates = [];
        r.ticker_series = [];
        const out = augmentPortfolioResult(r, [], new Map(), new Map(), false, new Set(), "20260102", null);
        assert.equal(out, r);
    }
});
