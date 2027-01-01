import { readDiscoveryCode, recipeNodes } from "@/app/(screener)/screener/discovery";
import { GEARS, isPlus } from "@/app/(screener)/screener/land/forge";
import type { LandId } from "@/app/(screener)/screener/land/grid";
import type { HeroGear } from "@/app/(screener)/screener/land/heroes";
import { isStar } from "@/app/(screener)/screener/land/realm";
import { heroStance, landSkill, type HeroForm, type HeroSkillId } from "@/app/(screener)/screener/land/skills";
import { BOARDS, reachesMapEnd, type BoardId, type Ranking, type RankRow, type WorldHero, type WorldLands, type WorldMe } from "@/app/(screener)/screener/land/worldRules";
import { readStoredScreenerBuild } from "@/app/(screener)/screener/savedBuild";
import { attendanceLevel } from "@/lib/attendance";
import type { ExpeditionDatabase } from "@/lib/server/expedition";

export const SNAPSHOT_MS = 5 * 60_000;
export const LANDS_MS = 60 * 60_000;
export const RANKS_SHOWN = 10;

type Scores = Record<BoardId, number | null>;
type HeroRow = Scores & { user_id: string; named: number; form: HeroForm; worn: string };
type Shared = Record<BoardId, { top: (WorldHero & { id: string; score: number })[]; counts: Record<string, number> }>;

const TABLES = [
    `CREATE TABLE IF NOT EXISTS world_heroes (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    named INTEGER NOT NULL DEFAULT 0,
    form TEXT NOT NULL,
    worn TEXT NOT NULL,
    level INTEGER,
    lands INTEGER,
    gear INTEGER,
    updated_at INTEGER NOT NULL
)`,
    `CREATE TABLE IF NOT EXISTS world_ranks (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    made_at INTEGER NOT NULL,
    body TEXT
)`,
    "INSERT OR IGNORE INTO world_ranks (id, made_at) VALUES (1, 0)",
    `CREATE TABLE IF NOT EXISTS world_lands (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    made_at INTEGER NOT NULL,
    body TEXT
)`,
    "INSERT OR IGNORE INTO world_lands (id, made_at) VALUES (1, 0)",
];
const COLUMNS = "user_id, named, form, worn, level, lands, gear";

const isMissingTable = (failure: unknown) => /no such table/i.test(String(failure));
const unlessMissing = <T>(read: Promise<T>, fallback: T) => read.catch(failure => {
    if (!isMissingTable(failure)) throw failure;
    return fallback;
});

const makeTables = (db: ExpeditionDatabase) => db.batch(TABLES.map(query => db.prepare(query)));

const heroRow = (db: ExpeditionDatabase, userId: string) => db.prepare(`SELECT ${COLUMNS} FROM world_heroes WHERE user_id = ?`).bind(userId).first<HeroRow>();

export const isWorldOpen = async (db: ExpeditionDatabase, userId: string) => !!await unlessMissing(heroRow(db, userId), null);

async function readHero(db: ExpeditionDatabase, userId: string) {
    try {
        return await heroRow(db, userId);
    } catch (failure) {
        if (!isMissingTable(failure)) throw failure;
        await makeTables(db);
        return null;
    }
}

function landsIn(row: { code: string; view: string } | null): LandId[] {
    const saved = row && readStoredScreenerBuild(row), recipe = saved && readDiscoveryCode(saved.code)?.recipe;
    return recipe ? [...recipeNodes(recipe)] : [];
}

async function builtLands(db: ExpeditionDatabase, userId: string) {
    return landsIn(await unlessMissing(db.prepare("SELECT code, view FROM user_screener_builds WHERE user_id = ?").bind(userId).first<{ code: string; view: string }>(), null));
}

const nicknameOf = async (db: ExpeditionDatabase, userId: string) =>
    (await unlessMissing(db.prepare("SELECT nickname FROM user_nicknames WHERE user_id = ?").bind(userId).first<{ nickname: string }>(), null))?.nickname ?? null;

