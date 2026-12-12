// 판정 — **「주가 ○○원 이하면 통과」라는 말이 메일 필터와 같은 말인가.**
//
// 화면이 적는 가격 경계는 스캔 값을 주가에 비례해 거꾸로 푼 것이다. 그 경계 바로 안쪽과
// 바깥쪽으로 주가를 옮긴 줄을 메일 필터(applyFilters)에 넣어, 판정이 정확히 거기서
// 뒤집히는지 본다. 공식을 손으로 고치다 틀리면 여기서 깨진다.

import { test } from "node:test";
import assert from "node:assert/strict";

import { buildGap, findScanRow } from "@/lib/research/buildGap";
import { applyFilters } from "@/app/(screener)/screener/filters";
import { EMPTY_BUILD, buildFilters, type Build, type SkillId } from "@/app/(screener)/screener/build";

const ROW = {
    ticker: "012345", name: "샘플", country: "KR", scan_date: "2026-12-11",
    last_price: 12340, per: 14.2, pbr: 0.6, ncav_ratio: 0.8, market_cap: 1200, // 국내 스캔은 억원 단위
    eps: 869, bps: 20567, w52_hgpr: 16000, w52_lwpr: 9000,
};

/** 실적·자산은 그대로 두고 주가만 바꾼 줄. 시가총액·PER·PBR 은 비례, NCAV 비율은 반비례한다. */
function repriced(price: number) {
    const k = price / ROW.last_price;
    return { ...ROW, last_price: price, per: ROW.per * k, pbr: ROW.pbr * k, market_cap: ROW.market_cap * k, ncav_ratio: ROW.ncav_ratio / k };
}

const mailPasses = (row: Record<string, unknown>, build: Build) => applyFilters([row], {
    country: "KR", strategies: new Set(), q: "", markets: new Set(), sectors: new Set(), minTrAmt: 0, ...buildFilters(build, "KR"),
}).length === 1;

const CASES: [SkillId, number][] = [["pbr", 1], ["pbr", 3], ["per", 2], ["per", 3], ["ncav", 1], ["ncav", 3], ["mktcap", 2], ["mktcap", 3], ["w52", 2]];

test("경계 바로 안쪽은 메일 필터를 넘고 바로 바깥쪽은 못 넘는다", () => {
    for (const [skill, level] of CASES) {
        const build = { ...EMPTY_BUILD, [skill]: level };
        const check = buildGap(ROW, "KR", build)!.checks[0];
        assert.ok(check.range, `${skill}${level}: 구간이 있어야 한다`);
        assert.equal(check.pass, mailPasses(ROW, build), `${skill}${level}: 지금 판정이 메일과 같다`);
        const { min, max } = check.range!;
        if (max !== null) {
            assert.ok(mailPasses(repriced(max * 0.99), build), `${skill}${level}: ${max * 0.99} 통과`);
            assert.ok(!mailPasses(repriced(max * 1.01), build), `${skill}${level}: ${max * 1.01} 탈락`);
        }
        if (min !== null) {
            assert.ok(mailPasses(repriced(min * 1.01), build), `${skill}${level}: ${min * 1.01} 통과`);
            assert.ok(!mailPasses(repriced(min * 0.99), build), `${skill}${level}: ${min * 0.99} 탈락`);
        }
    }
});

test("모든 조건을 함께 넘는 구간은 각 구간의 겹침이다", () => {
    const gap = buildGap(ROW, "KR", { ...EMPTY_BUILD, pbr: 1, per: 2, mktcap: 1 })!;
    // PER 10배 → 12,340 × 10 / 14.2 ≈ 8,690원
    assert.equal(Math.round(gap.window!.max!), 8690);
    assert.equal(gap.window!.min, 12340 * 500 / 1200);
    assert.ok(mailPasses(repriced(8600), { ...EMPTY_BUILD, pbr: 1, per: 2, mktcap: 1 }));
});

test("주가로 못 넘는 조건이 걸리면 함께 넘는 구간이 없다", () => {
    // 적자(PER 없음)면 PER 조건은 주가와 상관없이 탈락한다.
    const row = { ...ROW, per: 0 };
    const gap = buildGap(row, "KR", { ...EMPTY_BUILD, pbr: 1, per: 1 })!;
    const per = gap.checks.find(check => check.skill === "per")!;
    assert.equal(per.pass, false);
    assert.equal(per.range, null);
    assert.equal(gap.window, null);
});

test("구간이 겹치지 않으면 함께 넘는 구간이 없다", () => {
    // 시가총액 5000억 이상(주가 ↑)과 PBR 0.5배 이하(주가 ↓)는 이 종목에서 겹치지 않는다.
    const gap = buildGap(ROW, "KR", { ...EMPTY_BUILD, pbr: 3, mktcap: 3 })!;
    assert.equal(gap.window, null);
});

test("국내 코드는 6자리로 맞춰 찾는다", () => {
    assert.equal(findScanRow([ROW], "12345", "KR"), ROW);
    assert.equal(findScanRow([{ ticker: "AAPL" }], "aapl", "US")?.ticker, "AAPL");
});
