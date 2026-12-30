import { discoveryRecipeFor, KEYSTONES, readDiscoveryCode, recipeConditions, type DiscoveryRecipe } from "@/app/(screener)/screener/discovery";
import type { ConditionId } from "@/app/(screener)/screener/build";
import { buildWords } from "@/app/(screener)/screener/buildWords";
import { LATER_MONTHS, lastScanDay, meanChange, MOST_PICKS, PAST_MONTHS, pastChange, pastOutcome, pastPrices, type RecordedStop, type ScanStock } from "@/lib/pastTrip";
import { discoveryTranslator, loadMailingScan, screenerMailingPicks, type MailingLocale } from "@/lib/server/mailingScan";
import { sharedRows } from "@/lib/server/sharedRows";

const RECORDED_IN: Partial<Record<ConditionId, string>> = {
    clean: "stat_cls_code", liquid: "acml_tr_pbmn", w52: "w52_hgpr", tax: "income_tax", cash: "operating_cash_flow_history",
};
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

const MONTH_SECONDS = 60 * 60;
const LATEST_SECONDS = 10 * 60;

const monthlyScans = <T,>(path: string) => sharedRows(`scan-months${path}`, path ? MONTH_SECONDS : LATEST_SECONDS, () => fetchMonthly<T>(path));

async function fetchMonthly<T>(path: string): Promise<T[]> {
    const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
    if (!base) throw new Error("past_scan_not_configured");
    const response = await fetch(`${base}/scan/months${path}?country=KR`, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000) });
    const result = response.ok ? await response.json() : null;
    if (!Array.isArray(result?.data)) throw new Error("past_scan_unavailable");
    return result.data;
}

export async function pastMonths(): Promise<string[]> {
    return (await monthlyScans<string>("")).filter(month => MONTH.test(month)).sort().slice(-PAST_MONTHS);
}

export function unrecordedConditions(rows: ScanStock[], recipe: DiscoveryRecipe, locale: MailingLocale) {
    const t = discoveryTranslator(locale), words = buildWords(t, "KR");
    const recorded = (id: ConditionId) => {
        const field = RECORDED_IN[id];
        return !field || rows.filter(row => row[field] !== null && row[field] !== undefined && row[field] !== "").length * 2 > rows.length;
    };
    const missing = recipeConditions("KR", recipe).filter(({ skill }) => !recorded(skill.id)).map(({ skill, level }) => words.levelLabel(skill, level - 1));
    return recipe.keystone && !recorded(KEYSTONES[recipe.keystone].boost) ? [t(`keystones.${recipe.keystone}.name`), ...missing] : missing;
}

const byTicker = (rows: ScanStock[]) => new Map(rows.map(row => [String(row.ticker), row]));
type Around = { previous: ScanStock[]; laters: ScanStock[][] };

export function visitMonth(month: string, before: ScanStock[], after: ScanStock[], latest: ScanStock[], saved: DiscoveryRecipe, locale: MailingLocale, around: Around = { previous: [], laters: [] }): RecordedStop | null {
    const recipe = discoveryRecipeFor("KR", saved), from = lastScanDay(before), to = lastScanDay(after);
    if (!from || to <= from) return null;
    const missing = unrecordedConditions(before, recipe, locale);
    if (missing.length) return { month, from, to, kind: "skipped", missing };
    const now = byTicker(before), later = byTicker(after), latestOf = byTicker(latest);
    const previous = byTicker(around.previous), laters = around.laters.map(byTicker);
    const outcomeOf = (ticker: string) => pastOutcome(now.get(ticker)!, later.get(ticker), previous.get(ticker), laters.map(rows => rows.get(ticker)));
    const { count, stocks } = screenerMailingPicks(before, "KR", recipe, locale, MOST_PICKS);
    const picks = stocks.map(({ ticker, name }) => {
        const outcome = outcomeOf(ticker);
        return { ticker, name, ...pastPrices(now.get(ticker)!, outcome.after, latestOf.get(ticker)), ...outcome.result };
    });
    return {
        month, from, to, kind: "visited", found: count, picks,
        everyone: meanChange(before.map(row => outcomeOf(String(row.ticker)).result)),
    };
}

async function loadAround(months: string[], index: number, latest: ScanStock[]): Promise<Around> {
    const load = (month: string) => monthlyScans<ScanStock>(`/${month}`);
    const [previous, ...recorded] = await Promise.all([index > 0 ? load(months[index - 1]) : [], ...months.slice(index + 2, index + 2 + LATER_MONTHS).map(load)]);
    return { previous, laters: index + 1 < months.length ? [...recorded, latest].slice(0, LATER_MONTHS) : [] };
}

export async function pastStop(month: string, code: string, locale: MailingLocale): Promise<RecordedStop | null | undefined> {
    const recipe = readDiscoveryCode(code)?.recipe;
    const months = recipe ? await pastMonths() : [];
    const index = months.indexOf(month);
    if (!recipe || index < 0) return undefined;
    const next = months[index + 1], newest = months[months.length - 1];
    const before = monthlyScans<ScanStock>(`/${month}`), latest = sharedRows("scan-latest-kr", LATEST_SECONDS, () => loadMailingScan("KR", "member-mailing"));
    const after = next ? monthlyScans<ScanStock>(`/${next}`) : latest;
    const recorded = newest === month ? before : newest === next ? after : monthlyScans<ScanStock>(`/${newest}`);
    const scans = await Promise.all([before, after, recorded, latest]);
    const later = byTicker(scans[1]);
    const around = scans[0].some(row => pastChange(row, later.get(String(row.ticker))).kind === "gone") ? await loadAround(months, index, scans[3]) : undefined;
    return visitMonth(month, scans[0], scans[1], [...scans[2], ...scans[3]], recipe, locale, around);
}
