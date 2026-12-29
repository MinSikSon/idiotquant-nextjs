
import { test } from "node:test";
import assert from "node:assert/strict";

import { applyFilters, parseIncomeTaxBound, sortList, roeOf, grahamOk, marketOf, sectorOf, isPreferredStock, resolveStrategies, safeNum, type ScreenerFilters } from "@/app/(screener)/screener/filters";

import { MAILING_PICKS_PER_MARKET, filterMailingScan, loadMailingScan, mailingPicks } from "@/lib/server/mailingScan";
import { EMPTY_BUILD, readBuildDigits, type Build } from "@/app/(screener)/screener/build";

test("member mail picks the top build stocks, ranked by the skills the build spent points on", () => {
    for (const country of ["KR", "US"] as const) {
        const rows = [
            { ticker: "PASS", name: "통과", country, eps: 1, net_income: 1, per: 9, pbr: 0.9, ncav_ratio: 0.5 },
            { ticker: "DEAR", country, eps: 1, net_income: 1, per: 21, pbr: 1.6, ncav_ratio: 0.9 },
            { ticker: "LOSS", country, eps: -1, net_income: -1, per: -3, pbr: 0.5, ncav_ratio: 0.7 },
            ...Array.from({ length: 6 }, (_, index) => ({ ticker: `CHEAP${index}`, country, eps: 1, net_income: 1, per: 10 + index, pbr: 0.4 + index / 10, ncav_ratio: 0.1 - index / 100 })),
        ];
        const tickers = (build: Build) => mailingPicks(rows, country, build).stocks.map(({ ticker }) => ticker);
        assert.deepEqual(tickers(EMPTY_BUILD), ["DEAR", "LOSS", "PASS", "CHEAP0", "CHEAP1"]);
        assert.equal(mailingPicks(rows, country, EMPTY_BUILD).count, rows.length);
        assert.deepEqual(tickers({ ...EMPTY_BUILD, profit: 1 }), ["DEAR", "PASS", "CHEAP0", "CHEAP1", "CHEAP2"]);
        const cheap = { ...EMPTY_BUILD, pbr: 1, profit: 1 };
        assert.deepEqual(tickers(cheap), ["CHEAP0", "CHEAP1", "CHEAP2", "CHEAP3", "CHEAP4"]);
        assert.equal(mailingPicks(rows, country, cheap).count, 7);
        assert.equal(mailingPicks(rows, country, cheap).screener, `/screener?b=${country === "US" ? "u" : "k"}100100000000000`);
        const earnings = { ...EMPTY_BUILD, pbr: 1, per: 2 };
        assert.equal(tickers(earnings)[0], "PASS");
        assert.ok(tickers(earnings).length <= MAILING_PICKS_PER_MARKET);
        const picked = mailingPicks(rows, country, cheap);
        assert.deepEqual(picked.stocks[0], { ticker: "CHEAP0", name: "CHEAP0", score: 100, reasons: [{ label: "PBR", text: "1위" }] });
        assert.deepEqual(picked.funnel, [{ label: "전체", count: rows.length }, { label: "+ 가치", count: 8 }, { label: "+ 수익", count: 7 }]);
        assert.equal(picked.points, 2);
        assert.equal(picked.name, "저PBR 흑자");
        assert.deepEqual(mailingPicks(rows, country, EMPTY_BUILD).stocks[0].reasons, [], "줄 세울 스킬이 없으면 이유도 점수도 없다");
    }
});

test("mail build digits follow the skill tree rules", () => {
    assert.deepEqual(readBuildDigits("10010000000"), { ...EMPTY_BUILD, pbr: 1, profit: 1 });
    assert.equal(readBuildDigits("0100000000"), null, "자릿수가 모자란 옛 코드");
    assert.equal(readBuildDigits("00000000001"), null, "거래 스킬 없이 극단값을 찍은 코드");
});

