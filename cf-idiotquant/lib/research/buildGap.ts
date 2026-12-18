import { roeOf } from "@/app/(screener)/screener/filters";
import { discoverySkillsFor, applyDiscovery, conditionLevel, conditionUnlocked, discoveryRecipeFor, type DiscoveryRecipe } from "@/app/(screener)/screener/discovery";
import type { ConditionId } from "@/app/(screener)/screener/build";
import { scanMarketCap, scanTradingAmount } from "@/lib/utils/scanFinancials";
import { w52Position } from "@/lib/utils/stockRisk";

type Country = "KR" | "US";
type ScanRow = Record<string, any>;

export type PriceRange = { min: number | null; max: number | null };

export type GapCheck = {
    skill: ConditionId;
    level: number;
    off: boolean;
    pass: boolean;
    value: number | null;
    range: PriceRange | null;
};

export type BuildGap = {
    price: number;
    scanDate: string | null;
    checks: GapCheck[];
    passesAll: boolean;
    window: PriceRange | null;
};

const positive = (value: unknown) => { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : null; };

export function repriced(row: ScanRow, k: number): ScanRow {
    const scale = (key: string, by: number) => row[key] == null ? row[key] : Number(row[key]) * by;
    return {
        ...row, last_price: scale("last_price", k), per: scale("per", k), pbr: scale("pbr", k),
        market_cap: scale("market_cap", k), ncav_ratio: scale("ncav_ratio", 1 / k),
    };
}

const STEPS = 40, STEP = 2 ** (1 / 8);
const ks = Array.from({ length: STEPS * 2 + 1 }, (_, i) => STEP ** (i - STEPS));

export function solveRange(row: ScanRow, price: number, passes: (row: ScanRow) => boolean): PriceRange | null {
    const at = ks.map(k => passes(repriced(row, k)));
    if (at.every(value => value === at[0])) return null;
    const runs: [number, number][] = [];
    at.forEach((value, i) => {
        if (value && (i === 0 || !at[i - 1])) runs.push([i, i]);
        if (value) runs[runs.length - 1][1] = i;
    });
    const distance = ([from, to]: [number, number]) => from > STEPS ? from - STEPS : to < STEPS ? STEPS - to : 0;
    const [from, to] = runs.reduce((best, run) => distance(run) < distance(best) ? run : best);
    const edge = (inside: number, outside: number) => {
        let [a, b] = [ks[inside], ks[outside]];
        for (let i = 0; i < 24; i++) { const mid = Math.sqrt(a * b); if (passes(repriced(row, mid))) a = mid; else b = mid; }
        return price * a;
    };
    return { min: from === 0 ? null : edge(from, from - 1), max: to === ks.length - 1 ? null : edge(to, to + 1) };
}

function metric(row: ScanRow, skill: ConditionId, country: Country): number | null {
    switch (skill) {
        case "pbr": return positive(row.pbr);
        case "per": return positive(row.per);
        case "ncav": return row.ncav_ratio != null && Number.isFinite(Number(row.ncav_ratio)) ? Number(row.ncav_ratio) : null;
        case "roe": return roeOf(row);
        case "mktcap": return scanMarketCap(row, country) || null;
        case "liquid": return scanTradingAmount(row, country);
        case "w52": return w52Position(row);
        case "graham": { const per = positive(row.per), pbr = positive(row.pbr); return per && pbr ? per * pbr : null; }
        default: return null;
    }
}

export function buildGap(row: ScanRow, country: Country, saved: DiscoveryRecipe): BuildGap | null {
    const price = positive(row.last_price);
    if (!price) return null;
    const recipe = discoveryRecipeFor(country, saved);
    const passesWith = (only: DiscoveryRecipe) => (candidate: ScanRow) => applyDiscovery([candidate], country, only).length === 1;
    const active = discoverySkillsFor(country, recipe.strategy, recipe.progression).filter(skill => conditionLevel(recipe.build, skill.id) > 0 && conditionUnlocked(recipe.build, skill, recipe.progression));
    const checks = active.map((skill): GapCheck => {
        const invested = conditionLevel(recipe.build, skill.id);
        const applied = Math.min(invested, recipe.applied?.[skill.id] ?? invested);
        const off = applied === 0;
        const alone = passesWith({ ...recipe, applied: { ...recipe.applied,
            ...Object.fromEntries(active.filter(other => other.id !== skill.id).map(other => [other.id, 0])) } });
        return {
            skill: skill.id, level: off ? invested : applied, off, value: metric(row, skill.id, country),
            pass: !off && alone(row), range: off ? null : solveRange(row, price, alone),
        };
    });
    const all = passesWith(recipe);
    return {
        price, scanDate: row.scan_date ? String(row.scan_date).replaceAll("-", "") : null, checks,
        passesAll: all(row), window: solveRange(row, price, all),
    };
}

export function findScanRow(rows: ScanRow[], ticker: string, country: Country) {
    const key = country === "KR" ? ticker.trim().padStart(6, "0") : ticker.trim().toUpperCase();
    return rows.find(row => String(row.ticker ?? "").trim().toUpperCase() === key) ?? null;
}
