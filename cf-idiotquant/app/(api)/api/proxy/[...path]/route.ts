// src/app/api/proxy/[...path]/route.ts

export const runtime = 'edge';

import { auth } from "@/auth";
import { createBackendHeaders, ProxyIdentityError } from "@/lib/server/proxyIdentity";
import { requireResearchAccess } from "@/lib/server/researchAccess";
import { errorText, requestLocale } from "@/lib/server/requestLocale";
import { NextResponse } from "next/server";
import { PREVIEW_RESULT_LIMIT, PREVIEW_STRATEGIES, previewScanQuery } from "@/lib/researchPreview";

async function handleProxy(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
    const locale = requestLocale(req);
    const t = errorText(locale);
    try {
        const resolvedParams = await params;
        const pathArray = resolvedParams?.path || [];
        const path = pathArray.join('/');

        const session = await auth();
        const isWatchReview = path === 'user/likes/review';
        const isBilling = pathArray[0] === 'billing';
        const isAdminSandbox = isBilling && pathArray[1] === 'sandbox';
        const isMemberSandbox = isBilling && pathArray[1] === 'test';
        const isBillingSandbox = isAdminSandbox || isMemberSandbox;
        const isBillingAdmin = isAdminSandbox || (isBilling && pathArray[1] === 'admin') || path === 'billing/mailing/stocks';
        if (isBilling && ![
            'billing', 'billing/checkout', 'billing/confirm', 'billing/cancellation', 'billing/portal',
            'billing/admin', 'billing/admin/members', 'billing/admin/subscriptions', 'billing/admin/cancellation',
            'billing/mailing', 'billing/mailing/stocks', 'billing/payapp/refund', 'billing/admin/payapp-refunds', 'billing/admin/payapp-refunds/complete',
            'billing/sandbox', 'billing/sandbox/checkout', 'billing/sandbox/portal',
            'billing/test', 'billing/test/checkout', 'billing/test/portal',
        ].includes(path)) {
            return NextResponse.json({ success: false, error: t("billingPathMissing") }, { status: 404 });
        }
        if (isBilling && !session?.user?.id) {
            return NextResponse.json({ success: false, error: t("signInRequired") }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
        }
        if (isBillingAdmin && (session?.user as { role?: string } | undefined)?.role !== 'admin') {
            return NextResponse.json({ success: false, error: t("adminRequired") }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
        }
        if (isMemberSandbox && process.env.NEXT_PUBLIC_PADDLE_SANDBOX_CHECKOUT !== 'true') {
            return NextResponse.json({ success: false, error: t("testSubscriptionUnavailable") }, { status: 404 });
        }
        const billingWorkerUrl = isBillingSandbox ? process.env.BILLING_SANDBOX_WORKER_URL : process.env.BILLING_WORKER_URL;
        const billingSecret = isBillingSandbox ? process.env.BILLING_SANDBOX_INTERNAL_JWT_SECRET : process.env.BILLING_INTERNAL_JWT_SECRET;
        if (isBilling && (!billingWorkerUrl || !billingSecret)) {
            const error = t(isBillingSandbox ? "billingSandboxWorkerMissing" : "billingWorkerMissing");
            return NextResponse.json({ success: false, error }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
        }
        const urlObj = new URL(req.url);

        // 💡 [핵심 교정 1]: Next.js가 [...path] 구조 때문에 searchParams에 강제로 주입한 path 쿼리 제거
        urlObj.searchParams.delete("path");

        const method = req.method;
        const isGetOrHead = ['GET', 'HEAD'].includes(method);

        const scanPreview = path === "scan/preview";
        if (scanPreview) {
            const country = urlObj.searchParams.get("country");
            const strategy = PREVIEW_STRATEGIES.find(id => id === urlObj.searchParams.get("strategy"));
            if (method !== "GET" || (country !== "KR" && country !== "US") || !strategy) {
                return NextResponse.json({ success: false }, { status: 400 });
            }
            urlObj.search = previewScanQuery(country, strategy).toString();
        }

        const search = urlObj.search;

        const baseUrl = (isBilling ? billingWorkerUrl : process.env.NEXT_PUBLIC_API_URL)?.replace(/\/$/, "");
        if (!baseUrl) return NextResponse.json(
            { success: false, error: t("serverConfigPending") }, { status: 503 },
        );
        const backendUrl = `${baseUrl}/${scanPreview ? "scan/daily" : path}${search}`;
        const upstreamPath = new URL(backendUrl).pathname;
        const isTradingOperations = /^\/admin\/trading(?:\/|$)/.test(upstreamPath);
        const isOrderReview = /^\/trading\/order-reviews(?:\/|$)/.test(upstreamPath);
        if ((isOrderReview || isTradingOperations) && method === "POST" && req.headers.get("origin") !== urlObj.origin) {
            return NextResponse.json({ success: false, error: t("badRequest") }, { status: 403, headers: { "Cache-Control": "no-store" } });
        }
        if (isOrderReview && !session?.user?.id) {
            return NextResponse.json({ success: false, error: t("signInRequired") }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
        }
        if (isTradingOperations &&
            (session?.user as { role?: string } | undefined)?.role !== 'admin') {
            return NextResponse.json({ success: false, error: t("sessionNotAdmin"), code: "FRONTEND_ADMIN_REQUIRED" }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
        }
        const isWatchlistSample = isGetOrHead && /^\/scan\/daily\/ticker\/(?:005930|000660)$/.test(upstreamPath) &&
            search === "?limit=1";
        const isResearchScan = scanPreview || (!isWatchlistSample &&
            ((isGetOrHead && upstreamPath.startsWith("/stock/strategy/ncav")) ||
            /^\/(?:scan\/(?:daily|archive|portfolio)|ncav|dashboard\/(?:ncav|scan)|strategy\/(?:all|kr|us)\/ncav)(?:\/|$)/.test(upstreamPath)));
        if (isResearchScan) {
            const denied = await requireResearchAccess(session?.user?.id, locale);
            if (denied) return denied;
        }

        const backendHeaders = await createBackendHeaders(
            req.headers,
            isBilling ? { id: session?.user?.id } : session?.user as { id?: string; role?: string } | undefined,
            isBilling ? billingSecret : process.env.INTERNAL_JWT_SECRET,
            isTradingOperations || isBilling || isOrderReview,
            isResearchScan,
        );

        const fetchOptions: RequestInit = {
            method,
            headers: backendHeaders,
            ...((isTradingOperations || isBilling || isOrderReview || isResearchScan) ? { redirect: 'manual' as const } : {}),
            ...((isTradingOperations || isWatchReview || isOrderReview || isBilling || isResearchScan) ? { cache: 'no-store' as const } : {}),
        };

        /* 본문은 보낸 그대로 넘긴다.
         *
         * 예전에는 여기서 모든 non-GET 본문에 PDNO·buyOrSell·ORD_QTY 를 끼워 넣고,
         * 같은 값을 쿼리에서 지웠다. 주문 경로 하나를 맞추려던 것이 가계부·계산기·
         * 관심종목 요청에까지 주문 필드를 실어 보냈고, 그래서 워커 라우트마다
         * "필요한 키만 뽑아 쓴다"는 회피 코드가 붙었다.
         *
         * 옮겨줄 필요가 없다 — 워커의 주문 라우트는 이미 본문을 먼저 보고 없으면
         * 쿼리를 본다(bodyData.PDNO || url.searchParams.get("PDNO")). 국내 주문은
         * 본문에, 해외 주문은 쿼리에 값을 싣는데 양쪽 다 그대로 도착한다.
         *
         * 방향 정규화도 걷어냈다. 여기 있던 규칙은
         *   includes("buy") ? "buy" : "sell"
         * 라서 값이 비거나 깨지면 조용히 **매도**가 됐다. 워커는 buy/sell 둘 중
         * 하나로 읽히지 않으면 주문을 거절한다 — 틀린 주문을 내는 것보다 낫다.
         */
        if (!isGetOrHead) {
            fetchOptions.body = await req.text();
        }

        // 경로와 메서드만 남긴다. 본문에는 가계부 금액·메모가, 쿼리에는 가계부 주인의
        // user id(?owner=)가 실려 있어서 그대로 찍으면 로그가 곧 사본이 된다.
        console.log(`[Proxy] ${method} /${path}`);
        const response = await fetch(backendUrl, fetchOptions);
        if (isBilling && response.status >= 300 && response.status < 400) {
            return NextResponse.json({ success: false, error: t("billingWorkerRedirect") }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
        }

        if (scanPreview) {
            const result = response.ok ? await response.json() : null;
            if (result?.success !== true || !Array.isArray(result.data)) {
                return NextResponse.json({ success: false }, { status: 502 });
            }
            return NextResponse.json({ success: true, data: result.data.slice(0, PREVIEW_RESULT_LIMIT)
                .map(({ ticker, name, last_price, per, pbr }: { ticker: string; name: string; last_price?: number; per?: number; pbr?: number }) => ({ ticker, name, price: last_price, per, pbr })) }, { headers: { "Cache-Control": "private, no-store" } });
        }

        const newResponseHeaders = new Headers(response.headers);
        // 응답 본문 가공 및 압축 해제 전달을 위해 압축 관련 메타 헤더 제거
        newResponseHeaders.delete('content-encoding');
        newResponseHeaders.delete('content-length');
        if (isResearchScan) newResponseHeaders.set('Cache-Control', 'private, no-store');

        if (response.status >= 500) {
            const errText = await response.text();
            // 워커가 무엇 때문에 죽었는지("no such table …")는 남겨야 고칠 수 있다.
            // 다만 통째로 받아 적지는 않는다 — 오류 본문에 무엇이 실릴지는 워커 사정이다.
            console.error(`[Proxy] ${method} /${path} → ${response.status}:`, errText.slice(0, 300));
            return new NextResponse(errText, {
                status: response.status,
                headers: newResponseHeaders
            });
        }

        return new NextResponse(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers: newResponseHeaders,
        });

    } catch (error) {
        if (error instanceof ProxyIdentityError) {
            return NextResponse.json({ success: false, error: t(error.reason), code: error.code }, { status: error.status, headers: { 'Cache-Control': 'no-store' } });
        }
        console.error("Proxy Fatal Error:", error);
        return NextResponse.json(
            { success: false, error: t("serverUnreachable") },
            { status: 500 }
        );
    }
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PUT = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
