import { BRANCHES, rankWork, type RankWork } from '@/lib/buildRanks';
import { CREATE_BUILD_RANKS, lastStoredDay, storeBuildRanks, type Statement } from '@/lib/buildRankStore';
import { lastScanDay, PAST_MONTHS, type ScanStock } from '@/lib/pastTrip';

const STOCKS_PER_TURN = 40e6;
const RUN_BYTES_PER_ROW = 1e6;

type Prepared = { bind: (...values: string[]) => Prepared; run: () => Promise<unknown>; first: <T>() => Promise<T | null> };
type Storage = {
    sql: { exec: <T = unknown>(query: string, ...values: (string | number | ArrayBuffer)[]) => Iterable<T> };
    transactionSync: (change: () => void) => void;
    setAlarm: (time: number) => Promise<void>;
};
type Env = {
    BACKEND: { fetch: (url: string) => Promise<Response> };
    DB: { prepare: (sql: string) => Prepared; batch: (statements: Prepared[]) => Promise<unknown> };
    RANKER: { idFromName: (name: string) => unknown; get: (id: unknown) => { fetch: (url: string) => Promise<Response> } };
};
type Progress = { as_of: string; branch: number };
type Resumed = Progress & { work: RankWork; saved: number[] };

export class BuildRanker {
    private readonly storage: Storage;
    private readonly env: Env;
    private resumed: Resumed | null = null;

    constructor(state: { storage: Storage }, env: Env) {
        this.storage = state.storage;
        this.env = env;
        this.storage.sql.exec('CREATE TABLE IF NOT EXISTS progress (as_of TEXT NOT NULL, branch INTEGER NOT NULL)');
        this.storage.sql.exec('CREATE TABLE IF NOT EXISTS runs (id INTEGER PRIMARY KEY, slot INTEGER NOT NULL, data BLOB NOT NULL)');
    }

    async fetch() {
        await this.env.DB.prepare(CREATE_BUILD_RANKS).run();
        const newest = await this.newestDay(), stored = await this.prepare(lastStoredDay('KR')).first<{ as_of: string | null }>();
        if (stored?.as_of === newest) return new Response(`already stored ${newest}`);
        if (this.progress()?.as_of !== newest) this.restart(newest);
        await this.storage.setAlarm(Date.now());
        return new Response(`calculating ${newest} from branch ${this.progress()?.branch}`);
    }

    async alarm() {
        const progress = this.progress();
        if (!progress) return;
        const current = this.resumed?.as_of === progress.as_of && this.resumed.branch === progress.branch ? this.resumed : await this.resume(progress);
        this.resumed = current;
        if (current.branch < BRANCHES) {
            this.calculate(current);
            await this.storage.setAlarm(Date.now());
            return;
        }
        const ranks = current.work.ranks();
        await this.env.DB.batch(storeBuildRanks('KR', current.as_of, ranks).map(statement => this.prepare(statement)));
        this.storage.sql.exec('DELETE FROM progress');
        this.storage.sql.exec('DELETE FROM runs');
        this.resumed = null;
        console.log(`stored ${current.as_of}: ${ranks.map(({ size, builds }) => `${size} picks ${builds} builds`).join(', ')}`);
    }

    private calculate(current: Resumed) {
        const { work, saved } = current, from = current.branch;
        let branch = from;
        for (let seen = 0; branch < BRANCHES && seen < STOCKS_PER_TURN; branch++) seen += work.visit(branch);
        const found = work.found();
        this.storage.transactionSync(() => {
            found.forEach((_, slot) => {
                const bytes = work.runsFrom(slot, saved[slot]), width = work.width * Int32Array.BYTES_PER_ELEMENT;
                const step = Math.floor(RUN_BYTES_PER_ROW / width) * width;
                for (let at = 0; at < bytes.byteLength; at += step) {
                    this.storage.sql.exec('INSERT INTO runs (slot, data) VALUES (?, ?)', slot, bytes.buffer.slice(at, at + step));
                }
            });
            this.storage.sql.exec('UPDATE progress SET branch = ?', branch);
        });
        current.branch = branch;
        current.saved = found;
        console.log(`branches ${from}-${branch} of ${BRANCHES}`);
    }

    private async resume({ as_of, branch }: Progress): Promise<Resumed> {
        const names = await this.monthNames(), scans: ScanStock[][] = [];
        for (const name of names) scans.push(await this.records<ScanStock>(`/${name}`));
        const newest = lastScanDay(scans.at(-1)!), work = rankWork(names, scans);
        if (newest !== as_of) {
            this.restart(newest);
            return { as_of: newest, branch: 0, work, saved: work.found() };
        }
        for (const { slot, data } of this.storage.sql.exec<{ slot: number; data: ArrayBuffer }>('SELECT slot, data FROM runs ORDER BY id')) work.restore(slot, new Int32Array(data));
        return { as_of, branch, work, saved: work.found() };
    }

    private restart(asOf: string) {
        this.resumed = null;
        this.storage.transactionSync(() => {
            this.storage.sql.exec('DELETE FROM progress');
            this.storage.sql.exec('DELETE FROM runs');
            this.storage.sql.exec('INSERT INTO progress (as_of, branch) VALUES (?, 0)', asOf);
        });
    }

    private progress = (): Progress | undefined => [...this.storage.sql.exec<Progress>('SELECT as_of, branch FROM progress')][0];

    private prepare = ({ sql, params }: Statement) => this.env.DB.prepare(sql).bind(...params);

    private monthNames = async () => (await this.records<string>()).sort().slice(-PAST_MONTHS);

    private newestDay = async () => lastScanDay(await this.records<ScanStock>(`/${(await this.monthNames()).at(-1)}`));

    private async records<T>(path = ''): Promise<T[]> {
        const response = await this.env.BACKEND.fetch(`https://backend/scan/months${path}?country=KR`);
        const body = response.ok ? await response.json() as { data?: T[] } : null;
        if (!Array.isArray(body?.data) || !body.data.length) throw new Error(`monthly record${path} answered ${response.status}`);
        return body.data;
    }
}

const worker = {
    async scheduled(_: unknown, { RANKER }: Env) {
        const response = await RANKER.get(RANKER.idFromName('KR')).fetch('https://ranker/');
        console.log(await response.text());
    },
};
export default worker;
