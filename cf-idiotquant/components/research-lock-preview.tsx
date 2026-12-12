import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import type { LetterPick } from "@/lib/letterPick";
import type { SearchedPick } from "@/lib/server/searchedPick";

/** 메일 링크 없이 들어오면 그리는 가상 종목. */
const SAMPLE: LetterPick = { ticker: "", name: "", price: 25_000, fair: 30_000, date: null, us: false };

function LockedCard({ title, label, children }: { title: string; label: string; children: ReactNode }) {
    return (
        <div className="relative mt-3">
            <div aria-hidden="true" className="pointer-events-none select-none rounded-lg border bg-surface-card p-4 blur-[5px]">
                <p className="font-bold">{title}</p>
                {children}
            </div>
            <p className="absolute inset-0 flex items-center justify-center">
                <span className="rounded-full border border-dashed border-[var(--service-ink)] bg-[var(--service-panel)] px-3 py-1.5 text-sm font-semibold">🔒 {label}</span>
            </p>
        </div>
    );
}

function FairGap({ price, fair, money, t, day }: {
    price: number; fair: number; money: (value: number) => string; day: string | null | undefined;
    t: Awaited<ReturnType<typeof getTranslations<"common.lockPreview">>>;
}) {
    const upside = (fair / price - 1) * 100;
    const cheap = upside >= 0;
    const gap = `${cheap ? "+" : "−"}${Math.abs(Math.round(upside))}%`;
    const low = Math.min(price, fair), high = Math.max(price, fair), pad = (high - low) * 0.35 || high * 0.1;
    const at = (value: number) => `${((value - low + pad) / (high - low + pad * 2)) * 100}%`;
    return <>
        <p className="text-sm text-[var(--service-muted)]">
            {t("fairAndPrice", { fair: money(fair), price: money(price) })}
            {day && t("asOfMail", { day })}
        </p>
        <p className="mt-1 text-3xl font-bold tracking-tight">
            {cheap ? t("toFair") : t("aboveFair")}
            <span className="text-brand-ink">{gap}</span>
        </p>
        <div aria-hidden="true" className="relative mt-4 h-4">
            <span className="absolute inset-x-0 top-[7px] h-0.5 bg-[var(--service-line)]" />
            <span className="absolute top-[7px] h-0.5 bg-[var(--service-ink)]" style={{ left: at(low), right: `calc(100% - ${at(high)})` }} />
            <span className="absolute top-[2px] size-3 -translate-x-1/2 rotate-45 bg-[var(--service-ink)]" style={{ left: at(price) }} />
            <span className="absolute top-0 size-4 -translate-x-1/2 rounded-full border-2 border-[var(--service-ink)] bg-[var(--service-panel)]" style={{ left: at(fair) }} />
        </div>
    </>;
}

/** 결론 카드만 열고 나머지 장은 가린 종목 분석 화면. 버튼은 화면 아래에 고정한다. */
export default async function ResearchLockPreview({ pick, action }: { pick: LetterPick | SearchedPick | null; action: ReactNode }) {
    const t = await getTranslations("common.lockPreview");
    const searched = pick && "scan" in pick ? pick : null;
    const letter = pick && !("scan" in pick) ? pick : null;
    const stock = searched ? { ...searched, price: searched.scan?.price ?? null, fair: searched.scan?.fair ?? null }
        : letter ?? { ...SAMPLE, name: t("sampleName") };
    const locale = ({ ko: "ko-KR", en: "en-US", ja: "ja-JP" } as Record<string, string>)[await getLocale()] ?? "ko-KR";
    const money = (value: number) => stock.us ? `$${value.toLocaleString(locale, { maximumFractionDigits: 2 })}`
        : t("wonAmount", { amount: Math.round(value).toLocaleString(locale) });
    const day = letter?.date && `${letter.date.slice(4, 6)}.${letter.date.slice(6, 8)}`;
    const scanDay = searched?.scan && `${searched.scan.date.slice(5, 7)}.${searched.scan.date.slice(8, 10)}`;
    const { price, fair } = stock;

    return (
        <>
            {day && <p className="mb-3 rounded-lg border border-dashed border-[var(--service-line)] bg-[var(--service-panel)] px-3 py-2 text-sm">
                ✉ {t("openedFromLetter", { day })}
            </p>}
            <div className="flex flex-wrap items-baseline gap-x-2">
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{stock.name}</h1>
                <p className="text-sm text-[var(--service-muted)]">{pick ? stock.ticker : t("fictional")}</p>
            </div>
            <section aria-label={t("conclusion")} className="mt-3 rounded-lg border bg-surface-card p-4 tabular-nums">
                {price !== null && fair !== null ? <FairGap price={price} fair={fair} money={money} t={t} day={day} />
                    : <>
                        {price !== null && <p className="text-sm text-[var(--service-muted)]">{t("priceOnly", { price: money(price) })}</p>}
                        <p className="mt-1 break-keep text-xl font-bold tracking-tight">{t("noFair")}</p>
                    </>}
                {scanDay && <p className="mt-3 text-xs text-[var(--service-muted)]">{t("asOfClose", { day: scanDay })}</p>}
            </section>
            <LockedCard title={t("financialTrends")} label={t("financialTrendsLabel")}>
                <div className="mt-3 flex h-16 items-end gap-2">
                    {[30, 45, 40, 62, 80].map(height => <span key={height} className="flex-1 rounded-sm bg-neutral-300" style={{ height: `${height}%` }} />)}
                </div>
            </LockedCard>
            <LockedCard title={t("riskSignals")} label={t("riskSignals")}>
                <p className="mt-2 text-sm text-[var(--service-muted)]">{t("riskSignalsDetail")}</p>
            </LockedCard>
            <nav aria-label={t("unlock")}
                className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--service-ink)] bg-[var(--service-panel)] px-4 pt-2.5 pb-[calc(.625rem+env(safe-area-inset-bottom))] sm:px-8">
                <div className="mx-auto max-w-[60.5rem]">{action}</div>
            </nav>
        </>
    );
}
