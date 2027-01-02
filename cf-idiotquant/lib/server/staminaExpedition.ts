import { attendanceLevel, kstDay, MAX_LEVEL } from "@/lib/attendance";
import { GEARS, isPlus } from "@/app/(screener)/screener/land/forge";
import { heroSword } from "@/app/(screener)/screener/land/skills";
import {
    CLOCK_TOLERANCE_MS, EXPEDITION_DAILY_XP, GEAR_LOSS_CHANCE, LOCATIONS, REVIVED_HP, STAMINA_RECOVERY_MS, exploreDungeon, maxStamina, nextSwordUpgrade,
    type DungeonRun, type GearLoss, type StaminaExpeditionCommand, type StaminaExpeditionState, type StaminaMutation, type StaminaResult, type StaminaUpgradeCommand,
} from "@/lib/staminaExpedition";
import type { ExpeditionDatabase } from "@/lib/server/expedition";

const ATTENDANCE = `CREATE TABLE IF NOT EXISTS user_attendance (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    xp INTEGER NOT NULL DEFAULT 0,
    last_day TEXT NOT NULL
)`;
const PROFILES = `CREATE TABLE IF NOT EXISTS stamina_expedition_profiles (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    hp INTEGER NOT NULL,
    recovered_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    account_level INTEGER NOT NULL,
    gold INTEGER NOT NULL DEFAULT 0,
    sword INTEGER NOT NULL,
    xp_day TEXT NOT NULL,
    daily_xp INTEGER NOT NULL DEFAULT 0,
    write_token TEXT NOT NULL DEFAULT ''
)`;
const RECEIPTS = `CREATE TABLE IF NOT EXISTS stamina_expedition_receipts (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    request_id TEXT NOT NULL,
    result TEXT NOT NULL,
    PRIMARY KEY (user_id, request_id)
)`;
export const FORGE_MATERIALS_TABLE = `CREATE TABLE IF NOT EXISTS screener_forge_materials (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    material TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, material)
)`;
const MAX_ATTEMPTS = 5;

type Profile = {
    hp: number;
    recovered_at: number;
    updated_at: number;
    account_level: number;
    gold: number;
    sword: number;
    xp_day: string;
    daily_xp: number;
    write_token: string;
    total_xp: number;
};
type Snapshot = { profile: Profile; state: StaminaExpeditionState; recoveredAt: number; day: string };

async function readProfile(db: ExpeditionDatabase, userId: string): Promise<Profile | null> {
    return db.prepare(`SELECT profile.*, COALESCE(attendance.xp, 0) AS total_xp
        FROM stamina_expedition_profiles profile LEFT JOIN user_attendance attendance USING (user_id)
        WHERE profile.user_id = ?`).bind(userId).first<Profile>();
}

async function loadProfile(db: ExpeditionDatabase, userId: string, now: number): Promise<Profile> {
    let profile: Profile | null;
    try {
        profile = await readProfile(db, userId);
    } catch (failure) {
        if (!/no such table/i.test(String(failure))) throw failure;
        await db.batch([ATTENDANCE, PROFILES, RECEIPTS].map(query => db.prepare(query)));
        profile = await readProfile(db, userId);
    }
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        if (profile) return profile;
        const attendance = await db.prepare("SELECT xp FROM user_attendance WHERE user_id = ?").bind(userId).first<{ xp: number }>();
        const xp = attendance?.xp ?? 0;
        const { level } = attendanceLevel(xp);
        await db.prepare(`INSERT INTO stamina_expedition_profiles (user_id, hp, recovered_at, updated_at, account_level, sword, xp_day)
            SELECT ?, ?, ?, ?, ?, ?, ?
            WHERE COALESCE((SELECT xp FROM user_attendance WHERE user_id = ?), 0) = ?
            ON CONFLICT (user_id) DO NOTHING`)
            .bind(userId, maxStamina(level), now, now, level, heroSword(level).level, kstDay(now), userId, xp).run();
        profile = await readProfile(db, userId);
    }
    if (!profile) throw new Error("stamina_expedition_profile_contention");
    return profile;
}

function snapshot(profile: Profile, requestedAt: number): Snapshot {
    const now = Math.max(requestedAt, profile.updated_at);
    const day = kstDay(now);
    const { level, xp, need } = attendanceLevel(profile.total_xp);
    const maxHp = maxStamina(level);
    const recovered = Math.floor((now - profile.recovered_at) / STAMINA_RECOVERY_MS);
    const hp = level > profile.account_level ? maxHp : Math.min(maxHp, profile.hp + recovered);
    const recoveredAt = hp === maxHp ? now : profile.recovered_at + recovered * STAMINA_RECOVERY_MS;
    const dailyXp = day === profile.xp_day ? profile.daily_xp : 0;
    const upgrade = nextSwordUpgrade(profile.sword);
    return {
        profile, day, recoveredAt,
        state: {
            level, xp, need, totalXp: profile.total_xp, hp, maxHp, now, gold: profile.gold, sword: profile.sword,
            nextRecoveryAt: hp === maxHp ? null : recoveredAt + STAMINA_RECOVERY_MS,
            nextSwordCost: upgrade?.cost ?? null, nextSwordRate: upgrade?.rate ?? null,
            dailyXp, dailyXpLimit: EXPEDITION_DAILY_XP, seed: profile.write_token,
        },
    };
}

