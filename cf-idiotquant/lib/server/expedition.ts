import { createTranslator } from "next-intl";
import { averageChange, changeOf, closeRange, completedThrough, EXPEDITION_DAYS, EXPEDITION_XP, expeditionEvents, followExpedition, pickKey, type DailyClose, type ExpeditionEvent, type ExpeditionMarket, type ExpeditionPath, type ExpeditionTrip } from "@/lib/expedition";
import type { ExpeditionJournal, ExpeditionLetter, ExpeditionState } from "@/lib/expeditionView";
import { storedScreenerBuildCode, type SavedScreenerBuild } from "@/app/(screener)/screener/savedBuild";
import { moreJournalXp } from "@/app/(screener)/screener/land/relicEffects";
import { attendanceXp, ensureAttendance } from "@/lib/server/attendance";
import { openExpeditionBuild } from "@/lib/server/expeditionBuild";
import { loadMailingScan, type MailingLocale } from "@/lib/server/mailingScan";
import { newsletterMarketBase } from "@/lib/server/newsletterMarket";
import { savedLands } from "@/lib/server/savedLands";
import { serverMessages } from "@/lib/server/requestLocale";
import { historyQuotes } from "@/lib/utils/newsletterHistory";

type D1Statement = {
    bind: (...values: unknown[]) => D1Statement;
    run: () => Promise<unknown>;
    first: <T>() => Promise<T | null>;
    all: <T>() => Promise<{ results: T[] }>;
};
export type ExpeditionDatabase = { prepare: (query: string) => D1Statement; batch: (statements: D1Statement[]) => Promise<{ results?: unknown[] }[]> };
type TripRow = { id: number; departed_at: number; trip: string };
type JournalRow = TripRow & { journal: string; number: number };

const JOURNALS_SHOWN = 30;
const INDEX_FUNDS = { KR: { ticker: "069500", name: "KODEX 200" }, US: { ticker: "SPY", name: "SPY" } } as const;
const TABLE = `CREATE TABLE IF NOT EXISTS screener_expeditions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    departed_at INTEGER NOT NULL,
    trip TEXT NOT NULL,
    journal TEXT,
    received_at INTEGER
)`;
const ONE_TRIP = "CREATE UNIQUE INDEX IF NOT EXISTS idx_screener_expeditions_active ON screener_expeditions(user_id) WHERE received_at IS NULL";
const BY_USER = "CREATE INDEX IF NOT EXISTS idx_screener_expeditions_user ON screener_expeditions(user_id, id)";
const SAVED_BUILDS = `CREATE TABLE IF NOT EXISTS user_screener_builds (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    view TEXT NOT NULL,
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
)`;

export function expeditionDatabase(): ExpeditionDatabase | undefined {
    const env = (process as typeof process & { env: { DB?: ExpeditionDatabase; db?: ExpeditionDatabase } }).env;
    return env.DB ?? env.db;
}

async function ensureTables(db: ExpeditionDatabase) {
    for (const query of [TABLE, ONE_TRIP, BY_USER, SAVED_BUILDS]) await db.prepare(query).run();
}

const expeditionText = (locale: MailingLocale) => createTranslator({ locale, messages: serverMessages(locale), namespace: "expedition" });
type Text = ReturnType<typeof expeditionText>;

export function percentText(change: number | null, unknown = "—") {
    if (change === null) return unknown;
    const rounded = Math.round(change * 1000) / 10;
    return `${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}${Math.abs(rounded).toFixed(1)}%`;
}

export function letterText(event: ExpeditionEvent, t: Text): ExpeditionLetter {
    const { day } = event;
    if (event.kind === "quiet") return { day, title: t("letter.quiet"), text: t("letter.quietText") };
    const since = t("letter.since", { change: percentText(event.change) });
    if (event.kind === "out") {
        return { day, title: t("letter.out", { name: event.name }), text: event.rules.length ? `${t("letter.rule", { rule: event.rules.join(" · ") })} · ${since}` : since };
    }
    const change = `${Math.abs(event.move * 100).toFixed(1)}%`;
    return { day, title: t(event.move > 0 ? "letter.up" : "letter.down", { name: event.name, change }), text: since };
}

