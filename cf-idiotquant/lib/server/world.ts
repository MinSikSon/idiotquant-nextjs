import { readDiscoveryCode, recipeNodes } from "@/app/(screener)/screener/discovery";
import { GEARS, isPlus } from "@/app/(screener)/screener/land/forge";
import { LAND_IDS, type LandId } from "@/app/(screener)/screener/land/grid";
import type { HeroGear } from "@/app/(screener)/screener/land/heroes";
import { heroStance, type HeroSkillId } from "@/app/(screener)/screener/land/skills";
import { bestCondition, GREETINGS, reachesMapEnd, standsOn, type Greeting, type WorldHero, type WorldView } from "@/app/(screener)/screener/land/worldRules";
import { readStoredScreenerBuild } from "@/app/(screener)/screener/savedBuild";
import { attendanceLevel } from "@/lib/attendance";
import type { ExpeditionDatabase } from "@/lib/server/expedition";

export const SNAPSHOT_MS = 5 * 60_000;
export const HEROES_SHOWN = 30;

type MemberRow = { lands: string; land: LandId; named: number; greeting: string | null };
type HeroRow = MemberRow & { user_id: string };
type GearRow = { user_id: string; gear: HeroSkillId; plus: number };
type Snapshot = Pick<WorldView, "members" | "lands"> & { heroes: (WorldHero & { id: string })[] };
export type WorldLook = { isNamed?: boolean; greeting?: Greeting | null };

const TABLES = [
    `CREATE TABLE IF NOT EXISTS world_members (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    lands TEXT NOT NULL,
    land TEXT NOT NULL,
    named INTEGER NOT NULL DEFAULT 0,
    greeting TEXT,
    updated_at INTEGER NOT NULL
)`,
    "CREATE INDEX IF NOT EXISTS idx_world_members_updated ON world_members(updated_at)",
    `CREATE TABLE IF NOT EXISTS world_snapshot (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    made_at INTEGER NOT NULL,
    body TEXT
)`,
    "INSERT OR IGNORE INTO world_snapshot (id, made_at) VALUES (1, 0)",
];
const EMPTY: Snapshot = { members: 0, lands: {}, heroes: [] };

const known = new Set<string>(LAND_IDS);
const splitLands = (lands: string) => lands.split(",").filter((land): land is LandId => known.has(land));
const isMissingTable = (failure: unknown) => /no such table/i.test(String(failure));
const unlessMissing = <T>(read: Promise<T>, fallback: T) => read.catch(failure => {
    if (!isMissingTable(failure)) throw failure;
    return fallback;
});

const memberOf = (db: ExpeditionDatabase, userId: string) =>
    db.prepare("SELECT lands, land, named, greeting FROM world_members WHERE user_id = ?").bind(userId).first<MemberRow>();

export const isWorldOpen = async (db: ExpeditionDatabase, userId: string) => !!await unlessMissing(memberOf(db, userId), null);

async function readMember(db: ExpeditionDatabase, userId: string) {
    try {
        return await memberOf(db, userId);
    } catch (failure) {
        if (!isMissingTable(failure)) throw failure;
        await db.batch(TABLES.map(query => db.prepare(query)));
        return null;
    }
}

async function builtLands(db: ExpeditionDatabase, userId: string): Promise<LandId[] | null> {
    const row = await unlessMissing(db.prepare("SELECT code, view FROM user_screener_builds WHERE user_id = ?").bind(userId).first<{ code: string; view: string }>(), null);
    const saved = row && readStoredScreenerBuild(row), recipe = saved && readDiscoveryCode(saved.code)?.recipe;
    return recipe ? [...recipeNodes(recipe)] : null;
}

async function syncMember(db: ExpeditionDatabase, userId: string, now: number): Promise<MemberRow | null> {
    const [before, built] = await Promise.all([readMember(db, userId), builtLands(db, userId)]);
    if (!before && !(built && reachesMapEnd(built))) return null;
    if (!built) return before;
    const held = new Set(before && splitLands(before.lands)), lands = [...built.filter(land => held.has(land)), ...built.filter(land => !held.has(land))];
    if (before && held.size === built.length && lands.every(land => held.has(land))) return before;
    const member: MemberRow = { named: 0, greeting: null, ...before, lands: lands.join(), land: standsOn(lands) };
    await db.prepare(`INSERT INTO world_members (user_id, lands, land, updated_at) VALUES (?, ?, ?, ?)
        ON CONFLICT (user_id) DO UPDATE SET lands = excluded.lands, land = excluded.land, updated_at = excluded.updated_at`).bind(userId, member.lands, member.land, now).run();
    return member;
}

const wornGear = (rows: readonly Pick<GearRow, "gear" | "plus">[]): HeroGear =>
    Object.fromEntries(rows.filter(({ gear, plus }) => GEARS.includes(gear) && isPlus(plus)).map(({ gear, plus }) => [gear, plus]));

function heroOf(member: MemberRow, name: string | null, xp: number | null, gear: readonly Pick<GearRow, "gear" | "plus">[]): WorldHero {
    const lands = splitLands(member.lands);
    return {
        name, land: known.has(member.land) ? member.land : "root", form: heroStance(new Set(lands)).form, gear: wornGear(gear), level: attendanceLevel(xp ?? 0).level,
        lands: lands.length, best: bestCondition(lands), greeting: GREETINGS.find(greeting => greeting === member.greeting) ?? null,
    };
}