const none = (over: Partial<ScreenerFilters> = {}): ScreenerFilters => ({
    strategies: new Set(), q: "",
    excludeHoldings: false, excludeDeficit: false, excludePreferred: false, excludeAdr: false,
    excludeHalted: false, excludeManaged: false, excludeDelisting: false,
    sectors: new Set(), markets: new Set(),
    maxW52Pos: 0, minTrAmt: 0, minMarketCap: 0,
    maxPbr: 0, maxPer: 0, minRoe: 0, minNcav: 0,
    ...over,
});

const stock = (over: Record<string, any> = {}) => ({
    ticker: "005930", name: "삼성전자", market: "KOSPI", sector: "전기전자",
    ncav_ratio: 0.5, per: 12, pbr: 1.2, eps: 5000, bps: 50000,
    market_cap: 400_000_000_000_000, last_price: 70000,
    ...over,
});

const names = (list: any[]) => list.map(i => i.name);

test("safeNum 은 숫자가 아닌 값을 0 으로 — 필터가 NaN 으로 무너지지 않는다 · ROE = EPS ÷ BPS × 100, bps 가 없으면 0", () => {
    {
        assert.equal(safeNum("123"), 123);
        assert.equal(safeNum(null), 0);
        assert.equal(safeNum(undefined), 0);
        assert.equal(safeNum("없음"), 0);
    }

    {
        assert.equal(roeOf({ eps: 5000, bps: 50000 }), 10);
        assert.equal(roeOf({ eps: 5000, bps: 0 }), 0);
        assert.equal(roeOf({ eps: 5000 }), 0);
    }
});

test("그레이엄 수 — PER × PBR < 22.5, 음수는 통과시키지 않는다 · 시장 이름을 한 가지 표기로 모은다", () => {
    {
        assert.equal(grahamOk({ per: 10, pbr: 2 }), true);
        assert.equal(grahamOk({ per: 10, pbr: 3 }), false);
        assert.equal(grahamOk({ per: -5, pbr: 1 }), false);
        assert.equal(grahamOk({ per: 10, pbr: 0 }), false);
    }

    {
        assert.equal(marketOf({ market: "코스닥" }), "KOSDAQ");
        assert.equal(marketOf({ market: "KOSDAQ GLOBAL" }), "KOSDAQ");
        assert.equal(marketOf({ market: "유가증권" }), "KOSPI");
        assert.equal(marketOf({ market: "" }), "");
    }
});

test("업종은 sector 를 먼저 보고 옛 응답의 industry 로 폴백한다 · 우선주 판별 — 본주는 남기고 우선주만 걸러낸다", () => {
    {
        assert.equal(sectorOf({ sector: "화학" }), "화학");
        assert.equal(sectorOf({ industry: "화학" }), "화학");
        assert.equal(sectorOf({}), "");
    }

    {
        for (const n of ["삼성전자우", "현대차2우B", "LG화학우"]) {
            assert.equal(isPreferredStock(n), true, n);
        }
        for (const n of ["삼성전자", "우리금융지주", "한국우주항공"]) {
            assert.equal(isPreferredStock(n), false, n);
        }
        assert.equal(isPreferredStock("이오플로우", "294090"), false);
        assert.equal(isPreferredStock("삼성전자우", "005935"), true);
        assert.equal(isPreferredStock("미래에셋증권2우B", "00680K"), true);
        for (const ticker of ["ABR^D", "ADC^A"]) assert.equal(isPreferredStock(ticker, ticker, "US"), true, ticker);
        for (const ticker of ["ABR", "BRK/B"]) assert.equal(isPreferredStock(ticker, ticker, "US"), false, ticker);
    }
});

test("적자 제외는 EPS 가 양수인 것만 남긴다 · 지주·우선주 제외", () => {
    {
        const list = [stock({ name: "흑자", eps: 100 }), stock({ name: "적자", eps: -100 }), stock({ name: "0", eps: 0 })];
        assert.deepEqual(names(applyFilters(list, none({ excludeDeficit: true }))), ["흑자"]);
    }

    {
        const list = [stock({ name: "삼성전자", ticker: "005930" }), stock({ name: "삼성홀딩스", ticker: "000120" }), stock({ name: "삼성전자우", ticker: "005935" })];
        assert.deepEqual(names(applyFilters(list, none({ excludeHoldings: true }))), ["삼성전자", "삼성전자우"]);
        assert.deepEqual(names(applyFilters(list, none({ excludePreferred: true }))), ["삼성전자", "삼성홀딩스"]);
    }
});

