import { applyFilters, roeOf } from "@/app/(screener)/screener/filters";
import { EMPTY_BUILD, SKILLS, buildFilters, type Build, type SkillId } from "@/app/(screener)/screener/build";
import { scanMarketCap } from "@/lib/utils/scanFinancials";
import { w52Position } from "@/lib/utils/stockRisk";

type Country = "KR" | "US";
type ScanRow = Record<string, any>;

/** 주가 구간. 한쪽이 null 이면 그쪽은 끝이 없다. */
export type PriceRange = { min: number | null; max: number | null };

export type GapCheck = {
    skill: SkillId;
    level: number;
    /** 메일과 같은 필터로 판정한 결과 */
    pass: boolean;
    /** 화면에 「지금 ○○」로 적는 이 종목의 지표값. 숫자로 적을 지표가 아니면 null. */
    value: number | null;
    /** 이 조건을 넘는 주가 구간. 주가와 상관없는 조건이면 null. */
    range: PriceRange | null;
};

export type BuildGap = {
    /** 스캔 때 주가(scanDate 는 YYYYMMDD). 구간은 이 가격을 기준으로 실적·자산이 그대로라고 보고 계산한다. */
    price: number;
    scanDate: string | null;
    checks: GapCheck[];
    /** 모든 조건을 함께 넘는 주가 구간. 주가와 상관없는 조건에서 걸리면 null. */
    window: PriceRange | null;
};

const positive = (value: unknown) => { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : null; };

const filtersFor = (country: Country, build: Build) => ({
    country, strategies: new Set<string>(), q: "", markets: new Set<string>(), sectors: new Set<string>(), minTrAmt: 0,
    ...buildFilters(build, country),
});
const passes = (row: ScanRow, country: Country, build: Build) => applyFilters([row], filtersFor(country, build)).length === 1;

/** 지표가 주가에 비례(PBR·PER·시가총액)하거나 반비례(NCAV)하므로, 문턱값이 되는 주가를 거꾸로 구한다. */
function priceRange(row: ScanRow, patch: Record<string, unknown>, price: number, country: Country): PriceRange | null {
    if (typeof patch.maxPbr === "number") { const pbr = positive(row.pbr); return pbr ? { min: null, max: price * patch.maxPbr / pbr } : null; }
    if (typeof patch.maxPer === "number") { const per = positive(row.per); return per ? { min: null, max: price * patch.maxPer / per } : null; }
    if (typeof patch.minNcav === "number") { const ncav = positive(row.ncav_ratio); return ncav ? { min: null, max: price * ncav / patch.minNcav } : null; }
    if (typeof patch.minMarketCap === "number") {
        const cap = scanMarketCap(row, country);
        return cap > 0 ? { min: price * patch.minMarketCap / cap, max: null } : null;
    }
    if (typeof patch.maxW52Pos === "number") {
        const hi = Number(row.w52_hgpr), lo = Number(row.w52_lwpr);
        return Number.isFinite(hi) && Number.isFinite(lo) && hi > lo ? { min: null, max: lo + patch.maxW52Pos / 100 * (hi - lo) } : null;
    }
    // 극단값: PER 2배 미만·PBR 0.1배 미만이면 빠지므로 그 위가 통과 구간이다. ROE 50% 초과는 주가와 상관없다.
    if (patch.excludeOutliers === true && roeOf(row) <= 50) {
        const per = positive(row.per), pbr = positive(row.pbr);
        const floors = [per && price * 2 / per, pbr && price * 0.1 / pbr].filter((n): n is number => !!n);
        return floors.length ? { min: Math.max(...floors), max: null } : null;
    }
    return null;
}

const inside = (range: PriceRange, price: number) => (range.min === null || price >= range.min) && (range.max === null || price <= range.max);

function metric(row: ScanRow, skill: SkillId, country: Country): number | null {
    switch (skill) {
        case "pbr": return positive(row.pbr);
        case "per": return positive(row.per);
        case "ncav": return Number.isFinite(Number(row.ncav_ratio)) && row.ncav_ratio !== null ? Number(row.ncav_ratio) : null;
        case "roe": return roeOf(row);
        case "mktcap": return scanMarketCap(row, country) || null;
        case "w52": return w52Position(row);
        default: return null;
    }
}

const intersect =(a: PriceRange, b: PriceRange): PriceRange => ({
    min: a.min === null ? b.min : b.min === null ? a.min : Math.max(a.min, b.min),
    max: a.max === null ? b.max : b.max === null ? a.max : Math.min(a.max, b.max),
});

/** 저장한 빌드의 조건마다 이 종목이 넘는지, 넘으려면 주가가 어디에 있어야 하는지 구한다. */
export function buildGap(row: ScanRow, country: Country, build: Build): BuildGap | null {
    const price = positive(row.last_price);
    if (!price) return null;
    const checks: GapCheck[] = SKILLS.filter(skill => build[skill.id] > 0).map(skill => {
        const level = build[skill.id];
        const single = { ...EMPTY_BUILD, [skill.id]: level };
        const pass = passes(row, country, single);
        const range = priceRange(row, skill.levels(country)[level - 1].patch as Record<string, unknown>, price, country);
        // 판정이 주가로 설명될 때만 구간을 준다. 구간 안인데 걸렸다면 원인은 주가가 아니다.
        return { skill: skill.id, level, pass, value: metric(row, skill.id, country), range: range && inside(range, price) === pass ? range : null };
    });
    const blocked = checks.some(check => !check.pass && check.range === null);
    const window = blocked ? null : checks.reduce<PriceRange>((all, check) => check.range ? intersect(all, check.range) : all, { min: null, max: null });
    const empty = window && window.min !== null && window.max !== null && window.min > window.max;
    return { price, scanDate: row.scan_date ? String(row.scan_date).replaceAll("-", "") : null, checks, window: empty ? null : window };
}

/** 스캔 목록에서 이 종목의 줄을 찾는다. 국내 코드는 6자리로 맞춘다. */
export function findScanRow(rows: ScanRow[], ticker: string, country: Country) {
    const key = country === "KR" ? ticker.trim().padStart(6, "0") : ticker.trim().toUpperCase();
    return rows.find(row => String(row.ticker ?? "").trim().toUpperCase() === key) ?? null;
}