async function syncHero(db: ExpeditionDatabase, userId: string, now: number, joining?: BoardId): Promise<HeroRow | null> {
    const [before, built] = await Promise.all([readHero(db, userId), builtLands(db, userId)]);
    if (!before && !reachesMapEnd(built)) return null;
    const [attendance, gears] = await Promise.all([
        unlessMissing(db.prepare("SELECT xp FROM user_attendance WHERE user_id = ?").bind(userId).first<{ xp: number }>(), null),
        unlessMissing(db.prepare("SELECT gear, plus FROM screener_forge_gear WHERE user_id = ?").bind(userId).all<{ gear: HeroSkillId; plus: number }>(), { results: [] }),
    ]);
    const worn = gears.results.filter(({ gear, plus }) => GEARS.includes(gear) && isPlus(plus)).sort((a, b) => GEARS.indexOf(a.gear) - GEARS.indexOf(b.gear));
    const scores: Record<BoardId, number> = { level: attendanceLevel(attendance?.xp ?? 0).level, lands: built.length, gear: worn.reduce((sum, { plus }) => sum + plus, 0) };
    const scoreOn = (board: BoardId) => before?.[board] != null || board === joining ? scores[board] : null;
    const hero: HeroRow = {
        user_id: userId, named: before?.named ?? 0, form: heroStance(new Set(built)).form, worn: JSON.stringify(Object.fromEntries(worn.map(({ gear, plus }) => [gear, plus]))),
        level: scoreOn("level"), lands: scoreOn("lands"), gear: scoreOn("gear"),
    };
    if (before && before.form === hero.form && before.worn === hero.worn && BOARDS.every(board => before[board] === hero[board])) return before;
    await db.prepare(`INSERT INTO world_heroes (user_id, form, worn, level, lands, gear, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (user_id) DO UPDATE SET form = excluded.form, worn = excluded.worn, level = excluded.level, lands = excluded.lands, gear = excluded.gear, updated_at = excluded.updated_at`)
        .bind(userId, hero.form, hero.worn, hero.level, hero.lands, hero.gear, now).run();
    return hero;
}

const lookOf = (hero: HeroRow, name: string | null): WorldHero => ({ name, form: hero.form, gear: JSON.parse(hero.worn) as HeroGear });

async function gatherRanks(db: ExpeditionDatabase): Promise<Shared> {
    const rows = (await db.prepare(`SELECT ${COLUMNS} FROM world_heroes ORDER BY updated_at`).all<HeroRow>()).results;
    const boards = BOARDS.map(board => {
        const ranked = rows.filter(row => row[board] != null).sort((a, b) => b[board]! - a[board]!), counts: Record<string, number> = {};
        for (const row of ranked) counts[row[board]!] = (counts[row[board]!] ?? 0) + 1;
        return { board, counts, top: ranked.slice(0, RANKS_SHOWN) };
    });
    const named = [...new Set(boards.flatMap(({ top }) => top.filter(row => row.named).map(row => row.user_id)))];
    const names = named.length ? (await unlessMissing(db.prepare(`SELECT user_id, nickname FROM user_nicknames WHERE user_id IN (${named.map(() => "?").join()})`)
        .bind(...named).all<{ user_id: string; nickname: string }>(), { results: [] })).results : [];
    return Object.fromEntries(boards.map(({ board, counts, top }) => [board, {
        counts, top: top.map(row => ({ id: row.user_id, score: row[board]!, ...lookOf(row, names.find(({ user_id }) => user_id === row.user_id)?.nickname ?? null) })),
    }])) as Shared;
}

async function gatherLands(db: ExpeditionDatabase): Promise<WorldLands> {
    const lands = Object.fromEntries(GEARS.map(gear => [gear, 0])) as WorldLands;
    const builds = (await unlessMissing(db.prepare("SELECT code, view, COUNT(*) AS people FROM user_screener_builds GROUP BY code, view").all<{ code: string; view: string; people: number }>(), { results: [] })).results;
    for (const { people, ...build } of builds) for (const land of landsIn(build)) {
        const skill = isStar(land) && landSkill(land);
        if (skill) lands[skill] += people;
    }
    return lands;
}