test("업종·시장은 고른 것만 남긴다 · 여러 전략은 모두 충족해야 남는다", () => {
    {
        const list = [
            stock({ name: "가", sector: "화학", market: "KOSPI" }),
            stock({ name: "나", sector: "전기전자", market: "코스닥" }),
        ];
        assert.deepEqual(names(applyFilters(list, none({ sectors: new Set(["화학"]) }))), ["가"]);
        assert.deepEqual(names(applyFilters(list, none({ markets: new Set(["KOSDAQ"]) }))), ["나"]);
    }

    {
        const both = stock({ name: "둘다", pbr: 0.4, per: 8, eps: 100 });
        const onlyPbr = stock({ name: "PBR만", pbr: 0.4, per: 30, eps: 100 });
        const list = [both, onlyPbr];
        const picked = new Set(["low_pbr", "low_per"]);

        assert.deepEqual(names(applyFilters(list, none({ strategies: new Set(["low_pbr"]) }))), ["둘다", "PBR만"]);
        assert.deepEqual(names(applyFilters(list, none({ strategies: picked }))), ["둘다"]);
    }
});

test("값을 모르는 종목은 유동성·52주 조건에서 통과시킨다 · 조건을 여러 개 걸면 모두 만족하는 것만 남는다", () => {
    {
        const unknown = stock({ name: "미수집" });
        assert.equal(applyFilters([unknown], none({ minTrAmt: 10 })).length, 1);
        assert.equal(applyFilters([unknown], none({ maxW52Pos: 25 })).length, 1);
    }

    {
        const list = [
            stock({ name: "다만족", pbr: 0.4, per: 8, eps: 100, bps: 100000, ncav_ratio: 1.2 }),
            stock({ name: "PBR탈락", pbr: 0.9, per: 8, eps: 100, bps: 100000, ncav_ratio: 1.2 }),
            stock({ name: "적자탈락", pbr: 0.4, per: 8, eps: -1, bps: 100000, ncav_ratio: 1.2 }),
        ];
        const f = none({ maxPbr: 0.5, maxPer: 10, minNcav: 1.0, excludeDeficit: true });
        assert.deepEqual(names(applyFilters(list, f)), ["다만족"]);
    }
});

test("미국 시총·거래대금은 달러 원값을 백만 달러 조건과 비교한다", () => {
    const list = [
        stock({ country: "US", ticker: "SMALL", name: "Small", market_cap: 40_000_000, acml_tr_pbmn: 300_000 }),
        stock({ country: "US", ticker: "LARGE", name: "Large", market_cap: 120_000_000, acml_tr_pbmn: 2_000_000 }),
    ];
    assert.deepEqual(names(applyFilters(list, none({ country: "US", minMarketCap: 50 }))), ["Large"]);
    assert.deepEqual(names(applyFilters(list, none({ country: "US", minTrAmt: 0.5 }))), ["Large"]);
    assert.deepEqual(names(applyFilters(list, none({ country: "US", minTrAmt: 0.3 }))), ["Small", "Large"]);
    assert.equal(applyFilters([stock({ country: "US", acml_tr_pbmn: null })], none({ country: "US", minTrAmt: 0.1 })).length, 0);
    assert.equal(applyFilters([stock({ country: "US" })], none({ country: "US", maxW52Pos: 25 })).length, 0);
});