async function loadCloses({ market, ticker }: { market: ExpeditionMarket; ticker: string }, departedAt: number, now: number): Promise<DailyClose[]> {
    const { from, through } = closeRange(market, departedAt, now);
    const compact = (date: string) => date.replaceAll("-", "");
    const query = market === "US"
        ? new URLSearchParams({ PDNO: ticker, FID_INPUT_DATE_1: compact(through), adjusted: "true" })
        : new URLSearchParams({ PDNO: ticker, FID_INPUT_DATE_1: compact(from), FID_INPUT_DATE_2: compact(through) });
    const path = market === "US" ? "/uapi/overseas-price/v1/quotations/dailyprice" : "/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice";
    const response = await fetch(`${newsletterMarketBase()}${path}?${query}`, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error("expedition_prices_unavailable");
    const payload = await response.json();
    if (payload?.rt_cd !== "0" || !Array.isArray(payload.output2)) throw new Error("expedition_prices_unavailable");
    return historyQuotes(payload.output2, market, through);
}

async function travel(trip: ExpeditionTrip, now: number) {
    const loaded = await Promise.allSettled(trip.picks.map(async pick => [pickKey(pick), await loadCloses(pick, trip.departedAt, now)] as const));
    const closes = new Map(loaded.flatMap(result => result.status === "fulfilled" ? [result.value] : []));
    const clock = trip.picks[0].market;
    if (!trip.picks.some(pick => pick.market === clock && closes.get(pickKey(pick))?.length)) throw new Error("expedition_prices_unavailable");
    return followExpedition(trip, closes, now);
}

const eventsOf = (trip: ExpeditionTrip, path: ExpeditionPath, locale: MailingLocale) => {
    const build = openExpeditionBuild(trip.build);
    return expeditionEvents(path, (pick, price) => build?.brokenRules(pick, price, locale) ?? null);
};
const readTrip = (row: TripRow): ExpeditionTrip => JSON.parse(row.trip);
const outline = ({ name, form, conditions, build }: ExpeditionTrip) =>
    ({ name, form, conditions, build: openExpeditionBuild(build)?.saved ?? null });

async function activeRow(db: ExpeditionDatabase, userId: string) {
    return db.prepare("SELECT id, departed_at, trip FROM screener_expeditions WHERE user_id = ? AND received_at IS NULL").bind(userId).first<TripRow>();
}

export async function expeditionState(db: ExpeditionDatabase, userId: string, locale: MailingLocale, now = Date.now()): Promise<ExpeditionState> {
    await ensureTables(db);
    const [row, { results }] = await Promise.all([
        activeRow(db, userId),
        db.prepare(`SELECT id, departed_at, trip, journal, (SELECT COUNT(*) FROM screener_expeditions AS earlier WHERE earlier.user_id = screener_expeditions.user_id AND earlier.id <= screener_expeditions.id) AS number
            FROM screener_expeditions WHERE user_id = ? AND received_at IS NOT NULL ORDER BY id DESC LIMIT ${JOURNALS_SHOWN}`)
            .bind(userId).all<JournalRow>(),
    ]);
    const journals = results.map(item => ({ id: item.id, number: item.number, departedAt: item.departed_at, ...outline(readTrip(item)), ...JSON.parse(item.journal) as ExpeditionJournal }));
    if (!row) return { trip: null, journals };
    const trip = readTrip(row), path = await travel(trip, now), t = expeditionText(locale);
    return {
        journals,
        trip: {
            id: row.id, departedAt: row.departed_at, ...outline(trip), day: path.day, days: EXPEDITION_DAYS, home: path.home,
            letters: eventsOf(trip, path, locale).map(event => letterText(event, t)),
            picks: path.picks.map(item => ({ market: item.pick.market, ticker: item.pick.ticker, name: item.pick.name, change: changeOf(item) })),
        },
    };
}

export async function departExpedition(db: ExpeditionDatabase, userId: string, saved: SavedScreenerBuild, locale: MailingLocale, now = Date.now()): Promise<"departed" | "away" | "empty"> {
    await ensureTables(db);
    if (await activeRow(db, userId)) return "away";
    const stored = { code: storedScreenerBuildCode(saved), view: saved.view };
    const build = openExpeditionBuild(stored)!;
    const markets: ExpeditionMarket[] = saved.view === "both" ? ["KR", "US"] : [saved.view];
    const found = await Promise.all(markets.map(async market => build.pick(await loadMailingScan(market, "member-mailing"), market, locale)));
    const picks = found.flatMap(result => result.picks);
    if (!picks.length) return "empty";
    const { name, conditions } = found[0];
    const trip: ExpeditionTrip = { departedAt: now, build: stored, name, form: build.form, conditions, picks };
    const [, added] = await db.batch([
        db.prepare(`INSERT INTO user_screener_builds (user_id, code, view, updated_at) VALUES (?, ?, ?, strftime('%s', 'now'))
            ON CONFLICT(user_id) DO UPDATE SET code = excluded.code, view = excluded.view, updated_at = CASE WHEN code = excluded.code THEN updated_at ELSE excluded.updated_at END`).bind(userId, stored.code, stored.view),
        db.prepare("INSERT INTO screener_expeditions (user_id, departed_at, trip) VALUES (?, ?, ?) ON CONFLICT DO NOTHING RETURNING id").bind(userId, now, JSON.stringify(trip)),
    ]);
    return added.results?.length ? "departed" : "away";
}

export async function receiveJournal(db: ExpeditionDatabase, userId: string, locale: MailingLocale, now = Date.now()): Promise<{ xp: number; gained: number } | null> {
    await ensureTables(db);
    const row = await activeRow(db, userId);
    if (!row) return null;
    const trip = readTrip(row), path = await travel(trip, now);
    if (!path.home) return null;
    const clock = trip.picks[0].market, fund = INDEX_FUNDS[clock];
    const fundCloses = await loadCloses({ market: clock, ticker: fund.ticker }, trip.departedAt, now).catch(() => []);
    const priceOn = (date: string) => fundCloses.filter(close => close.date <= date).at(-1)?.price;
    const before = priceOn(completedThrough(clock, trip.departedAt)), after = priceOn(path.dates[EXPEDITION_DAYS - 1]);
    const gone = new Set(eventsOf(trip, path, locale).flatMap(event => event.kind === "out" ? [event.key] : []));
    const rows = path.picks.map(item => ({ market: item.pick.market, ticker: item.pick.ticker, name: item.pick.name, change: changeOf(item), out: gone.has(item.key) }));
    const journal: ExpeditionJournal = {
        rows, average: averageChange(rows.filter(item => item.market === clock).map(item => item.change)), market: clock,
        index: before && after ? { name: fund.name, change: after / before - 1 } : null,
    };
    await ensureAttendance();
    const gained = EXPEDITION_XP + moreJournalXp((await savedLands(db, userId)).relics);
    const [, received] = await db.batch([
        db.prepare(`INSERT INTO user_attendance (user_id, xp, last_day)
            SELECT user_id, ?, '' FROM screener_expeditions WHERE id = ? AND received_at IS NULL
            ON CONFLICT(user_id) DO UPDATE SET xp = xp + excluded.xp`).bind(gained, row.id),
        db.prepare("UPDATE screener_expeditions SET journal = ?, received_at = ? WHERE id = ? AND received_at IS NULL RETURNING id").bind(JSON.stringify(journal), now, row.id),
    ]);
    return received.results?.length ? { xp: await attendanceXp(userId), gained } : null;
}

export type ExpeditionMail = {
    form: string;
    preference: string | null;
    subject: string | null;
    title: string;
    text: string;
    action: { label: string; path: string } | null;
    since: { label: string; added: string; changes: Record<string, string> } | null;
};
const SHEET_PATH = "/screener?expedition=1";

export async function expeditionMail(db: ExpeditionDatabase, userId: string, locale: MailingLocale, now = Date.now()): Promise<ExpeditionMail | null> {
    await ensureTables(db);
    const t = expeditionText(locale), row = await activeRow(db, userId);
    if (!row) {
        const stored = await db.prepare("SELECT code, view FROM user_screener_builds WHERE user_id = ?").bind(userId).first<{ code: string; view: string }>();
        const build = stored && openExpeditionBuild(stored);
        return build && { form: build.form, preference: null, subject: null, title: t("mail.rest"), text: t("mail.restText"), action: { label: t("mail.send"), path: SHEET_PATH }, since: null };
    }
    const trip = readTrip(row), path = await travel(trip, now), build = openExpeditionBuild(trip.build);
    const shared = {
        form: trip.form,
        preference: build && `${build.saved.view === "both" ? "KR,US" : build.saved.view}:${build.saved.code}`,
        since: { label: t("mail.since"), added: t("mail.added"), changes: Object.fromEntries(path.picks.map(item => [item.key, percentText(changeOf(item))])) },
    };
    if (path.home) {
        return { ...shared, subject: path.arrivedToday ? t("mail.homeSubject") : null, title: t("mail.home"), text: t("mail.homeText", { count: trip.picks.length }), action: { label: t("mail.receive"), path: SHEET_PATH } };
    }
    const event = eventsOf(trip, path, locale).at(-1);
    if (!event) return { ...shared, subject: t("mail.leftSubject"), title: t("mail.left"), text: t("mail.leftText"), action: null };
    const letter = letterText(event, t);
    return { ...shared, subject: t("mail.awaySubject", { day: path.day, title: letter.title }), title: t("mail.away", { day: path.day }), text: `${letter.title}. ${letter.text}`, action: null };
}
