// 판정 — **투자 빌드 체험 모드는 정한 만큼만 연다.**
//
// 리서치 권한이 없는 사람은 전체 스캔을 받지 못한다. 체험 결과가 상위 종목보다 많은 줄을 싣거나,
// 비로그인 5포인트·무료 회원 7포인트를 넘는 빌드에 종목을 주면 잠금이 무너진다.

import { test } from "node:test";
import assert from "node:assert/strict";

import { discoveryCode, EMPTY_RECIPE, startingConditions, TRIAL_PICKS, type DiscoveryRecipe } from "@/app/(screener)/screener/discovery";
import { trialPoints, trialScan, withinTrialPoints } from "@/app/(screener)/screener/trial";

const rows = Array.from({ length: 12 }, (_, index) => ({
    ticker: String(100000 + index), name: `종목${index}`, country: "KR", scan_date: "2026-12-12",
    ncav_ratio: 10 + index, pbr: 0.5, per: 5, bps: 1000, eps: 100, market_cap: 1e11,
}));

// NCAV 전략은 4포인트(PBR 2 + NCAV 2)에서 시작하고, 레벨 하나에 1포인트를 더 쓴다.
const ncavWith = (extra: Partial<DiscoveryRecipe["build"]>): DiscoveryRecipe =>
    ({ strategy: "ncav", build: { ...startingConditions("ncav"), ...extra } });

test("체험 결과는 맞는 종목을 모두 세고 상위 종목만 싣는다", () => {
    const result = trialScan(rows, "KR", EMPTY_RECIPE);
    assert.equal(result.total, rows.length);
    assert.equal(result.rows.length, TRIAL_PICKS);
    assert.equal(result.counts[discoveryCode("KR", EMPTY_RECIPE)], rows.length, "하단 바는 빌드 코드로 종목 수를 찾는다");
});

test("비로그인은 5포인트, 무료 회원은 7포인트까지 쓴다", () => {
    assert.equal(trialPoints(false), 5);
    assert.equal(trialPoints(true), 7);
    assert.equal(withinTrialPoints(ncavWith({ profit: 1 }), false), true, "NCAV 4 + 1 = 5");
    assert.equal(withinTrialPoints(ncavWith({ profit: 2 }), false), false, "NCAV 4 + 2 = 6");
    assert.equal(withinTrialPoints(ncavWith({ profit: 3 }), true), true, "NCAV 4 + 3 = 7");
    assert.equal(withinTrialPoints(ncavWith({ profit: 2, clean: 2 }), true), false, "NCAV 4 + 4 = 8");
});
