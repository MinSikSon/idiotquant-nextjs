import { readDiscoveryCode, recipeNodes } from "@/app/(screener)/screener/discovery";
import { craftable, emptyMaterials, enhanceCost, enhanceResult, GEARS, isPlus, LAND_MATERIALS, LOG, MATERIALS, MAX_PLUS, RECIPE, TRIP_LOG, tripMain, tripReadyAt, type Enhanced, type ForgeState, type Material } from "@/app/(screener)/screener/land/forge";
import { landSkill, type HeroSkillId } from "@/app/(screener)/screener/land/skills";
import { readStoredScreenerBuild } from "@/app/(screener)/screener/savedBuild";
import type { StarNodeId } from "@/app/(screener)/screener/starBuild";
import type { ExpeditionDatabase } from "@/lib/server/expedition";

export type ForgeView = ForgeState & { lands: StarNodeId[] };
export type Haul = { land: StarNodeId; material: Material; count: number };
export type ForgeFailure = "notReady" | "notOwned" | "short" | "crafted" | "missing" | "maxed" | "busy";
type Rolls = () => number;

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
];

async function ensureTables(db: ExpeditionDatabase) {
    for (const query of TABLES) await db.prepare(query).run();
}

async function ownLands(db: ExpeditionDatabase, userId: string): Promise<StarNodeId[]> {
    const row = await db.prepare("SELECT code, view FROM user_screener_builds WHERE user_id = ?").bind(userId).first<{ code: string; view: string }>().catch(() => null);
    const saved = row && readStoredScreenerBuild(row);
    const recipe = saved && readDiscoveryCode(saved.code)?.recipe;
    return recipe ? [...recipeNodes(recipe)].filter(land => landSkill(land)) : [];
}

export async function forgeState(db: ExpeditionDatabase, userId: string, now = Date.now()): Promise<ForgeView> {
    await ensureTables(db);
    const [materials, gear, trips] = await db.batch([
        db.prepare("SELECT material, count FROM screener_forge_materials WHERE user_id = ?").bind(userId),
        db.prepare("SELECT gear, plus FROM screener_forge_gear WHERE user_id = ?").bind(userId),
        db.prepare("SELECT land, sent_at FROM screener_forge_trips WHERE user_id = ?").bind(userId),
    ]);
    const state: ForgeView = { materials: emptyMaterials(), gear: {}, trips: {}, now, lands: await ownLands(db, userId) };
    for (const row of (materials.results ?? []) as { material: Material; count: number }[]) if (MATERIALS.includes(row.material)) state.materials[row.material] = row.count;
    for (const row of (gear.results ?? []) as { gear: HeroSkillId; plus: number }[]) if (GEARS.includes(row.gear) && isPlus(row.plus)) state.gear[row.gear] = row.plus;
    for (const row of (trips.results ?? []) as { land: StarNodeId; sent_at: number }[]) state.trips[row.land] = row.sent_at;
    return state;
}

const addMaterial = (db: ExpeditionDatabase, userId: string, material: Material, count: number, guard: string, ...guardValues: unknown[]) => db.prepare(
    `INSERT INTO screener_forge_materials (user_id, material, count) SELECT ?, ?, ? WHERE ${guard}
     ON CONFLICT (user_id, material) DO UPDATE SET count = count + excluded.count`,
).bind(userId, material, count, ...guardValues);

const spendMaterial = (db: ExpeditionDatabase, userId: string, material: Material, count: number, guard: string, ...guardValues: unknown[]) => db.prepare(
    `UPDATE screener_forge_materials SET count = count - ? WHERE user_id = ? AND material = ? AND ${guard}`,
).bind(count, userId, material, ...guardValues);

const HAVE = "(SELECT count FROM screener_forge_materials WHERE user_id = ? AND material = ?)";

