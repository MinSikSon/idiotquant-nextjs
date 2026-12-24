import assert from "node:assert/strict";
import test from "node:test";
import { SignJWT } from "jose";
import { GET } from "../app/(api)/api/internal/watchlist-valuation/route.ts";
import { discoveryCode, PROGRESSION_RECIPE } from "../app/(screener)/screener/discovery.ts";

test("watchlist valuation checks the billing signature and uses Analyze prices and model inputs", async t => {
    const secret = "watchlist-test-secret";
    const previous = {
        BILLING_INTERNAL_JWT_SECRET: process.env.BILLING_INTERNAL_JWT_SECRET,
        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    };
    t.after(() => {
        for (const [key, value] of Object.entries(previous)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
        }
    });
    process.env.BILLING_INTERNAL_JWT_SECRET = secret;
    process.env.NEXT_PUBLIC_API_URL = "https://market.example";
    const token = (audience: string) => new SignJWT({})
        .setProtectedHeader({ alg: "HS256" })
        .setIssuer("idiotquant-billing")
        .setAudience(audience)
        .setExpirationTime("1m")
        .sign(new TextEncoder().encode(secret));
    const request = (market: string, ticker: string, bearer: string) => GET(
        new Request(`https://frontend.example/api/internal/watchlist-valuation?market=${market}&ticker=${ticker}`,
            { headers: { Authorization: `Bearer ${bearer}` } }),
    );
    const fetch = t.mock.method(globalThis, "fetch", async (input: URL) => {
        assert.equal(input.origin, "https://market.example");
        if (input.searchParams.get("PDNO") === "AAPL") {
            if (input.pathname.endsWith("/price-detail")) return Response.json({ rt_cd: "0", output: { last: "125.25" } });
            assert.match(input.pathname, /financials-reported$/);
            return Response.json({ data: [] });
        }
        assert.equal(input.searchParams.get("PDNO"), "005930");
        if (input.pathname.endsWith("/inquire-price")) {
            return Response.json({ rt_cd: "0", output: { stck_prpr: "75000" } });
        }
        if (input.pathname.endsWith("/inquire-daily-itemchartprice")) {
            assert.equal(input.searchParams.get("FID_INPUT_DATE_1"), "20170101");
            return Response.json({ rt_cd: "0", output1: { lstn_stcn: "1000000", stck_prpr: "68000" } });
        }
        if (input.pathname.endsWith("/balance-sheet")) {
            return Response.json({ rt_cd: "0", output: [{ cras: "1000", total_lblt: "250" }] });
        }
        assert.match(input.pathname, /income-statement$/);
        return new Response(null, { status: 503 });
    });

    const signed = await token("watchlist-valuation");
    assert.equal((await request("KR", "005930", await token("billing"))).status, 401);
    assert.equal((await request("KR", "../../005930", signed)).status, 400);
    assert.equal(fetch.mock.callCount(), 0);

    const kr = await (await request("KR", "005930", signed)).json();
    assert.equal(kr.price, 75000);
    assert.deepEqual(kr.targets.find(({ type }: { type: string }) => type === "NCAV"), { type: "NCAV", price: 75000 });
    assert.ok(kr.targets.filter(({ type }: { type: string }) => type === "SRIM" || type === "PER")
        .every(({ price }: { price: number | null }) => price === null));

    const us = await (await request("US", "AAPL", signed)).json();
    assert.equal(us.price, 125.25);
    assert.deepEqual(us.targets.map(({ type }: { type: string }) => type), ["NCAV", "SRIM", "PEG", "DCF", "PER"]);
});

