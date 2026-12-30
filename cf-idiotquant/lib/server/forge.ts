import { readDiscoveryCode, recipeNodes } from "@/app/(screener)/screener/discovery";
import { craftable, emptyMaterials, enhanceCost, enhanceResult, gearLands, GEARS, isPlus, LAND_MATERIALS, LOG, MATERIALS, MAX_PLUS, pastReadyAt, readyLands, RECIPE, TRIP_LOG, tripMain, type Enhanced, type ForgeState, type Material, type OwnedForge } from "@/app/(screener)/screener/land/forge";
import { heroSword, landSkill, type HeroSkillId } from "@/app/(screener)/screener/land/skills";
import { readStoredScreenerBuild } from "@/app/(screener)/screener/savedBuild";
import type { StarNodeId } from "@/app/(screener)/screener/starBuild";
import { attendanceLevel } from "@/lib/attendance";
import type { ExpeditionDatabase } from "@/lib/server/expedition";

export type ForgeView = OwnedForge;
export type ForgeFailure = "notReady" | "pastNotReady" | "notOwned" | "short" | "crafted" | "missing" | "maxed" | "busy";
type Rolls = () => number;

const STORED_MATERIALS: Record<Material, string> = {
    yarn: "iron", ingot: "hide", gem: "coin", feather: "feather", coins: "gold", leather: "fur", cloth: "reed", shell: "shell", log: "log",
};

const TABLES = [
    `CREATE TABLE IF NOT EXISTS screener_forge_materials (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    material TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, material)
)`,
    `CREATE TABLE IF NOT EXISTS screener_forge_gear (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    gear TEXT NOT NULL,
    plus INTEGER NOT NULL DEFAULT 0,
    stamp TEXT NOT NULL,
    PRIMARY KEY (user_id, gear)
)`,
    `CREATE TABLE IF NOT EXISTS screener_forge_trips (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    land TEXT NOT NULL,
    sent_at INTEGER NOT NULL,
    stamp TEXT NOT NULL,
    PRIMARY KEY (user_id, land)
)`,
    `CREATE TABLE IF NOT EXISTS screener_past_trips (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    left_at INTEGER NOT NULL
)`,
];

async function ownLands(db: ExpeditionDatabase, userId: string): Promise<StarNodeId[]> {
    const row = await db.prepare("SELECT code, view FROM user_screener_builds WHERE user_id = ?").bind(userId).first<{ code: string; view: string }>().catch(() => null);
    const saved = row && readStoredScreenerBuild(row);
    const recipe = saved && readDiscoveryCode(saved.code)?.recipe;
    return recipe ? [...recipeNodes(recipe)].filter(land => landSkill(land)) : [];
}

async function ownSword(db: ExpeditionDatabase, userId: string): Promise<number> {
    const row = await db.prepare("SELECT xp FROM user_attendance WHERE user_id = ?").bind(userId).first<{ xp: number }>().catch(() => null);
    return heroSword(attendanceLevel(row?.xp ?? 0).level).level;
}

const selects = (db: ExpeditionDatabase, userId: string) => [
    db.prepare("SELECT material, count FROM screener_forge_materials WHERE user_id = ?").bind(userId),
    db.prepare("SELECT gear, plus FROM screener_forge_gear WHERE user_id = ?").bind(userId),
    db.prepare("SELECT land, sent_at FROM screener_forge_trips WHERE user_id = ?").bind(userId),
    db.prepare("SELECT left_at FROM screener_past_trips WHERE user_id = ?").bind(userId),
];

function readState([materials, gear, trips, past]: { results?: unknown[] }[], sword: number, now: number): ForgeState {
    const state: ForgeState = { materials: emptyMaterials(), gear: {}, trips: {}, past: 0, sword, now };
    const counts = new Map((materials.results as { material: string; count: number }[] ?? []).map(row => [row.material, row.count]));
    for (const material of MATERIALS) state.materials[material] = counts.get(STORED_MATERIALS[material]) ?? 0;
    for (const row of (gear.results ?? []) as { gear: HeroSkillId; plus: number }[]) if (GEARS.includes(row.gear) && isPlus(row.plus)) state.gear[row.gear] = row.plus;
    for (const row of (trips.results ?? []) as { land: StarNodeId; sent_at: number }[]) state.trips[row.land] = row.sent_at;
    for (const row of (past.results ?? []) as { left_at: number }[]) state.past = row.left_at;
    return state;
}

async function readTables(db: ExpeditionDatabase, userId: string) {
    try {
        return await db.batch(selects(db, userId));
    } catch (failure) {
        if (!/no such table/i.test(String(failure))) throw failure;
        await db.batch(TABLES.map(query => db.prepare(query)));
        return db.batch(selects(db, userId));
    }
}

export async function forgeState(db: ExpeditionDatabase, userId: string, now = Date.now()): Promise<ForgeView> {
    const [tables, lands, sword] = await Promise.all([readTables(db, userId), ownLands(db, userId), ownSword(db, userId)]);
    return { ...readState(tables, sword, now), lands };
}

async function writeForge(db: ExpeditionDatabase, userId: string, before: ForgeView, statements: Parameters<ExpeditionDatabase["batch"]>[0]): Promise<ForgeView> {
    const results = await db.batch([...statements, ...selects(db, userId)]);
    return { ...readState(results.slice(statements.length), before.sword, before.now), lands: before.lands };
}

