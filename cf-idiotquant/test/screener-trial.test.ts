// 판정 — **투자 빌드 체험 모드는 종목 수는 다 세되, 종목은 상위 몇 개만 내보내는가.**
//
// 리서치 권한이 없는 사람은 전체 스캔을 받지 못한다. 체험 API 가 상위 종목보다 많은 줄을 돌려주면
// 잠금이 무너진다.

import { test } from "node:test";
import assert from "node:assert/strict";

import { GET } from "@/app/(api)/api/screener-trial/route";
import { discoveryCode, EMPTY_RECIPE, TRIAL_PICKS } from "@/app/(screener)/screener/discovery";

const rows = Array.from({ length: 12 }, (_, index) => ({
    ticker: String(100000 + index), name: `종목${index}`, country: "KR", scan_date: "2026-12-12",
    ncav_ratio: 10 + index, pbr: 0.5, per: 5, bps: 1000, eps: 100, market_cap: 1e11,
}));

async function ask(r: string) {
    const savedFetch = globalThis.fetch;
    const savedBase = process.env.NEXT_PUBLIC_API_URL;
    process.env.NEXT_PUBLIC_API_URL = "https://scan.test";
    globalThis.fetch = (async () => Response.json({ data: rows })) as typeof fetch;
    try {
        return await GET(new Request(`https://idiotquant.test/api/screener-trial?${new URLSearchParams({ r })}`));
    } finally {
        globalThis.fetch = savedFetch;
        process.env.NEXT_PUBLIC_API_URL = savedBase;
    }
}

test("체험 API 는 맞는 종목을 모두 세고 상위 종목만 돌려준다", async () => {
    const response = await ask(discoveryCode("KR", EMPTY_RECIPE));
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.ok(body.total > TRIAL_PICKS, `조건 없는 빌드는 ${TRIAL_PICKS}개보다 많이 맞아야 한다: ${body.total}`);
    assert.equal(body.rows.length, TRIAL_PICKS);
    assert.equal(body.counts[discoveryCode("KR", EMPTY_RECIPE)], body.total, "하단 바는 빌드 코드로 종목 수를 찾는다");
    assert.equal(body.scanDate, "20261212");
});

test("읽을 수 없는 빌드 코드는 스캔을 읽지 않고 거절한다", async () => {
    assert.equal((await ask("not-a-build")).status, 400);
});
