import { useId } from "react";
import { useTranslations } from "next-intl";

export type PassPlan = "1m" | "3m" | "12m";

/** 표시용 가격. 결제 금액은 Billing Worker 가 정한다. */
export const passPlans: Record<PassPlan, { amount: number; days: number; months: number }> = {
    "1m": { amount: 13900, days: 30, months: 1 },
    "3m": { amount: 37900, days: 90, months: 3 },
    "12m": { amount: 139000, days: 365, months: 12 },
};

export const isPassPlan = (value: unknown): value is PassPlan =>
    typeof value === "string" && Object.hasOwn(passPlans, value);

const won = (amount: number) => `₩${Math.round(amount).toLocaleString("ko-KR")}`;
const discount = (plan: PassPlan) =>
    Math.round((1 - passPlans[plan].amount / (passPlans["1m"].amount * passPlans[plan].months)) * 100);

export function PassPlanPicker({ plan, onChange }: { plan: PassPlan; onChange: (plan: PassPlan) => void }) {
    const name = useId();
    const t = useTranslations("planPicker");

    return (
        <fieldset className="min-w-0">
            <legend className="mb-1.5 text-sm font-semibold">{t("passPeriod")}</legend>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-[var(--service-line)] bg-[var(--service-canvas)] p-1">
                {(Object.keys(passPlans) as PassPlan[]).map(option => (
                    <label key={option} className="relative cursor-pointer">
                        <input className="peer sr-only" type="radio" name={name} checked={plan === option}
                            onChange={() => onChange(option)} />
                        <span className="flex min-h-11 flex-col items-center justify-center rounded-md border border-transparent p-1 text-center text-sm font-semibold peer-checked:border-[var(--service-accent-ink)] peer-checked:bg-[var(--service-accent)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--service-accent-ink)]">
                            {t("passMonths", { months: passPlans[option].months })}
                            {discount(option) > 0 && <span className="whitespace-nowrap text-xs text-[var(--service-accent-ink)]">{t("discount", { percent: discount(option) })}</span>}
                        </span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

export function PassPlanPrice({ plan }: { plan: PassPlan }) {
    const { amount, days, months } = passPlans[plan];
    const t = useTranslations("planPicker");

    return (
        <div aria-live="polite">
            <p className="text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
                {won(amount / months)} <span className="text-base font-semibold tracking-normal">/ {months > 1 ? t("perMonthEq") : t("perMonth")}</span>
            </p>
            <p className="mt-1 text-sm font-semibold">{t("passOnce", { months, price: won(amount) })}</p>
            <p className="mt-1 text-sm text-[var(--service-muted)]">{t("passNoAuto", { days })}</p>
        </div>
    );
}