test("billing can request 12 completed quarters and missing periods stay empty", async t => {
    const secret = "quarterly-test-secret";
    const previousSecret = process.env.BILLING_INTERNAL_JWT_SECRET;
    const previousBase = process.env.NEXT_PUBLIC_API_URL;
    t.after(() => {
        if (previousSecret === undefined) delete process.env.BILLING_INTERNAL_JWT_SECRET;
        else process.env.BILLING_INTERNAL_JWT_SECRET = previousSecret;
        if (previousBase === undefined) delete process.env.NEXT_PUBLIC_API_URL;
        else process.env.NEXT_PUBLIC_API_URL = previousBase;
    });
    process.env.BILLING_INTERNAL_JWT_SECRET = secret;
    process.env.NEXT_PUBLIC_API_URL = "https://market.example";
    t.mock.method(Date, "now", () => Date.parse("2026-11-30T00:00:00Z"));
    const token = await new SignJWT({})
        .setProtectedHeader({ alg: "HS256" })
        .setIssuer("idiotquant-billing")
        .setAudience("watchlist-valuation")
        .setExpirationTime(4102444800)
        .sign(new TextEncoder().encode(secret));
    const url = "https://frontend.example/api/internal/watchlist-valuation?market=US&ticker=AAPL&history=quarterly";
    const fetch = t.mock.method(globalThis, "fetch", async (input: string) => {
        const path = new URL(input);
        if (path.pathname.endsWith("/dailyprice")) {
            assert.equal(path.searchParams.get("FID_INPUT_DATE_1"), "20260930");
            return Response.json({ rt_cd: "0", output2: [{ xymd: "20260930", clos: "125" }] });
        }
        return path.pathname.startsWith("/ncav")
            ? Response.json({ success: true, data: [] })
            : Response.json({ data: [] });
    });
    assert.equal((await GET(new Request(url))).status, 401);
    assert.equal(fetch.mock.callCount(), 0);

    const response = await GET(new Request(url, { headers: { Authorization: `Bearer ${token}` } }));
    assert.equal(response.status, 200);
    const { quarters } = await response.json();
    assert.equal(quarters.length, 12);
    assert.deepEqual(quarters[0], { end: "2023-12-31", price: null, srim: null, per: null, ncav: null, lossMaking: false, sharesGap: null });
    assert.deepEqual(quarters.at(-1), { end: "2026-09-30", price: 125, srim: null, per: null, ncav: null, lossMaking: false, sharesGap: null });
});

test("member mail picks answer only the screener builds the worker asked for, from one scan", async t => {
    const secret = "watchlist-test-secret";
    const previous = { BILLING_INTERNAL_JWT_SECRET: process.env.BILLING_INTERNAL_JWT_SECRET, NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL };
    t.after(() => {
        for (const [key, value] of Object.entries(previous)) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
        }
    });
    process.env.BILLING_INTERNAL_JWT_SECRET = secret;
    process.env.NEXT_PUBLIC_API_URL = "https://market.example";
    const bearer = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setIssuer("idiotquant-billing")
        .setAudience("watchlist-valuation").setExpirationTime("1m").sign(new TextEncoder().encode(secret));
    const rows = [
        { ticker: "A", name: "가", country: "KR", eps: 1, net_income: 1, per: 8, pbr: 0.5, ncav_ratio: 0.2 },
        { ticker: "B", name: "나", country: "KR", eps: 1, net_income: 1, per: 12, pbr: 1.4, ncav_ratio: 0.9 },
        { ticker: "C", name: "다", country: "KR", eps: -1, net_income: -1, per: -2, pbr: 0.3, ncav_ratio: 0.5 },
    ];
    const fetch = t.mock.method(globalThis, "fetch", async (input: string) => {
        assert.match(String(input), /^https:\/\/market\.example\/scan\/daily\?/);
        return Response.json({ data: rows });
    });
    const request = (query: string) => GET(new Request(`https://frontend.example/api/internal/watchlist-valuation?mode=screener-picks&${query}`,
        { headers: { Authorization: `Bearer ${bearer}` } }));
    const empty = discoveryCode("KR", PROGRESSION_RECIPE);
    const cheap = discoveryCode("KR", { ...PROGRESSION_RECIPE, build: { ...PROGRESSION_RECIPE.build, pbr: 5, profit: 1 } });

    const response = await request(`market=KR&builds=${empty},${cheap},3.k.direct.broken.0`);
    assert.equal(response.status, 200);
    const picks = await response.json();
    assert.deepEqual(Object.keys(picks), [empty, cheap], "읽을 수 없는 빌드 코드는 답에서 빠진다");
    assert.deepEqual(picks[empty].stocks.map(({ ticker }: { ticker: string }) => ticker), ["B", "C", "A"]);
    assert.equal(picks[cheap].count, 1);
    assert.equal(picks[cheap].screener, `/screener?r=${cheap}`);
    assert.deepEqual(picks[cheap].stocks.map(({ ticker }: { ticker: string }) => ticker), ["A"]);
    assert.deepEqual(picks[cheap].funnel, [{ label: "전체", count: 3 }, { label: "+ 가치", count: 2 }, { label: "+ 수익", count: 1 }]);
    assert.equal(fetch.mock.callCount(), 1, "빌드가 여러 개여도 스캔은 한 번만 불러온다");
    const saved = await (await request(`market=KR&builds=v4:${cheap},v3:${cheap}`)).json();
    assert.deepEqual(Object.entries(saved).map(([code, result]) => [code, (result as { count: number }).count]), [[`v4:${cheap}`, 1]],
        "계정에 저장한 모양 그대로 물어도 고르고, 지난 세대 코드는 빼놓는다");
    assert.equal((await request("market=KR")).status, 400);
    assert.equal((await request(`market=KR&builds=${Array.from({ length: 101 }, (_, index) => `${empty}${index}`).join(",")}`)).status, 400);
});
