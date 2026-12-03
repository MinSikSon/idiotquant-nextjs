import assert from "node:assert/strict";
import { test } from "node:test";
import { dollarSources, getDollarRates } from "../app/(home)/marketData";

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
