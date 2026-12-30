import { buildRanks } from '@/lib/buildRanks';
import { CREATE_BUILD_RANKS, lastStoredDay, storeBuildRanks, type Statement } from '@/lib/buildRankStore';
import { lastScanDay, PAST_MONTHS, type ScanStock } from '@/lib/pastTrip';

type Prepared = { bind: (...values: string[]) => Prepared; run: () => Promise<unknown>; first: <T>() => Promise<T | null> };
type Env = {
    BACKEND: { fetch: (url: string) => Promise<Response> };
    DB: { prepare: (sql: string) => Prepared; batch: (statements: Prepared[]) => Promise<unknown> };
};

async function records<T>({ BACKEND }: Env, path = ''): Promise<T[]> {
    const response = await BACKEND.fetch(`https://backend/scan/months${path}?country=KR`);
    const body = response.ok ? await response.json() as { data?: T[] } : null;
    if (!Array.isArray(body?.data) || !body.data.length) throw new Error(`monthly record${path} answered ${response.status}`);
    return body.data;
}

export async function storeRanks(env: Env) {
    const prepare = ({ sql, params }: Statement) => env.DB.prepare(sql).bind(...params);
    await env.DB.prepare(CREATE_BUILD_RANKS).run();
    const names = (await records<string>(env)).sort().slice(-PAST_MONTHS);
    const newest = await records<ScanStock>(env, `/${names.at(-1)}`), asOf = lastScanDay(newest);
    const stored = await prepare(lastStoredDay('KR')).first<{ as_of: string | null }>();
    if (stored?.as_of === asOf) return `already stored ${asOf}`;
    const scans: ScanStock[][] = [];
    for (const name of names.slice(0, -1)) scans.push(await records<ScanStock>(env, `/${name}`));
    scans.push(newest);
    const ranks = buildRanks(names, scans);
    await env.DB.batch(storeBuildRanks('KR', asOf, ranks).map(prepare));
    return `stored ${asOf}: ${ranks.map(({ size, builds }) => `${size} picks ${builds} builds`).join(', ')}`;
}

export default {
    async scheduled(_: unknown, env: Env) {
        console.log(await storeRanks(env));
    },
};