export async function staminaExpeditionState(db: ExpeditionDatabase, userId: string, now = Date.now()): Promise<StaminaExpeditionState> {
    return snapshot(await loadProfile(db, userId, now), now).state;
}

type GearRolls = readonly [lost: number, gear: number];
type Action =
    | ({ kind: "expedition"; gearRolls: GearRolls } & StaminaExpeditionCommand)
    | ({ kind: "upgrade"; roll: number } & StaminaUpgradeCommand);
type MutationError = Extract<StaminaMutation, { error: string }>["error"];
type Update = { result: StaminaResult; hp: number; gold: number; sword: number; xp: number; level: number };

const isCurrentRun = ({ seed, startedAt }: DungeonRun, state: StaminaExpeditionState, seededAt: number) =>
    seed === state.seed && startedAt >= seededAt - CLOCK_TOLERANCE_MS && startedAt <= state.now + CLOCK_TOLERANCE_MS;

function calculate(action: Action, state: StaminaExpeditionState, profile: Profile): Update | MutationError {
    if (action.kind === "upgrade") {
        const { nextSwordCost: cost, nextSwordRate: rate } = state;
        if (state.sword !== action.expectedSword || cost === null || rate === null) return "sword_changed";
        if (state.gold < cost) return "gold";
        const succeeded = action.roll < rate;
        const sword = succeeded ? state.sword + 1 : state.sword;
        return {
            result: { kind: succeeded ? "upgrade" : "upgrade_failed", sword, cost },
            hp: state.hp, gold: state.gold - cost, sword, xp: 0, level: state.level,
        };
    }
    const location = LOCATIONS[action.location];
    const run = action.choice === "fight" ? exploreDungeon(action, state.sword) : null;
    if (action.choice === "fight" && !(run?.valid && isCurrentRun(action, state, profile.updated_at))) return "busy";
    const ready = action.choice === "fight"
        ? action.hp > 0 && action.hp <= snapshot(profile, action.startedAt).state.hp
        : state.hp >= location.cost;
    if (!ready) return "stamina";
    const won = run && !run.fallen && !run.fled, cleared = run?.cleared ?? 0, fallen = !!run?.fallen;
    const gold = run?.gold ?? location.safeGold;
    const logs = won === false ? 0 : location.logs;
    const xp = state.level === MAX_LEVEL ? 0 : Math.min(location.xp, EXPEDITION_DAILY_XP - state.dailyXp);
    const { level } = attendanceLevel(state.totalXp + xp);
    const hp = level > state.level ? maxStamina(level) : fallen ? REVIVED_HP : Math.max(0, state.hp - (run?.damage ?? location.cost));
    return {
        result: { kind: "expedition", location: action.location, choice: action.choice, won, cleared, fallen, gearLoss: null, gold, logs, xp, levelsGained: level - state.level },
        hp, gold: state.gold + gold, sword: state.sword, xp, level,
    };
}

async function loseGear(db: ExpeditionDatabase, userId: string, [lost, pick]: GearRolls): Promise<GearLoss | null> {
    if (lost >= GEAR_LOSS_CHANCE) return null;
    const rows = await db.prepare("SELECT gear, plus FROM screener_forge_gear WHERE user_id = ? AND plus > 0 ORDER BY gear").bind(userId).all<GearLoss>()
        .catch(failure => {
            if (!/no such table/i.test(String(failure))) throw failure;
            return { results: [] };
        });
    const gears = (rows.results ?? []).filter(({ gear, plus }) => GEARS.includes(gear) && isPlus(plus));
    const chosen = gears[Math.floor(pick * gears.length)];
    return chosen ? { gear: chosen.gear, plus: chosen.plus - 1 } : null;
}

async function readReceipt(db: ExpeditionDatabase, userId: string, id: string): Promise<StaminaResult | null> {
    const row = await db.prepare("SELECT result FROM stamina_expedition_receipts WHERE user_id = ? AND request_id = ?")
        .bind(userId, id).first<{ result: string }>();
    return row ? JSON.parse(row.result) as StaminaResult : null;
}

