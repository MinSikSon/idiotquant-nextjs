import { progressionRecords, readDiscoveryCode, recipeNodes } from "@/app/(screener)/screener/discovery";
import type { Relics } from "@/app/(screener)/screener/land/relicEffects";
import { landSkill } from "@/app/(screener)/screener/land/skills";
import { readStoredScreenerBuild } from "@/app/(screener)/screener/savedBuild";
import type { StarNodeId } from "@/app/(screener)/screener/starBuild";

type Reader = { prepare: (query: string) => { bind: (...values: unknown[]) => { first: <T>() => Promise<T | null> } } };

export async function savedLands(db: Reader, userId: string): Promise<{ lands: StarNodeId[]; relics: Relics }> {
    const row = await db.prepare("SELECT code, view FROM user_screener_builds WHERE user_id = ?").bind(userId).first<{ code: string; view: string }>().catch(() => null);
    const saved = row && readStoredScreenerBuild(row);
    const recipe = saved && readDiscoveryCode(saved.code)?.recipe;
    if (!recipe) return { lands: [], relics: [] };
    return {
        lands: [...recipeNodes(recipe)].filter(land => landSkill(land)),
        relics: progressionRecords(recipe).flatMap(({ id, revealed }) => revealed ? [id] : []),
    };
}
