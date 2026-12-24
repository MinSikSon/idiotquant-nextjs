import { loadNewsletterHistory } from "@/lib/server/newsletterHistory";
import { isMailingLocale, loadMailingScan, screenerMailingPicks } from "@/lib/server/mailingScan";
import { readMailedBuildCode } from "@/app/(screener)/screener/savedBuild";
import { expeditionDatabase, expeditionMail } from "@/lib/server/expedition";
import { newsletterMarketBase } from "@/lib/server/newsletterMarket";
import { createBackendHeaders } from "@/lib/server/proxyIdentity";
import { latestCompletedQuarter, parseStockKey, seoulDate, valuationQuarters } from "@/lib/utils/newsletterValuation";
import { jwtVerify } from "jose";
import { valuationModels } from "@/lib/utils/valuationModels";
import { valuationSummary } from "@/lib/utils/valuationSummary";

export const runtime = "edge";

const EXPEDITIONS_PER_REQUEST = 4;
const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
    const secret = process.env.BILLING_INTERNAL_JWT_SECRET;
    if (!secret) return new Response(null, { status: 503, headers });
    try {
        const token = request.headers.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
        if (!token) return new Response(null, { status: 401, headers });
        await jwtVerify(token, new TextEncoder().encode(secret), {
            algorithms: ["HS256"],
            audience: "watchlist-valuation",
            issuer: "idiotquant-billing",
            requiredClaims: ["exp"],
        });
    } catch {
        return new Response(null, { status: 401, headers });
    }

    const { searchParams } = new URL(request.url);
    const market = searchParams.get("market");
    if (searchParams.get("mode") === "expeditions") {
        const accounts = (searchParams.get("accounts") ?? "").split(",").filter(Boolean);
        const locale = searchParams.get("locale") ?? "ko", db = expeditionDatabase();
        if (!accounts.length || accounts.length > EXPEDITIONS_PER_REQUEST || !isMailingLocale(locale)) return new Response(null, { status: 400, headers });
        if (!db) return new Response(null, { status: 503, headers });
        const mails = await Promise.allSettled(accounts.map(async account => [account, await expeditionMail(db, account, locale)] as const));
        return Response.json(Object.fromEntries(mails.flatMap(result => result.status === "fulfilled" && result.value[1] ? [result.value] : [])), { headers });
    }
    if (searchParams.get("mode") === "screener-picks") {
        const builds = [...new Set((searchParams.get("builds") ?? "").split(",").filter(Boolean))];
        const locale = searchParams.get("locale") ?? "ko";
        if ((market !== "KR" && market !== "US") || builds.length === 0 || builds.length > 100 || !isMailingLocale(locale)) {
            return new Response(null, { status: 400, headers });
        }
        try {
            const rows = await loadMailingScan(market, "member-mailing");
            return Response.json(Object.fromEntries(builds.flatMap(code => {
                const saved = readMailedBuildCode(code);
                return saved ? [[code, screenerMailingPicks(rows, market, saved.recipe, locale)]] : [];
            })), { headers });
        } catch {
            return new Response(null, { status: 502, headers });
        }
    }
    const ticker = searchParams.get("ticker") ?? "";
    const stock = parseStockKey(`${market}:${ticker}`);
    if (!stock) return new Response(null, { status: 400, headers });
    const isUs = stock.market === "US";

    if (searchParams.get("history") === "quarterly") {
        const marketBase = newsletterMarketBase();
        if (!marketBase) return new Response(null, { status: 503, headers });
        const now = Date.now();
        const through = latestCompletedQuarter(seoulDate(now));
        try {
            const secret = process.env.INTERNAL_JWT_SECRET;
            const identity = secret
                ? await createBackendHeaders(new Headers(), { id: "member-mailing" }, secret, true, true)
                : undefined;
            const quarterCount = 12;
            const { data } = await loadNewsletterHistory(stock, marketBase, identity, now, through, quarterCount);
            const quarters = valuationQuarters(data, through).slice(-quarterCount).map(({ end, snapshot }) => {
                const models = new Map(snapshot?.models.map(model => [model.label, model.targetPrice]));
                return { end, price: snapshot?.price ?? null, srim: models.get("SRIM") ?? null,
                    per: models.get("PER") ?? null, ncav: models.get("NCAV") ?? null,
                    lossMaking: snapshot?.lossMaking === true, sharesGap: snapshot?.sharesGap ?? null };
            });
            return Response.json({ quarters }, { headers });
        } catch {
            return new Response(null, { status: 502, headers });
        }
    }
    const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
    if (!base) return new Response(null, { status: 503, headers });

    const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
    const sources = isUs ? {
        usDetail: "/uapi/overseas-price/v1/quotations/price-detail",
        finnhubData: "/finnhub/api/v1/stock/financials-reported",
    } : {
        kiPrice: "/uapi/domestic-stock/v1/quotations/inquire-price",
        kiChart: "/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice",
        kiBS: "/uapi/domestic-stock/v1/finance/balance-sheet",
        kiIS: "/uapi/domestic-stock/v1/finance/income-statement",
    };
    const results = await Promise.allSettled(Object.entries(sources).map(async ([key, path]) => {
        const url = new URL(base + path);
        url.searchParams.set("PDNO", ticker);
        if (key === "kiChart") {
            url.searchParams.set("FID_INPUT_DATE_1", "20170101");
            url.searchParams.set("FID_INPUT_DATE_2", date);
        }
        const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
        if (!response.ok) throw new Error("market_data_unavailable");
        const result = await response.json();
        if (result?.success === false || (key !== "finnhubData" && result?.rt_cd !== "0")) {
            throw new Error("market_data_unavailable");
        }
        return [key, result] as const;
    }));
    const data = Object.fromEntries(results.flatMap(result =>
        result.status === "fulfilled" ? [result.value] : []
    ));
    const price = Number(isUs ? data.usDetail?.output?.last : data.kiPrice?.output?.stck_prpr);
    const targets = new Map(valuationSummary(valuationModels(data, isUs))
        .map(({ type, targetPrice }) => [type, targetPrice]));
    const models = isUs ? ["NCAV", "SRIM", "PEG", "DCF", "PER"] : ["NCAV", "PBR", "SRIM", "PER"];

    return Response.json({
        price: Number.isFinite(price) && price > 0 ? price : null,
        targets: models.map(type => ({ type, price: targets.get(type) ?? null })),
    }, { headers });
}