export async function sendTrips(db: ExpeditionDatabase, userId: string, wanted: StarNodeId[] | "all", rolls: Rolls = Math.random, now = Date.now()): Promise<Haul[] | ForgeFailure> {
    const state = await forgeState(db, userId, now);
    const owned = new Set(state.lands);
    if (wanted !== "all" && wanted.some(land => !owned.has(land))) return "notOwned";
    const lands = (wanted === "all" ? state.lands : wanted).filter(land => tripReadyAt(state, land, landSkill(land)!) <= now);
    if (lands.length === 0) return "notReady";
    const hauls: Haul[] = [], statements = [];
    for (const land of lands) {
        const gear = landSkill(land)!, stamp = crypto.randomUUID(), readyFrom = state.trips[land] ?? 0;
        const sent = "EXISTS (SELECT 1 FROM screener_forge_trips WHERE user_id = ? AND land = ? AND stamp = ?)";
        const main = { land, material: LAND_MATERIALS[gear], count: tripMain(rolls()) };
        hauls.push(main, { land, material: LOG, count: TRIP_LOG });
        statements.push(
            db.prepare(`INSERT INTO screener_forge_trips (user_id, land, sent_at, stamp) VALUES (?, ?, ?, ?)
                ON CONFLICT (user_id, land) DO UPDATE SET sent_at = excluded.sent_at, stamp = excluded.stamp WHERE sent_at = ?`).bind(userId, land, now, stamp, readyFrom),
            addMaterial(db, userId, main.material, main.count, sent, userId, land, stamp),
            addMaterial(db, userId, LOG, TRIP_LOG, sent, userId, land, stamp),
        );
    }
    await db.batch(statements);
    const after = await forgeState(db, userId, now);
    const landed = new Set(lands.filter(land => after.trips[land] === now));
    const kept = hauls.filter(haul => landed.has(haul.land));
    return kept.length ? kept : "busy";
}

export async function craftGear(db: ExpeditionDatabase, userId: string, gear: HeroSkillId, now = Date.now()): Promise<ForgeView | ForgeFailure> {
    const state = await forgeState(db, userId, now);
    if (gear in state.gear) return "crafted";
    if (!craftable(state, gear)) return "short";
    const stamp = crypto.randomUUID(), main = LAND_MATERIALS[gear];
    const made = "EXISTS (SELECT 1 FROM screener_forge_gear WHERE user_id = ? AND gear = ? AND stamp = ?)";
    await db.batch([
        db.prepare(`INSERT INTO screener_forge_gear (user_id, gear, plus, stamp) SELECT ?, ?, 0, ?
            WHERE ${HAVE} >= ? AND ${HAVE} >= ? ON CONFLICT (user_id, gear) DO NOTHING`)
            .bind(userId, gear, stamp, userId, main, RECIPE.main, userId, LOG, RECIPE.log),
        spendMaterial(db, userId, main, RECIPE.main, made, userId, gear, stamp),
        spendMaterial(db, userId, LOG, RECIPE.log, made, userId, gear, stamp),
    ]);
    const after = await forgeState(db, userId, now);
    return after.materials[main] === state.materials[main] - RECIPE.main && gear in after.gear ? after : "busy";
}

export async function enhanceGear(db: ExpeditionDatabase, userId: string, gear: HeroSkillId, rolls: Rolls = Math.random, now = Date.now()): Promise<{ state: ForgeView; result: Enhanced } | ForgeFailure> {
    const state = await forgeState(db, userId, now), plus = state.gear[gear];
    if (plus === undefined) return "missing";
    if (plus >= MAX_PLUS) return "maxed";
    const cost = enhanceCost(plus + 1), main = LAND_MATERIALS[gear];
    if (state.materials[main] < cost) return "short";
    const result = enhanceResult(plus, rolls()), stamp = crypto.randomUUID();
    const changed = await db.prepare(`UPDATE screener_forge_gear SET plus = ?, stamp = ? WHERE user_id = ? AND gear = ? AND plus = ? AND ${HAVE} >= ?`)
        .bind(result.plus, stamp, userId, gear, plus, userId, main, cost);
    await db.batch([changed, spendMaterial(db, userId, main, cost, "EXISTS (SELECT 1 FROM screener_forge_gear WHERE user_id = ? AND gear = ? AND stamp = ?)", userId, gear, stamp)]);
    const after = await forgeState(db, userId, now);
    return after.materials[main] === state.materials[main] - cost ? { state: after, result } : "busy";
}
