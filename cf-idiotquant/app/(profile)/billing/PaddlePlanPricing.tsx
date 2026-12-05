import { useId } from "react";

export type PaddleCycle = "monthly" | "annual";
export type PaddleOffer = { amount: number; currency: string };
export type PaddleOffers = Record<PaddleCycle, PaddleOffer>;

export const livePaddleOffers: PaddleOffers = {
    monthly: { amount: 1100, currency: "usd" },
    annual: { amount: 11000, currency: "usd" },
};

const usd = new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2,
});

export function PaddleCyclePicker({ cycle, offers, onChange }: {
    cycle: PaddleCycle;
    offers: PaddleOffers;
    onChange: (cycle: PaddleCycle) => void;
}) {
    const name = useId();
    const discount = Math.round((1 - offers.annual.amount / (offers.monthly.amount * 12)) * 100);

    return (
        <fieldset className="min-w-0">
            <legend className="mb-1.5 text-sm font-semibold">결제 주기</legend>
            <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[var(--service-line)] bg-[var(--service-canvas)] p-1">
                {(["monthly", "annual"] as const).map(option => (
                    <label key={option} className="relative cursor-pointer">
                        <input className="peer sr-only" type="radio" name={name} checked={cycle === option}
                            onChange={() => onChange(option)} />
                        <span className="flex min-h-11 flex-wrap items-center justify-center gap-x-1 rounded-md border border-transparent p-1 text-center text-sm font-semibold peer-checked:border-[var(--service-accent-ink)] peer-checked:bg-[var(--service-accent)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--service-accent-ink)]">
                            {option === "annual" ? "연간" : "월간"}
                            {option === "annual" && discount > 0 && <span className="whitespace-nowrap text-xs text-[var(--service-accent-ink)]">약 {discount}% 할인</span>}
                        </span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

export function PaddlePlanPrice({ cycle, offers }: { cycle: PaddleCycle; offers: PaddleOffers }) {
    const annual = cycle === "annual";
    const total = offers[cycle].amount / 100;
    const period = annual ? "연" : "월";

    return (
        <div aria-live="polite">
            <p className="text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
                {usd.format(annual ? total / 12 : total)} <span className="text-base font-semibold tracking-normal">/ {annual ? "월 환산" : "월"}</span>
            </p>
            <p className="mt-1 text-sm font-semibold">{period} {usd.format(total)} {annual ? "선불" : "결제"} · 한국 부가세 포함</p>
            <p className="mt-1 text-sm text-[var(--service-muted)]">세전 {period} {usd.format(total / 1.1)}</p>
        </div>
    );
}
