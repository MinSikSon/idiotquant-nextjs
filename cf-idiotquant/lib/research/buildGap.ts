import { roeOf } from "@/app/(screener)/screener/filters";
import { DISCOVERY_SKILLS, applyDiscovery, conditionLevel, conditionUnlocked, discoveryRecipeFor, type DiscoveryRecipe } from "@/app/(screener)/screener/discovery";
import type { ConditionId } from "@/app/(screener)/screener/build";
import { scanMarketCap, scanTradingAmount } from "@/lib/utils/scanFinancials";
import { w52Position } from "@/lib/utils/stockRisk";

type Country = "KR" | "US";
type ScanRow = Record<string, any>;

/** 주가 구간. 한쪽이 null 이면 그쪽은 끝이 없다. */
export type PriceRange = { min: number | null; max: number | null };

export type GapCheck = {
    skill: ConditionId;
    level: number;
    /** 스크리너에서 꺼 둔 조건. 판정에 넣지 않는다. */
    off: boolean;
    /** 스크리너와 같은 필터로 이 조건 하나만 걸었을 때의 결과 */
    pass: boolean;
    /** 화면에 「지금 ○○」로 적는 이 종목의 지표값. 숫자로 적을 지표가 아니면 null. */
    value: number | null;
    /** 이 조건을 넘는 주가 구간. 주가와 상관없이 판정이 같으면 null. */
    range: PriceRange | null;
};

export type BuildGap = {
    /** 스캔 때 주가(scanDate 는 YYYYMMDD). 구간은 실적·자산이 그대로라고 보고 주가만 옮겨 구한다. */
    price: number;
    scanDate: string | null;
    checks: GapCheck[];
    /** 빌드 전체를 지금 넘는가 — 스크리너 결과에 이 종목이 있는가 */
    passesAll: boolean;
    /** 빌드 전체를 넘는 주가 구간. 주가와 상관없이 판정이 같으면 null. */
    window: PriceRange | null;
};

const positive = (value: unknown) => { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : null; };

/** 실적·자산은 그대로 두고 주가만 k 배로 옮긴 줄. 시가총액·PER·PBR 은 비례, NCAV 비율은 반비례한다. */
export function repriced(row: ScanRow, k: number): ScanRow {
    const scale = (key: string, by: number) => row[key] == null ? row[key] : Number(row[key]) * by;
    return {
        ...row, last_price: scale("last_price", k), per: scale("per", k), pbr: scale("pbr", k),
        market_cap: scale("market_cap", k), ncav_ratio: scale("ncav_ratio", 1 / k),
    };
}

// 주가를 1/32 배 ~ 32 배까지 훑고, 판정이 바뀌는 자리를 이분법으로 좁힌다.
const STEPS = 40, STEP = 2 ** (1 / 8);
const ks = Array.from({ length: STEPS * 2 + 1 }, (_, i) => STEP ** (i - STEPS));

/** 판정이 참인 주가 구간을 찾는다. 지금 넘으면 지금을 품은 구간, 못 넘으면 가장 가까운 구간. 주가와 상관없으면 null. */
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

/** 스크리너에 저장한 빌드의 조건마다 이 종목이 넘는지, 넘으려면 주가가 어디에 있어야 하는지 구한다. */
export function buildGap(row: ScanRow, country: Country, saved: DiscoveryRecipe): BuildGap | null {
    const price = positive(row.last_price);
    if (!price) return null;
    const recipe = discoveryRecipeFor(country, saved);
    const passesWith = (only: DiscoveryRecipe) => (candidate: ScanRow) => applyDiscovery([candidate], country, only).length === 1;
    const active = DISCOVERY_SKILLS.filter(skill => conditionLevel(recipe.build, skill.id) > 0 && conditionUnlocked(recipe.build, skill));
    const checks = active.map((skill): GapCheck => {
        const invested = conditionLevel(recipe.build, skill.id);
        const applied = Math.min(invested, recipe.applied?.[skill.id] ?? invested);
        const off = applied === 0;
        // 다른 조건을 모두 끄고 이 조건 하나만 적용 레벨로 건다. 기본 전략의 판정식도 스크리너와 같이 따라온다.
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

/** 스캔 목록에서 이 종목의 줄을 찾는다. 국내 코드는 6자리로 맞춘다. */
export function findScanRow(rows: ScanRow[], ticker: string, country: Country) {
    const key = country === "KR" ? ticker.trim().padStart(6, "0") : ticker.trim().toUpperCase();
    return rows.find(row => String(row.ticker ?? "").trim().toUpperCase() === key) ?? null;
}