type SharedTable = "world_ranks" | "world_lands";

async function storedBody(db: ExpeditionDatabase, table: SharedTable) {
    return (await db.prepare(`SELECT body FROM ${table} WHERE id = ?`).bind(1).first<{ body: string | null }>())?.body ?? null;
}

async function shared<T>(db: ExpeditionDatabase, table: SharedTable, every: number, now: number, gather: (db: ExpeditionDatabase) => Promise<T>): Promise<T> {
    const claim = () => db.prepare(`UPDATE ${table} SET made_at = ? WHERE id = 1 AND made_at <= ? RETURNING id`).bind(now, now - every).first();
    const due = await claim().catch(async failure => {
        if (!isMissingTable(failure)) throw failure;
        await makeTables(db);
        return claim();
    });
    const body = due ? null : await storedBody(db, table);
    if (body) return JSON.parse(body) as T;
    const fresh = await gather(db);
    await db.prepare(`UPDATE ${table} SET body = ? WHERE id = 1`).bind(JSON.stringify(fresh)).run();
    return fresh;
}

const aheadOf = (score: number, counts: Record<string, number>) => Object.entries(counts).reduce((sum, [other, count]) => sum + (Number(other) > score ? count : 0), 0);

export async function enterWorld(db: ExpeditionDatabase, userId: string, now = Date.now()): Promise<WorldMe | "closed"> {
    const hero = await syncHero(db, userId, now);
    if (!hero) return "closed";
    const [name, lands] = await Promise.all([nicknameOf(db, userId), shared(db, "world_lands", LANDS_MS, now, gatherLands)]);
    return { ...lookOf(hero, name), isNamed: hero.named === 1, hasName: !!name, lands };
}

export async function joinRanking(db: ExpeditionDatabase, userId: string, board: BoardId, now = Date.now()): Promise<Ranking | "closed"> {
    const hero = await syncHero(db, userId, now, board);
    if (!hero) return "closed";
    const { top, counts } = (await shared(db, "world_ranks", SNAPSHOT_MS, now, gatherRanks))[board], score = hero[board]!;
    const listed = top.find(({ id }) => id === userId), others = { ...counts };
    if (listed) others[listed.score] -= 1;
    const mine: RankRow = { ...lookOf(hero, null), score, rank: aheadOf(score, others) + 1, isMe: true };
    const rivals = top.filter(({ id }) => id !== userId).map(({ id: _, ...rival }): RankRow => ({ ...rival, rank: aheadOf(rival.score, others) + 1 + (score > rival.score ? 1 : 0), isMe: false }));
    return { mine, top: [...rivals, mine].sort((a, b) => b.score - a.score).slice(0, RANKS_SHOWN) };
}

async function hideName(db: ExpeditionDatabase, userId: string) {
    const body = await storedBody(db, "world_ranks");
    if (!body) return;
    const shared = JSON.parse(body) as Shared;
    for (const board of BOARDS) for (const hero of shared[board].top) if (hero.id === userId) hero.name = null;
    await db.prepare("UPDATE world_ranks SET body = ? WHERE id = 1 AND body = ?").bind(JSON.stringify(shared), body).run();
}

export async function showName(db: ExpeditionDatabase, userId: string, isNamed: boolean): Promise<{ isNamed: boolean } | "closed" | "nameless"> {
    if (!await readHero(db, userId)) return "closed";
    if (isNamed && !await nicknameOf(db, userId)) return "nameless";
    await db.prepare("UPDATE world_heroes SET named = ? WHERE user_id = ?").bind(isNamed ? 1 : 0, userId).run();
    if (!isNamed) await hideName(db, userId);
    return { isNamed };
}
