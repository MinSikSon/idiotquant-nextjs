import { applyDiscovery, applyDiscoveryLevel, discoveryRecipeFor, readDiscoveryCode, recipeConditions, recipeNodes, type DiscoveryRecipe } from "@/app/(screener)/screener/discovery";
import { heroStance } from "@/app/(screener)/screener/land/skills";
import { readStoredScreenerBuild, type SavedScreenerBuild } from "@/app/(screener)/screener/savedBuild";
import { buildWords } from "@/app/(screener)/screener/buildWords";
import type { ExpeditionMarket, ExpeditionPick } from "@/lib/expedition";
import { discoveryTranslator, screenerMailingPicks, type MailingLocale } from "@/lib/server/mailingScan";

type ScanRow = Parameters<typeof screenerMailingPicks>[0][number];

export type ExpeditionBuild = {
    saved: SavedScreenerBuild;
    form: string;
    pick: (rows: ScanRow[], market: ExpeditionMarket, locale: MailingLocale) => { name: string; conditions: string[]; picks: ExpeditionPick[] };
    brokenRules: (pick: ExpeditionPick, price: number, locale: MailingLocale) => string[] | null;
};

function repriced(row: Record<string, unknown>, price: number) {
    const ratio = price / Number(row.last_price);
    if (!Number.isFinite(ratio) || ratio <= 0) return null;
    const scaled = (key: string, by: number) => typeof row[key] === "number" ? { [key]: row[key] * by } : {};
    return { ...row, last_price: price, ...scaled("market_cap", ratio), ...scaled("pbr", ratio), ...scaled("per", ratio), ...scaled("ncav_ratio", 1 / ratio) };
}

const passes = (row: Record<string, unknown>, market: ExpeditionMarket, recipe: DiscoveryRecipe) => applyDiscovery([row], market, recipe).length > 0;

export function openExpeditionBuild(stored: { code: string; view: string }): ExpeditionBuild | null {
    const saved = readStoredScreenerBuild(stored);
    const recipe = saved && readDiscoveryCode(saved.code)?.recipe;
    if (!saved || !recipe) return null;
    return {
        saved,
        form: heroStance(recipeNodes(recipe)).form,
        pick(rows, market, locale) {
            const { name, conditions, stocks } = screenerMailingPicks(rows, market, recipe, locale);
            const byTicker = new Map(rows.map(row => [String(row.ticker), row]));
            return { name, conditions, picks: stocks.map(stock => ({ market, ticker: stock.ticker, name: stock.name, row: { ...byTicker.get(stock.ticker) } })) };
        },
        brokenRules({ market, row }, price, locale) {
            const now = repriced(row, price), own = discoveryRecipeFor(market, recipe);
            if (!now || passes(now, market, own)) return null;
            const words = buildWords(discoveryTranslator(locale), market);
            return recipeConditions(market, own).filter(({ skill }) => passes(now, market, applyDiscoveryLevel(own, skill.id, 0)))
                .map(({ skill, level }) => words.levelLabel(skill, level - 1));
        },
    };
}
