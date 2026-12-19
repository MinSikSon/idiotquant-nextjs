import assert from "node:assert/strict";
import { test } from "node:test";
import { dollarSources, fedMoneyUrl, getDollarHistory, getDollarRates, getMoneySupply } from "../app/(home)/marketData";

test("home exchange rates and average use the Fed when FRED is unavailable", async (t) => {
    const fetchRates = t.mock.method(globalThis, "fetch", async (url: URL | string) => {
        if (String(url) !== dollarSources.fed.url) return new Response(null, { status: 403 });
        return new Response(`
            <tr><th>24-NOV-23</th><td>900.00</td></tr>
            <tr><th>27-NOV-23</th><td>1200.00</td></tr>
            <tr><th>25-NOV-26</th><td>1300.00</td></tr>
            <tr><th>26-NOV-26</th><td>ND</td></tr>
            <tr><th>27-NOV-26</th><td>1400.00</td></tr>
        `);
    });

    assert.deepEqual(await getDollarRates(), {
        source: "fed",
        date: "2026-11-27",
        startDate: "2023-11-27",
        rate: 1400,
        previousRate: 1300,
        average: 1300,
    });
    assert.equal(fetchRates.mock.callCount(), 2);
});

test("home still shows dated exchange rates when both sources are unavailable", async (t) => {
    t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));

    const rates = await getDollarRates();
    assert.equal(rates.saved, true);
    assert.equal(rates.source, "fed");
    assert.equal(rates.date, "2026-11-27");
    assert.equal(rates.rate, 1332.74);
    assert.equal(rates.average.toFixed(2), "1404.02");
});

test("home money supply turns Korean and US M2 levels into year-over-year growth", async (t) => {
    process.env.ECOS_API_KEY = "test-key";
    t.after(() => { delete process.env.ECOS_API_KEY; });
    t.mock.method(globalThis, "fetch", async (url: URL | string) => {
        if (String(url).startsWith("https://ecos.bok.or.kr/api/StatisticSearch/test-key/json/kr/1/1000/161Y006/M/200310/")) {
            return Response.json({ StatisticSearch: { row: [
                { TIME: "202509", DATA_VALUE: "4000000" },
                { TIME: "202510", DATA_VALUE: "4056854.5" },
                { TIME: "202609", DATA_VALUE: "4200000" },
                { TIME: "202610", DATA_VALUE: "4286535.7" },
            ] } });
        }
        if (String(url) !== fedMoneyUrl) return new Response(null, { status: 404 });
        return new Response([
            '"Series Description","M2; Not seasonally adjusted","M2; Seasonally adjusted"',
            '"Unit:","Currency","Currency"',
            '"Time Period","M2_N.M","M2.M"',
            "2025-10,19900.0,20000.0",
            "2026-09,20900.0,",
            "2026-10,20950.0,21000.0",
        ].join("\n"));
    });

    const { kr, us } = await getMoneySupply();
    assert.deepEqual(kr.map(({ month, yoy }) => [month, yoy.toFixed(2)]), [["2026-09", "5.00"], ["2026-10", "5.66"]]);
    assert.deepEqual(us.map(({ month, amount, yoy }) => [month, amount, yoy.toFixed(2)]), [["2026-10", 21000, "5.00"]]);
});

test("home money supply skips Korea without an ECOS key and survives failed sources", async (t) => {
    delete process.env.ECOS_API_KEY;
    const fetchMoney = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));

    assert.deepEqual(await getMoneySupply(), { kr: [], us: [] });
    assert.equal(fetchMoney.mock.callCount(), 1);
});

test("home exchange rate history keeps three years of daily rates and averages every month", async (t) => {
    t.mock.method(globalThis, "fetch", async (url: URL | string) => String(url) === dollarSources.fed.url ? new Response(null, { status: 503 }) : new Response([
        "observation_date,DEXKOUS",
        "2002-12-31,1200.00",
        "2003-01-02,1000.00",
        "2003-01-03,1100.00",
        "2023-11-24,1300.00",
        "2023-11-28,1310.00",
        "2026-11-26,",
        "2026-11-27,1400.00",
    ].join("\n")));

    assert.deepEqual(await getDollarHistory(), {
        daily: [{ date: "2023-11-28", rate: 1310 }, { date: "2026-11-27", rate: 1400 }],
        monthly: [{ date: "2003-01", rate: 1050 }, { date: "2023-11", rate: 1305 }, { date: "2026-11", rate: 1400 }],
    });
});

test("home exchange rate history asks the Fed first and shows an empty chart when every source fails", async (t) => {
    const fetchHistory = t.mock.method(globalThis, "fetch", async (url: URL | string) => {
        if (String(url) !== dollarSources.fed.url) return new Response(null, { status: 503 });
        return new Response("<tr><th>27-NOV-26</th><td>1400.00</td></tr>");
    });
    assert.deepEqual(await getDollarHistory(), { daily: [{ date: "2026-11-27", rate: 1400 }], monthly: [{ date: "2026-11", rate: 1400 }] });
    assert.equal(fetchHistory.mock.callCount(), 1);

    t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
    assert.deepEqual(await getDollarHistory(), { daily: [], monthly: [] });
});