test("미국 순이익이 적자면 양수 EPS·PER·백엔드 전략 태그가 있어도 흑자 조건에서 빠진다", () => {
    const loss = stock({ country: "US", ticker: "LOSS", name: "Loss", net_income: -85_580_000, eps: 177.33, bps: 36.69, per: 5, pbr: 0.4, strategies: ["low_per", "s_rim", "ncav"] });
    const profit = stock({ country: "US", ticker: "PROFIT", name: "Profit", net_income: 2_000_000, eps: 2, bps: 10, per: 5, pbr: 0.4 });
    assert.equal(roeOf(loss), 0);
    assert.equal(roeOf(profit), 20);
    assert.deepEqual(names(applyFilters([loss, profit], none({ country: "US", excludeDeficit: true }))), ["Profit"]);
    assert.deepEqual(names(applyFilters([loss, profit], none({ country: "US", maxPer: 10 }))), ["Profit"]);
    assert.deepEqual(names(applyFilters([loss, profit], none({ country: "US", minRoe: 10 }))), ["Profit"]);
    assert.deepEqual(names(applyFilters([loss, profit], none({ country: "US", strategies: new Set(["low_per"]) }))), ["Profit"]);
    assert.equal(resolveStrategies(loss).includes("low_per"), false);
    assert.equal(resolveStrategies(loss).includes("s_rim"), false);
});

test("미국 순이익을 찾지 못한 종목은 양수로 오는 KIS EPS 만으로 흑자라고 보지 않는다", () => {
    const unknown = stock({ country: "US", ticker: "UNKNOWN", name: "Unknown", net_income: null, eps: 5, bps: 10, per: 5, pbr: 0.4 });
    assert.equal(applyFilters([unknown], none({ country: "US", excludeDeficit: true })).length, 0);
    assert.equal(roeOf(unknown), 0);
});

test("미국 회사명과 티커로 지주사·우선주를 제외한다", () => {
    const list = [
        stock({ country: "US", ticker: "ABC", name: "ABC Corp" }),
        stock({ country: "US", ticker: "HLD", name: "ABC Holdings" }),
        stock({ country: "US", ticker: "ABC-P", name: "ABC Preferred Shares" }),
    ];
    assert.deepEqual(names(applyFilters(list, none({ country: "US", excludeHoldings: true }))), ["ABC Corp", "ABC Preferred Shares"]);
    assert.deepEqual(names(applyFilters(list, none({ country: "US", excludePreferred: true }))), ["ABC Corp", "ABC Holdings"]);
});

test("ROE 를 모르는 종목은 맨 아래로 — 0 으로 두면 적자 사이에 섞여 올라온다 · 값이 없는 종목은 0 으로 세어 내림차순 끝에 놓인다", () => {
    {
        const list = [
            stock({ name: "높음", eps: 5000, bps: 25000 }),
            stock({ name: "모름", eps: 5000, bps: 0 }),
            stock({ name: "적자", eps: -5000, bps: 50000 }),
        ];
        assert.deepEqual(names(sortList([...list], "roe", "desc")), ["높음", "적자", "모름"]);
    }

    {
        const list = [stock({ name: "있음", per: 10 }), stock({ name: "없음", per: null })];
        assert.deepEqual(names(sortList([...list], "per", "desc")), ["있음", "없음"]);
    }
});


test("미국 한글 표시명이어도 영문 원명으로 홀딩스·우선주를 제외하고 검색한다", () => {
    const list = [
        stock({ ticker: "TESTCORP", name: "일반 회사", eng_name: "Example Corp" }),
        stock({ ticker: "HLD", name: "지주 회사", eng_name: "Example HOLDINGS Inc." }),
        stock({ ticker: "HLD2", name: "다른 지주", eng_name: "Example Holding Inc." }),
        stock({ ticker: "TESTPREF", name: "우선 회사", eng_name: "Example Preferred Stock" }),
        stock({ ticker: "DEP", name: "예탁 회사", eng_name: "Example Depositary Shares" }),
    ];
    assert.deepEqual(names(applyFilters(list, none({ country: "US", excludeHoldings: true, excludePreferred: true }))), ["일반 회사"]);
    assert.deepEqual(names(applyFilters(list, none({ country: "US", q: "holdings" }))), ["지주 회사"]);
    assert.deepEqual(names(applyFilters(list, none({ country: "US", q: "지주 회사" }))), ["지주 회사"]);
    assert.deepEqual(names(applyFilters(list, none({ country: "US", q: "corp" }))), ["일반 회사"]);
});

