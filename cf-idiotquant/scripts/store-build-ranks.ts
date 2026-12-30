import { buildRanks } from '@/lib/buildRanks';
import { CREATE_BUILD_RANKS, lastStoredDay, storeBuildRanks, type Statement } from '@/lib/buildRankStore';
import { lastScanDay, PAST_MONTHS, type ScanStock } from '@/lib/pastTrip';

const MONTHS_URL = 'https://idiotquant.com/api/proxy/scan/months';
const onlyNew = process.argv.includes('--only-new'), dryRun = process.argv.includes('--dry-run');

function setting(name: string) {
    const value = process.env[name];
    if (!value) throw new Error(`${name} is not set`);
    return value;
}

async function records<T>(path = ''): Promise<T[]> {
    const response = await fetch(`${MONTHS_URL}${path}?country=KR`, { signal: AbortSignal.timeout(60_000) });
    const body = response.ok ? await response.json() : null;
    if (!Array.isArray(body?.data) || !body.data.length) throw new Error(`monthly record${path} answered ${response.status}`);
    return body.data;
}

async function query({ sql, params }: Statement): Promise<Record<string, unknown>[]> {
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${setting('CLOUDFLARE_ACCOUNT_ID')}/d1/database/${setting('CLOUDFLARE_D1_DATABASE_ID')}/query`, {
        method: 'POST', body: JSON.stringify({ sql, params }), signal: AbortSignal.timeout(60_000),
        headers: { Authorization: `Bearer ${setting('CLOUDFLARE_D1_TOKEN')}`, 'Content-Type': 'application/json' },
    });
    const body = await response.json();
    if (!body.success) throw new Error(`D1 answered ${response.status}: ${JSON.stringify(body.errors)}`);
    return body.result[0].results;
}

if (!dryRun) await query({ sql: CREATE_BUILD_RANKS });
const names = (await records<string>()).sort().slice(-PAST_MONTHS);
const newest = await records<ScanStock>(`/${names.at(-1)}`), asOf = lastScanDay(newest);
const stored = onlyNew && !dryRun ? (await query(lastStoredDay('KR')))[0]?.as_of : null;

if (stored === asOf) {
    console.log(`already stored: ${asOf}`);
} else {
    const scans: ScanStock[][] = [];
    for (const name of names.slice(0, -1)) scans.push(await records<ScanStock>(`/${name}`));
    const started = performance.now(), ranks = buildRanks(names, [...scans, newest]);
    console.log(`calculated in ${Math.round((performance.now() - started) / 1000)}s from ${names[0]} to ${names.at(-1)} (${asOf})`);
    for (const { size, builds, periods } of ranks) console.log(`${size} picks: ${builds} builds, ${periods.length} periods`);
    if (dryRun) {
        const { writeFile } = await import('node:fs/promises');
        await writeFile(setting('BUILD_RANKS_FILE'), JSON.stringify(ranks));
    } else {
        for (const statement of storeBuildRanks('KR', asOf, ranks)) await query(statement);
        console.log('stored');
    }
}
