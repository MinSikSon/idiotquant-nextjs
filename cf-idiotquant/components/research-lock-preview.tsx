import type { ReactNode } from "react";
import type { LetterPick } from "@/lib/letterPick";

/** 메일 링크 없이 들어오면 그리는 가상 종목. */
const SAMPLE: LetterPick = { ticker: "", name: "가온정밀", price: 25_000, fair: 30_000, date: null, us: false };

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

/** 결론 카드만 열고 나머지 장은 가린 종목 분석 화면. 버튼은 화면 아래에 고정한다. */
export default function ResearchLockPreview({ pick, english, action }: { pick: LetterPick | null; english: boolean; action: ReactNode }) {
    const stock = pick ?? SAMPLE;
    const locale = english ? "en-US" : "ko-KR";
    const money = (value: number) => stock.us ? `$${value.toLocaleString(locale, { maximumFractionDigits: 2 })}`
        : english ? `₩${Math.round(value).toLocaleString(locale)}` : `${Math.round(value).toLocaleString(locale)}원`;
    const upside = (stock.fair / stock.price - 1) * 100;
    const cheap = upside >= 0;
    const gap = `${cheap ? "+" : "−"}${Math.abs(Math.round(upside))}%`;
    const day = stock.date && `${stock.date.slice(4, 6)}.${stock.date.slice(6, 8)}`;
    const low = Math.min(stock.price, stock.fair), high = Math.max(stock.price, stock.fair), pad = (high - low) * 0.35 || high * 0.1;
    const at = (value: number) => `${((value - low + pad) / (high - low + pad * 2)) * 100}%`;

    return (
        <>
            {day && <p className="mb-3 rounded-lg border border-dashed border-[var(--service-line)] bg-[var(--service-panel)] px-3 py-2 text-sm">
                ✉ {english ? `Opened from the ${day} quant letter` : `${day} 퀀트 레터에서 연 종목`}
            </p>}
            <div className="flex flex-wrap items-baseline gap-x-2">
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{stock.name}</h1>
                <p className="text-sm text-[var(--service-muted)]">{pick ? stock.ticker : english ? "Fictional company" : "가상 종목"}</p>
            </div>
            <section aria-label={english ? "Conclusion" : "결론"} className="mt-3 rounded-lg border bg-surface-card p-4 tabular-nums">
                <p className="text-sm text-[var(--service-muted)]">
                    {english ? `Fair value ${money(stock.fair)} · price ${money(stock.price)}` : `적정가 ${money(stock.fair)} · 현재가 ${money(stock.price)}`}
                    {day && (english ? ` (as of ${day} mail)` : ` (${day} 메일 기준)`)}
                </p>
                <p className="mt-1 text-3xl font-bold tracking-tight">
                    {cheap ? (english ? "To fair value " : "적정가까지 ") : (english ? "Above fair value " : "적정가보다 ")}
                    <span className="text-brand-ink">{gap}</span>
                </p>
                <div aria-hidden="true" className="relative mt-4 h-4">
                    <span className="absolute inset-x-0 top-[7px] h-0.5 bg-[var(--service-line)]" />
                    <span className="absolute top-[7px] h-0.5 bg-[var(--service-ink)]" style={{ left: at(low), right: `calc(100% - ${at(high)})` }} />
                    <span className="absolute top-[2px] size-3 -translate-x-1/2 rotate-45 bg-[var(--service-ink)]" style={{ left: at(stock.price) }} />
                    <span className="absolute top-0 size-4 -translate-x-1/2 rounded-full border-2 border-[var(--service-ink)] bg-[var(--service-panel)]" style={{ left: at(stock.fair) }} />
                </div>
            </section>
            <LockedCard title={english ? "Financial trends" : "재무 흐름 10년"} label={english ? "Revenue, profit and debt for 10 years" : "매출·영업이익·부채비율 10년"}>
                <div className="mt-3 flex h-16 items-end gap-2">
                    {[30, 45, 40, 62, 80].map(height => <span key={height} className="flex-1 rounded-sm bg-neutral-300" style={{ height: `${height}%` }} />)}
                </div>
            </LockedCard>
            <LockedCard title={english ? "Risk signals" : "위험 신호"} label={english ? "Risk signals" : "위험 신호"}>
                <p className="mt-2 text-sm text-[var(--service-muted)]">{english ? "Cash flow · inventory · governance · capital impairment" : "현금흐름 · 재고 · 지배구조 · 자본잠식"}</p>
            </LockedCard>
            <nav aria-label={english ? "Unlock stock analysis" : "종목 분석 열기"}
                className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--service-ink)] bg-[var(--service-panel)] px-4 pt-2.5 pb-[calc(.625rem+env(safe-area-inset-bottom))] sm:px-8">
                <div className="mx-auto max-w-[60.5rem]">{action}</div>
            </nav>
        </>
    );
}