test("영문명 누락은 표시명으로 판별하고 국내 종목은 영문명을 사용하지 않는다", () => {
    const list = [
        stock({ name: "Fallback Holdings", eng_name: "  " }),
        stock({ name: "Fallback Preferred", eng_name: null }),
    ];
    assert.equal(applyFilters(list, none({ country: "US", excludeHoldings: true, excludePreferred: true })).length, 0);
    const kr = [stock({ name: "삼성전자", eng_name: "Example Holdings Preferred" })];
    assert.equal(applyFilters(kr, none({ excludeHoldings: true, excludePreferred: true })).length, 1);
});

test("ADR 제외는 미국 영문명의 ADR·ADS·미국예탁주식 표기를 판별한다", () => {
    const adrNames = [
        "Example Inc. Sponsored ADR",
        "Example Inc. ADRs",
        "Example Inc. ADS",
        "Example Inc. ADSs (each representing two ordinary shares)",
        "Example Inc. American Depositary Shares",
        "Example Inc. American Depository Share",
        "Example Inc. American Depositary Receipts",
        "Example Inc. american depository receipt",
    ];
    const adrs = adrNames.map((eng_name, index) => stock({ ticker: `ADR${index}`, name: `해외기업${index}`, eng_name }));
    const common = stock({ ticker: "COMMON", name: "일반 회사", eng_name: "Example Ordinary Shares" });
    const list = [common, ...adrs];
    assert.deepEqual(applyFilters(list, none({ country: "US", excludeAdr: true })), [common]);
    assert.equal(applyFilters(list, none({ country: "US" })).length, list.length);
    assert.equal(applyFilters(list, none({ country: "KR", excludeAdr: true })).length, list.length);
});

test("ADR 제외는 영문명 누락 시 표시명을 쓰고 회사명·우선주 예탁주식은 남긴다", () => {
    const ordinary = [
        stock({ name: "ADS-TEC ENERGY PLC Ordinary Shares" }),
        stock({ name: "ADTRAN Holdings Inc. Common Stock" }),
        stock({ name: "Example Depositary Shares Representing Preferred Stock" }),
        stock({ name: "Example American Corporation Common Stock" }),
        stock({ name: "영문명 미수집", eng_name: null }),
    ];
    const list = [
        ...ordinary,
        stock({ name: "Example Sponsored ADR", eng_name: " " }),
        stock({ name: "Example ADS", eng_name: null }),
    ];
    assert.deepEqual(applyFilters(list, none({ country: "US", excludeAdr: true })), ordinary);
    assert.deepEqual(applyFilters(list, none({ country: "US", excludeAdr: true, q: "ADS-TEC" })), [ordinary[0]]);
});


test('법인세 금액 범위는 0·음수를 포함하고 미수집 종목은 제외한다', () => {
    const list = [-5, 0, 10, 20, null, undefined, ''].map((tax, index) => ({
        name: String(index), income_tax: tax == null || tax === '' ? tax : Number(tax) * 100_000_000,
    }));
    assert.deepEqual(names(applyFilters(list, none({ minIncomeTax: 0, maxIncomeTax: 10 }))), ['1', '2']);
    assert.deepEqual(names(applyFilters(list, none({ maxIncomeTax: 0 }))), ['0', '1']);
    assert.deepEqual(names(applyFilters(list, none({ minIncomeTax: -5, maxIncomeTax: -5 }))), ['0']);
    assert.deepEqual(applyFilters(list, none({ minIncomeTax: 20, maxIncomeTax: 10 })), []);
    assert.equal(applyFilters(list, none({ minIncomeTax: null, maxIncomeTax: null })).length, list.length);
});

test('미국 법인세 필터 단위는 백만 달러이다', () => {
    const list = [{ name: '경계', income_tax: 2_500_000 }, { name: '초과', income_tax: 3_000_000 }, { name: '누락' }];
    assert.deepEqual(names(applyFilters(list, none({ country: 'US', minIncomeTax: 2.5, maxIncomeTax: 2.5 }))), ['경계']);
});

test('법인세 입력·URL 복원은 0과 음수를 보존하고 빈 값은 해제한다', () => {
    assert.equal(parseIncomeTaxBound('0'), 0);
    assert.equal(parseIncomeTaxBound('-1.5'), -1.5);
    for (const raw of [null, undefined, '', ' ', 'NaN', 'Infinity']) assert.equal(parseIncomeTaxBound(raw), null);
});

