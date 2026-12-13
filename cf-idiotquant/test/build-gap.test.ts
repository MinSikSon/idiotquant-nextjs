// 판정 — **분석 화면의 「내 빌드와 비교」가 스크리너와 같은 말을 하는가.**
//
// 카드는 스크리너에 저장한 빌드(DiscoveryRecipe)로 종목을 재고, 조건마다 「주가 ○○원 이하면 통과」를
// 적는다. 그 경계 바로 안쪽과 바깥쪽으로 주가를 옮긴 줄을 스크리너 필터(applyDiscovery)에 넣어,
// 판정이 정확히 거기서 뒤집히는지 본다.

import { test } from "node:test";
import assert from "node:assert/strict";

import { buildGap, findScanRow, repriced } from "@/lib/research/buildGap";
import { applyDiscovery, startingConditions, type DiscoveryRecipe } from "@/app/(screener)/screener/discovery";
import { EMPTY_BUILD, type ConditionId } from "@/app/(screener)/screener/build";

const ROW = {
    ticker: "012345", name: "샘플", country: "KR", scan_date: "2026-12-11",
    last_price: 12340, per: 14.2, pbr: 0.6, ncav_ratio: 0.8, market_cap: 1200, // 국내 스캔은 억원 단위
    eps: 869, bps: 20567, w52_hgpr: 16000, w52_lwpr: 9000, acml_tr_pbmn: 4_100_000_000,
};

const recipe = (levels: Partial<Record<ConditionId, number>>, extra: Partial<DiscoveryRecipe> = {}): DiscoveryRecipe =>
    ({ strategy: null, build: { ...EMPTY_BUILD, ...levels }, ...extra });
const inScreener = (row: Record<string, unknown>, r: DiscoveryRecipe) => applyDiscovery([row], "KR", r).length === 1;
const at = (price: number) => repriced(ROW, price / ROW.last_price);

test("조건마다 경계 바로 안쪽은 스크리너를 넘고 바로 바깥쪽은 못 넘는다", () => {
    const cases: [string, DiscoveryRecipe][] = [
        ["PBR", recipe({ pbr: 2 })],
        ["PER", recipe({ pbr: 1, per: 2 })],
        ["NCAV", recipe({ pbr: 2, ncav: 1 })],
        ["그레이엄", recipe({ pbr: 1, graham: 1 })],
        ["시가총액", recipe({ mktcap: 3 })],
        ["52주", recipe({ mktcap: 1, liquid: 1, w52: 2 })],
        ["기본 전략(저PER)", { strategy: "low_per", build: startingConditions("low_per") }],
    ];
    for (const [name, r] of cases) {
        const gap = buildGap(ROW, "KR", r)!;
        const priced = gap.checks.filter(check => check.range);
        assert.ok(priced.length > 0, `${name}: 주가로 움직이는 조건이 있다`);
        for (const check of priced) {
            const alone = { ...r, applied: Object.fromEntries(gap.checks.filter(other => other.skill !== check.skill).map(other => [other.skill, 0])) };
            assert.equal(check.pass, inScreener(ROW, alone), `${name}/${check.skill}: 지금 판정이 스크리너와 같다`);
            const { min, max } = check.range!;
            if (max !== null) {
                assert.ok(inScreener(at(max * 0.999), alone), `${name}/${check.skill}: ${max} 바로 아래는 통과`);
                assert.ok(!inScreener(at(max * 1.001), alone), `${name}/${check.skill}: ${max} 바로 위는 탈락`);
            }
            if (min !== null) {
                assert.ok(inScreener(at(min * 1.001), alone), `${name}/${check.skill}: ${min} 바로 위는 통과`);
                assert.ok(!inScreener(at(min * 0.999), alone), `${name}/${check.skill}: ${min} 바로 아래는 탈락`);
            }
        }
    }
});

test("빌드 전체 판정과 구간이 스크리너 결과와 같다", () => {
    const r = recipe({ pbr: 1, per: 2, mktcap: 1 });
    const gap = buildGap(ROW, "KR", r)!;
    assert.equal(gap.passesAll, inScreener(ROW, r));
    assert.equal(gap.passesAll, false);
    // PER 10배 → 12,340 × 10 / 14.2 ≈ 8,690원, 시총 500억 → 12,340 × 500 / 1,200 ≈ 5,142원
    assert.equal(Math.round(gap.window!.max!), 8690);
    assert.equal(Math.round(gap.window!.min!), 5142);
    assert.ok(inScreener(at(8600), r));
});

test("그레이엄 기준은 PER·PBR 이 함께 움직여 주가의 제곱으로 커진다", () => {
    const gap = buildGap(ROW, "KR", recipe({ pbr: 1, graham: 1 }))!;
    const graham = gap.checks.find(check => check.skill === "graham")!;
    assert.equal(Math.round(graham.range!.max!), Math.round(12340 * Math.sqrt(22.5 / (14.2 * 0.6))));
});

test("낮게 적용한 조건은 그 레벨로 판정한다", () => {
    const gap = buildGap(ROW, "KR", recipe({ pbr: 1, per: 2 }, { applied: { per: 1 } }))!;
    assert.equal(gap.checks.find(check => check.skill === "per")!.level, 1);
});

test("꺼 둔 조건은 판정에서 빠진다", () => {
    const r = recipe({ pbr: 1, per: 2 }, { applied: { per: 0 } });
    const gap = buildGap(ROW, "KR", r)!;
    const per = gap.checks.find(check => check.skill === "per")!;
    assert.equal(per.off, true);
    assert.equal(per.range, null);
    assert.equal(gap.passesAll, true);
});

test("주가와 상관없는 조건은 구간이 없다", () => {
    const gap = buildGap({ ...ROW, eps: -10, per: 0 }, "KR", recipe({ profit: 1 }))!;
    assert.deepEqual(gap.checks.map(check => [check.skill, check.pass, check.range]), [["profit", false, null]]);
    assert.equal(gap.window, null);
});

test("국내 코드는 6자리로 맞춰 찾는다", () => {
    assert.equal(findScanRow([ROW], "12345", "KR"), ROW);
    assert.equal(findScanRow([{ ticker: "AAPL" }], "aapl", "US")?.ticker, "AAPL");
});
