import type { RankAnswer, RankPeriod } from "@/lib/buildRank";
import { PICK_SIZES, type PickSize } from "@/lib/pastTrip";
import { readStoredScreenerBuild } from "@/app/(screener)/screener/savedBuild";
import { discoveryCode, readDiscoveryCode } from "@/app/(screener)/screener/discovery";
import { expeditionDatabase, type ExpeditionDatabase } from "@/lib/server/expedition";

type RankRow = { from_month: string; to_month: string; everyone: number; marks: string };
const KOREA_AHEAD = 9 * 60 * 60 * 1000;

export const readPickSize = (value: string | null): PickSize | undefined => PICK_SIZES.find(size => String(size) === value);

async function storedPeriods(db: ExpeditionDatabase, size: PickSize): Promise<RankPeriod[]> {
    const table = await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'build_ranks'").first();
    if (!table) return [];
    const { results } = await db.prepare(`SELECT from_month, to_month, everyone, marks FROM build_ranks
        WHERE country = 'KR' AND size = ? AND as_of = (SELECT MAX(as_of) FROM build_ranks WHERE country = 'KR') ORDER BY from_month, to_month`).bind(size).all<RankRow>();
    return results.map(({ from_month, to_month, everyone, marks }) => ({ from: from_month, to: to_month, everyone, marks: JSON.parse(marks) as number[] }));
}

async function savedDay(db: ExpeditionDatabase, userId: string, code: string): Promise<string | null> {
    const read = readDiscoveryCode(code), wanted = read && discoveryCode(read.country, read.recipe);
    const row = await db.prepare("SELECT code, view, updated_at FROM user_screener_builds WHERE user_id = ?").bind(userId).first<{ code: string; view: string; updated_at: number }>();
    if (!row || !wanted || readStoredScreenerBuild(row)?.code !== wanted) return null;
    return new Date(Number(row.updated_at) * 1000 + KOREA_AHEAD).toISOString().slice(0, 10).replaceAll("-", "");
}

export async function buildRankAnswer(userId: string, size: PickSize, code: string): Promise<RankAnswer> {
    const db = expeditionDatabase();
    const periods = db ? await storedPeriods(db, size) : [];
    return { periods, savedDay: db && periods.length ? await savedDay(db, userId, code) : null };
}