function matchesResult(action: Action, result: StaminaResult): boolean {
    if (action.kind === "upgrade" && result.kind === "upgrade") return result.sword === action.expectedSword + 1;
    if (action.kind === "upgrade" && result.kind === "upgrade_failed") return result.sword === action.expectedSword;
    if (action.kind === "expedition" && result.kind === "expedition") {
        return result.location === action.location && result.choice === action.choice;
    }
    return false;
}

async function mutate(db: ExpeditionDatabase, userId: string, action: Action, now: number): Promise<StaminaMutation> {
    let profile = await loadProfile(db, userId, now);
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const receipt = await readReceipt(db, userId, action.id);
        const current = snapshot(profile, now);
        const { state, day } = current;
        if (receipt) {
            const latest = await staminaExpeditionState(db, userId, now);
            return matchesResult(action, receipt) ? { state: latest, result: receipt } : { state: latest, error: "request_conflict" };
        }
        const update = calculate(action, state, profile);
        if (typeof update === "string") return { state, error: update };

        const gearLoss = action.kind === "expedition" && update.result.kind === "expedition" && update.result.fallen ? await loseGear(db, userId, action.gearRolls) : null;
        const result: StaminaResult = update.result.kind === "expedition" ? { ...update.result, gearLoss } : update.result;
        const token = crypto.randomUUID();
        const recovery = update.hp === maxStamina(update.level) ? state.now : current.recoveredAt;
        const serializedResult = JSON.stringify(result);
        const logs = update.result.kind === "expedition" ? update.result.logs : 0;
        const materials = logs > 0 ? [
            db.prepare(FORGE_MATERIALS_TABLE),
            db.prepare(`INSERT INTO screener_forge_materials (user_id, material, count)
                SELECT user_id, 'log', ? FROM stamina_expedition_profiles WHERE user_id = ? AND write_token = ?
                ON CONFLICT (user_id, material) DO UPDATE SET count = count + excluded.count`).bind(logs, userId, token),
        ] : [];
        const gearChange = gearLoss ? [
            db.prepare(`UPDATE screener_forge_gear SET plus = ?, stamp = ? WHERE user_id = ? AND gear = ?
                AND EXISTS (SELECT 1 FROM stamina_expedition_profiles WHERE user_id = ? AND write_token = ?)`)
                .bind(gearLoss.plus, token, userId, gearLoss.gear, userId, token),
        ] : [];
        const [applied] = await db.batch([
            db.prepare(`UPDATE stamina_expedition_profiles
                SET hp = ?, recovered_at = ?, updated_at = ?, account_level = ?, gold = ?, sword = ?, xp_day = ?, daily_xp = ?, write_token = ?
                WHERE user_id = ? AND write_token = ?
                  AND COALESCE((SELECT xp FROM user_attendance WHERE user_id = ?), 0) = ?
                  AND NOT EXISTS (SELECT 1 FROM stamina_expedition_receipts WHERE user_id = ? AND request_id = ?)
                  ${gearLoss ? "AND EXISTS (SELECT 1 FROM screener_forge_gear WHERE user_id = ? AND gear = ? AND plus = ?)" : ""}
                RETURNING user_id`)
                .bind(update.hp, recovery, state.now, update.level, update.gold, update.sword, day, state.dailyXp + update.xp, token,
                    userId, profile.write_token, userId, profile.total_xp, userId, action.id, ...gearLoss ? [userId, gearLoss.gear, gearLoss.plus + 1] : []),
            db.prepare(`INSERT INTO stamina_expedition_receipts (user_id, request_id, result)
                SELECT user_id, ?, ? FROM stamina_expedition_profiles WHERE user_id = ? AND write_token = ?`)
                .bind(action.id, serializedResult, userId, token),
            db.prepare(`INSERT INTO user_attendance (user_id, xp, last_day)
                SELECT user_id, ?, '' FROM stamina_expedition_profiles WHERE user_id = ? AND write_token = ? AND ? > 0
                ON CONFLICT (user_id) DO UPDATE SET xp = xp + excluded.xp`)
                .bind(update.xp, userId, token, update.xp),
            ...materials,
            ...gearChange,
        ]);
        profile = (await readProfile(db, userId)) ?? profile;
        if (applied.results?.length) return { state: snapshot(profile, now).state, result };
    }
    return { state: snapshot(profile, now).state, error: "busy" };
}

export const playStaminaExpedition = (db: ExpeditionDatabase, userId: string, command: StaminaExpeditionCommand, now = Date.now(), gearRolls: GearRolls = [Math.random(), Math.random()]) =>
    mutate(db, userId, { ...command, kind: "expedition", gearRolls }, now);

export const upgradeExpeditionSword = (db: ExpeditionDatabase, userId: string, command: StaminaUpgradeCommand, now = Date.now(), roll = Math.random() * 100) =>
    mutate(db, userId, { ...command, kind: "upgrade", roll }, now);