async function rowsOf<T>(db: ExpeditionDatabase, columns: string, table: "screener_forge_gear" | "user_nicknames" | "user_attendance", userIds: readonly string[]): Promise<T[]> {
    if (!userIds.length) return [];
    const query = `SELECT ${columns} FROM ${table} WHERE user_id IN (${userIds.map(() => "?").join()})`;
    return (await unlessMissing(db.prepare(query).bind(...userIds).all<T>(), { results: [] })).results;
}

async function gatherWorld(db: ExpeditionDatabase): Promise<Snapshot> {
    const [members, shown] = await Promise.all([
        db.prepare("SELECT lands FROM world_members").all<{ lands: string }>(),
        db.prepare("SELECT user_id, lands, land, named, greeting FROM world_members ORDER BY updated_at DESC LIMIT ?").bind(HEROES_SHOWN).all<HeroRow>(),
    ]);
    const lands: Snapshot["lands"] = {};
    for (const member of members.results) for (const land of splitLands(member.lands)) lands[land] = (lands[land] ?? 0) + 1;
    const ids = shown.results.map(row => row.user_id), named = shown.results.filter(row => row.named).map(row => row.user_id);
    const [gear, names, attendance] = await Promise.all([
        rowsOf<GearRow>(db, "user_id, gear, plus", "screener_forge_gear", ids), rowsOf<{ user_id: string; nickname: string }>(db, "user_id, nickname", "user_nicknames", named), rowsOf<{ user_id: string; xp: number }>(db, "user_id, xp", "user_attendance", ids),
    ]);
    const own = <T extends { user_id: string }>(rows: readonly T[], id: string) => rows.filter(row => row.user_id === id);
    return { members: members.results.length, lands, heroes: shown.results.map(row => {
        const id = row.user_id;
        return { id, ...heroOf(row, own(names, id)[0]?.nickname ?? null, own(attendance, id)[0]?.xp ?? null, own(gear, id)) };
    }) };
}

async function sharedWorld(db: ExpeditionDatabase, now: number): Promise<Snapshot> {
    const due = await db.prepare("UPDATE world_snapshot SET made_at = ? WHERE id = 1 AND made_at <= ? RETURNING id").bind(now, now - SNAPSHOT_MS).first();
    if (due) {
        const fresh = await gatherWorld(db);
        await db.prepare("UPDATE world_snapshot SET body = ? WHERE id = 1").bind(JSON.stringify(fresh)).run();
        return fresh;
    }
    const row = await db.prepare("SELECT body FROM world_snapshot WHERE id = ?").bind(1).first<{ body: string | null }>();
    return row?.body ? JSON.parse(row.body) as Snapshot : EMPTY;
}

const nicknameOf = async (db: ExpeditionDatabase, userId: string) =>
    (await unlessMissing(db.prepare("SELECT nickname FROM user_nicknames WHERE user_id = ?").bind(userId).first<{ nickname: string }>(), null))?.nickname;

export async function enterWorld(db: ExpeditionDatabase, userId: string, now = Date.now()): Promise<WorldView | "closed"> {
    const member = await syncMember(db, userId, now);
    if (!member) return "closed";
    const [{ members, lands, heroes }, name, attendance, gear] = await Promise.all([
        sharedWorld(db, now), nicknameOf(db, userId),
        unlessMissing(db.prepare("SELECT xp FROM user_attendance WHERE user_id = ?").bind(userId).first<{ xp: number }>(), null), rowsOf<GearRow>(db, "user_id, gear, plus", "screener_forge_gear", [userId]),
    ]);
    return {
        members, lands, heroes: heroes.flatMap(({ id, ...hero }) => id === userId ? [] : [hero]),
        me: { ...heroOf(member, name ?? null, attendance?.xp ?? null, gear), owned: splitLands(member.lands), isNamed: member.named === 1, hasName: !!name },
    };
}

async function hideName(db: ExpeditionDatabase, userId: string) {
    const row = await db.prepare("SELECT body FROM world_snapshot WHERE id = ?").bind(1).first<{ body: string | null }>();
    if (!row?.body) return;
    const world = JSON.parse(row.body) as Snapshot, heroes = world.heroes.map(hero => hero.id === userId ? { ...hero, name: null } : hero);
    await db.prepare("UPDATE world_snapshot SET body = ? WHERE id = 1 AND body = ?").bind(JSON.stringify({ ...world, heroes }), row.body).run();
}

export async function changeLook(db: ExpeditionDatabase, userId: string, look: WorldLook, now = Date.now()): Promise<Required<WorldLook> | "closed" | "nameless"> {
    const member = await readMember(db, userId);
    if (!member) return "closed";
    const isNamed = look.isNamed ?? member.named === 1, greeting = look.greeting === undefined ? member.greeting as Greeting | null : look.greeting;
    if (look.isNamed && !await nicknameOf(db, userId)) return "nameless";
    await db.prepare("UPDATE world_members SET named = ?, greeting = ?, updated_at = ? WHERE user_id = ?").bind(isNamed ? 1 : 0, greeting, now, userId).run();
    if (look.isNamed === false) await hideName(db, userId);
    return { isNamed, greeting };
}
