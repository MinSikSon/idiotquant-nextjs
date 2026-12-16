import { auth } from '@/auth';
import { compareIndustry } from '@/lib/research/industryComparison';
import { createBackendHeaders } from '@/lib/server/proxyIdentity';
import { requireResearchAccess } from '@/lib/server/researchAccess';
import { requestLocale } from '@/lib/server/requestLocale';
import { scanPath, valuationDate } from '@/lib/utils/newsletterValuation';

export const runtime = 'edge';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const country = searchParams.get('country');
    const ticker = searchParams.get('ticker')?.trim().toUpperCase() ?? '';
    if ((country !== 'KR' && country !== 'US') || !/^[A-Z0-9][A-Z0-9.\-]{0,14}$/.test(ticker)) {
        return Response.json({ success: false }, { status: 400, headers });
    }

    const user = (await auth())?.user;
    const denied = await requireResearchAccess(user?.id, requestLocale(request));
    if (denied) return denied;
    if (!user?.id) return Response.json({ success: false }, { status: 401, headers });

    try {
        const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '');
        if (!base) return Response.json({ success: false }, { status: 503, headers });
        const workerHeaders = await createBackendHeaders(new Headers(), user, process.env.INTERNAL_JWT_SECRET, true, true);
        const signal = AbortSignal.timeout(10_000);
        const scan = async (path: string) => {
            const response = await fetch(base + path, { headers: workerHeaders, signal, cache: 'no-store', redirect: 'manual' });
            if (!response.ok) throw new Error('Scan request failed');
            const payload = await response.json();
            if (payload?.success !== true || !Array.isArray(payload.data)) throw new Error('Invalid scan response');
            return payload;
        };
        const latest = await scan(scanPath({ market: country, ticker }, 'latest'));
        const date = valuationDate(latest.data[0]?.scan_date);
        if (!date) return Response.json({ data: null }, { headers });

        // The cached “latest” list serves screener candidates. The dated scan also includes stocks outside that list.
        const query = new URLSearchParams({ country, date: date.replaceAll('-', ''), strategy: 'all',
            limit: '2500', sort: 'ncav_ratio', order: 'desc' });
        const snapshot = await scan(`/scan/daily?${query}`);
        const complete = snapshot.meta?.matched === snapshot.data.length;
        return Response.json({ data: complete ? compareIndustry(snapshot.data, country, ticker) : null }, { headers });
    } catch {
        return Response.json({ success: false }, { status: 502, headers });
    }
}