const addMaterial = (db: ExpeditionDatabase, userId: string, material: Material, count: number, guard: string, ...guardValues: unknown[]) => db.prepare(
    `INSERT INTO screener_forge_materials (user_id, material, count) SELECT ?, ?, ? WHERE ${guard}
     ON CONFLICT (user_id, material) DO UPDATE SET count = count + excluded.count`,
).bind(userId, STORED_MATERIALS[material], count, ...guardValues);

const spendMaterial = (db: ExpeditionDatabase, userId: string, material: Material, count: number, guard: string, ...guardValues: unknown[]) => db.prepare(
    `UPDATE screener_forge_materials SET count = count - ? WHERE user_id = ? AND material = ? AND ${guard}`,
).bind(count, userId, STORED_MATERIALS[material], ...guardValues);

const HAVE = "(SELECT count FROM screener_forge_materials WHERE user_id = ? AND material = ?)";

export async function pickMaterials(db: ExpeditionDatabase, userId: string, gears: HeroSkillId[], now = Date.now()): Promise<ForgeView | ForgeFailure> {
    const state = await forgeState(db, userId, now);
    if (gears.some(gear => gearLands(state.lands, gear).length === 0)) return "notOwned";
    const lands = readyLands(state, gears, now);
    if (lands.length === 0) return "notReady";
    const statements = lands.flatMap(land => {
        const stamp = crypto.randomUUID(), readyFrom = state.trips[land] ?? 0;
        const sent = "EXISTS (SELECT 1 FROM screener_forge_trips WHERE user_id = ? AND land = ? AND stamp = ?)";
        return [
            db.prepare(`INSERT INTO screener_forge_trips (user_id, land, sent_at, stamp) VALUES (?, ?, ?, ?)
                ON CONFLICT (user_id, land) DO UPDATE SET sent_at = excluded.sent_at, stamp = excluded.stamp WHERE sent_at = ?`).bind(userId, land, now, stamp, readyFrom),
            addMaterial(db, userId, LAND_MATERIALS[landSkill(land)!], tripMain(land, readyFrom), sent, userId, land, stamp),
            addMaterial(db, userId, LOG, TRIP_LOG, sent, userId, land, stamp),
        ];
    });
    const after = await writeForge(db, userId, state, statements);
    return lands.some(land => after.trips[land] === now) ? after : "busy";
}

export async function leavePast(db: ExpeditionDatabase, userId: string, now = Date.now()): Promise<ForgeView | ForgeFailure> {
    const state = await forgeState(db, userId, now);
    if (pastReadyAt(state) > now) return "pastNotReady";
    const after = await writeForge(db, userId, state, [
        db.prepare(`INSERT INTO screener_past_trips (user_id, left_at) VALUES (?, ?)
            ON CONFLICT (user_id) DO UPDATE SET left_at = excluded.left_at WHERE left_at = ?`).bind(userId, now, state.past),
    ]);
    return after.past === now ? after : "busy";
}

export async function craftGear(db: ExpeditionDatabase, userId: string, gear: HeroSkillId, now = Date.now()): Promise<ForgeView | ForgeFailure> {
    const state = await forgeState(db, userId, now);
    if (gear in state.gear) return "crafted";
    if (!craftable(state, gear)) return "short";
    const stamp = crypto.randomUUID(), main = LAND_MATERIALS[gear];
    const made = "EXISTS (SELECT 1 FROM screener_forge_gear WHERE user_id = ? AND gear = ? AND stamp = ?)";
    const after = await writeForge(db, userId, state, [
        db.prepare(`INSERT INTO screener_forge_gear (user_id, gear, plus, stamp) SELECT ?, ?, 0, ?
            WHERE ${HAVE} >= ? AND ${HAVE} >= ? ON CONFLICT (user_id, gear) DO NOTHING`)
            .bind(userId, gear, stamp, userId, STORED_MATERIALS[main], RECIPE.main, userId, STORED_MATERIALS[LOG], RECIPE.log),
        spendMaterial(db, userId, main, RECIPE.main, made, userId, gear, stamp),
        spendMaterial(db, userId, LOG, RECIPE.log, made, userId, gear, stamp),
    ]);
    return after.materials[main] === state.materials[main] - RECIPE.main && gear in after.gear ? after : "busy";
}

export async function enhanceGear(db: ExpeditionDatabase, userId: string, gear: HeroSkillId, rolls: Rolls = Math.random, now = Date.now()): Promise<{ state: ForgeView; result: Enhanced } | ForgeFailure> {
    const state = await forgeState(db, userId, now), plus = state.gear[gear];
    if (plus === undefined) return "missing";
    if (plus >= MAX_PLUS) return "maxed";
    const cost = enhanceCost(plus + 1), main = LAND_MATERIALS[gear];
    if (state.materials[main] < cost) return "short";
    const result = enhanceResult(plus, rolls()), stamp = crypto.randomUUID();
    const changed = db.prepare(`UPDATE screener_forge_gear SET plus = ?, stamp = ? WHERE user_id = ? AND gear = ? AND plus = ? AND ${HAVE} >= ?`)
        .bind(result.plus, stamp, userId, gear, plus, userId, STORED_MATERIALS[main], cost);
    const after = await writeForge(db, userId, state, [changed, spendMaterial(db, userId, main, cost, "EXISTS (SELECT 1 FROM screener_forge_gear WHERE user_id = ? AND gear = ? AND stamp = ?)", userId, gear, stamp)]);
    return after.materials[main] === state.materials[main] - cost ? { state: after, result } : "busy";
}