test("member mail picks are written in the subscriber's language", () => {
    const rows = [
        { ticker: "005930", name: "삼성전자", country: "KR", eps: 1, net_income: 1, per: 9, pbr: 0.5, ncav_ratio: 0.5 },
        { ticker: "000001", name: "없는이름", country: "KR", eps: 1, net_income: 1, per: 8, pbr: 0.6, ncav_ratio: 0.5 },
    ];
    const build = { ...EMPTY_BUILD, pbr: 1, profit: 1 };
    const en = mailingPicks(rows, "KR", build, "en");
    assert.equal(en.stocks[0].name, "SAMSUNG ELECTRONICS CO,.LTD", "공시 영문 이름");
    assert.equal(en.stocks[1].name, "없는이름", "영문 이름이 없으면 원래 이름");
    assert.deepEqual(en.stocks[0].reasons, [{ label: "PBR", text: "#1" }]);
    assert.equal(en.name, "Low-PBR Profitable");
    assert.deepEqual(en.conditions, ["PBR ≤ 1x", "Exclude loss-makers"]);
    assert.deepEqual(en.funnel.map(step => step.label), ["All", "+ Value", "+ Quality"]);
    assert.deepEqual(en.trees.map(tree => [tree.label, tree.desc]), [["Value", "Buy cheap"], ["Quality", "Companies that earn"], ["Safety", "Avoid accidents"], ["Special", "Skip odd listings"]]);
    assert.equal(en.trees[1].tiers[0][0].icon, "EPS+");
    const ja = mailingPicks(rows, "KR", build, "ja");
    assert.equal(ja.stocks[0].name, "サムスン電子");
    assert.equal(ja.name, "低PBR 黒字");
    assert.deepEqual(mailingPicks(rows, "KR", build), mailingPicks(rows, "KR", build, "ko"), "언어가 없으면 한국어");
    assert.equal(mailingPicks([{ ...rows[0], ticker: "NVDA", name: "엔비디아", country: "US" }], "US", build, "en").stocks[0].name, "NVIDIA");
    assert.equal(mailingPicks([{ ...rows[0], ticker: "ZZZQ", name: "엔비디아", country: "US" }], "US", build, "en").stocks[0].name, "ZZZQ", "마스터에 없고 한글 이름뿐이면 티커");
});

test("member mail names US stocks from the broker master instead of repeating the ticker", () => {
    const build = { ...EMPTY_BUILD };
    const names = (locale: "ko" | "en" | "ja") => mailingPicks(["LGCL", "LX", "TSM"].map((ticker, index) =>
        ({ ticker, name: ticker, country: "US", ncav_ratio: 1 - index / 10 })), "US", build, locale).stocks.map(stock => stock.name);
    assert.deepEqual(names("ko"), ["루카스 GC", "레신핀테크 홀딩스(ADR)", "TSMC(ADR)"]);
    assert.deepEqual(names("en"), ["LUCAS GC", "LEXINFINTECH HOLDINGS", "TAIWAN SEMICONDUCTOR MANUFACTURING"]);
    assert.deepEqual(names("ja"), names("en"));
});

test("member mail drops US ADRs and holding companies even though scan rows carry only the ticker as name", async () => {
    const rows = ["LX", "AGMH", "LGCL"].map(ticker => ({ ticker, name: ticker, country: "US" }));
    const savedFetch = globalThis.fetch;
    const savedBase = process.env.NEXT_PUBLIC_API_URL;
    process.env.NEXT_PUBLIC_API_URL = "https://scan.test";
    globalThis.fetch = (async () => Response.json({ data: rows })) as typeof fetch;
    try {
        const scan = await loadMailingScan("US", "member-mailing");
        const special = { ...EMPTY_BUILD, preferred: 1, holding: 1, adr: 1 };
        assert.deepEqual(filterMailingScan(scan, "US", special).map(row => row.ticker), ["LGCL"]);
    } finally {
        globalThis.fetch = savedFetch;
        process.env.NEXT_PUBLIC_API_URL = savedBase;
    }
});
