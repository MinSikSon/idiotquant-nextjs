"use client";

import { X } from "lucide-react";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";

import { EARLY_ACCESS, earlyAccessStartPath } from "@/lib/researchAccess";
import { mailingSignupPath } from "@/lib/mailingPreferences";
import { livePaddleOffers, PaddleCyclePicker, PaddlePlanPrice, type PaddleCycle } from "./PaddlePlanPricing";
import { PassPlanPicker, PassPlanPrice, passPlans, type PassPlan } from "./PassPlanPricing";

const passCheckout = process.env.NEXT_PUBLIC_PAYAPP_CHECKOUT === "true";
const liveCheckout = !passCheckout && process.env.NEXT_PUBLIC_PADDLE_CHECKOUT === "true";
const PLANS_PARAM = "plans";
const PLAN_LOCATION_CHANGED = "plan-picker:location-changed";

function subscribeToPlanLocation(onChange: () => void) {
    window.addEventListener("popstate", onChange);
    window.addEventListener(PLAN_LOCATION_CHANGED, onChange);
    return () => {
        window.removeEventListener("popstate", onChange);
        window.removeEventListener(PLAN_LOCATION_CHANGED, onChange);
    };
}

function plansInLocation() {
    return new URLSearchParams(window.location.search).has(PLANS_PARAM);
}

const closedOnServer = () => false;

const loginUrl = (callbackUrl: string) => `/login?${new URLSearchParams({ callbackUrl })}`;

/** 요금제 선택창. 열림 상태를 주소의 ?plans 로 남겨 뒤로·앞으로 쓸기가 창을 닫고 연다. */
export function usePlanPicker() {
    const open = useSyncExternalStore(subscribeToPlanLocation, plansInLocation, closedOnServer);
    const show = useCallback(() => {
        const url = new URL(window.location.href);
        url.searchParams.set(PLANS_PARAM, "1");
        window.history.pushState({ plans: true }, "", url.href);
        window.dispatchEvent(new Event(PLAN_LOCATION_CHANGED));
    }, []);
    const close = useCallback(() => {
        if (window.history.state?.plans) {
            window.history.back();
            return;
        }
        const url = new URL(window.location.href);
        url.searchParams.delete(PLANS_PARAM);
        window.history.replaceState(null, "", url.href);
        window.dispatchEvent(new Event(PLAN_LOCATION_CHANGED));
    }, []);
    return { open, show, close };
}

/** mailing 을 주면 /mailing 에서 찍은 빌드를 들고 온 것이다. 어느 요금제를 골라도 로그인 뒤 가입한 메일로 그 빌드를 신청하고, 유료는 이어서 결제한다. */
export default function PlanPicker({ onClose, mailing }: { onClose: () => void; mailing?: { preference: string; name: string } }) {
    const t = useTranslations("planPicker");
    const research = EARLY_ACCESS ? t("research") : passCheckout ? t("researchPass") : t("researchSub");
    const comparison = [
        [t("letter"), t("included"), t("included")],
        [t("rowMailValuation"), t("included"), t("included")],
        [t("rowMailRisk"), "—", t("included")],
        [t("rowResearch"), "—", t("included")],
        EARLY_ACCESS ? [t("rowPayment"), "—", t("rowEarly")] : passCheckout ? [t("rowPayment"), "—", t("rowPass")] : [t("rowCycle"), "—", liveCheckout ? t("rowCycleBoth") : t("rowCycleMonthly")],
    ];
    const dialog = useRef<HTMLDialogElement | null>(null);
    const [cycle, setCycle] = useState<PaddleCycle>("monthly");
    const [plan, setPlan] = useState<PassPlan>("3m");
    const paidPath = EARLY_ACCESS ? earlyAccessStartPath() : passCheckout ? `/billing?plan=${plan}` : liveCheckout ? `/billing?cycle=${cycle}` : "/billing";
    const freeHref = loginUrl(mailing ? mailingSignupPath(mailing.preference) : "/mailing");
    const paidHref = loginUrl(mailing ? mailingSignupPath(mailing.preference, paidPath) : paidPath);
    const attach = useCallback((element: HTMLDialogElement | null) => {
        if (!element) dialog.current?.close();
        dialog.current = element;
        if (element && !element.open) element.showModal();
    }, []);

    return (
        <dialog ref={attach} aria-labelledby="plan-picker-title"
            onCancel={event => { event.preventDefault(); onClose(); }}
            onClick={event => { if (event.target === dialog.current) onClose(); }}
            className="mx-auto mb-0 mt-auto max-h-[94dvh] w-full max-w-5xl break-keep rounded-t-2xl border border-neutral-300 bg-surface-canvas px-4 pb-7 pt-6 text-neutral-900 backdrop:bg-black/55 dark:border-border-subtle-dark dark:bg-surface-dark-canvas dark:text-neutral-100 sm:my-auto sm:rounded-2xl sm:px-10 sm:pb-10 sm:pt-8">
            <button type="button" aria-label={t("close")} onClick={onClose}
                className="service-button-quiet absolute right-2 top-2 inline-flex size-11 items-center justify-center rounded-full">
                <X aria-hidden size={22} />
            </button>
            <h2 id="plan-picker-title" className={`${mailing ? "mb-3" : "mb-6"} pr-10 text-3xl font-semibold tracking-tight sm:text-5xl`}>{passCheckout ? t("titlePass") : t("titleSub")}</h2>
            {mailing && <p className="mb-5 rounded-xl border border-dashed border-[var(--service-line)] bg-[var(--service-panel)] px-3 py-2 text-sm text-[var(--service-muted)]">
                {t.rich("carryBuild", { name: mailing.name, strong: chunks => <strong className="text-[var(--service-ink)]">{chunks}</strong> })}
            </p>}
            <div className="grid items-start gap-4 md:grid-cols-[1fr_1.18fr]">
                <section aria-labelledby="plan-free" className="min-w-0 rounded-2xl border border-[var(--service-line)] bg-[var(--service-panel)] p-4 sm:p-6">
                    <h3 id="plan-free" className="text-2xl font-semibold tracking-tight">{t("free")}</h3>
                    <p className="mt-1 text-[var(--service-muted)]">{t("freeDesc")}</p>
                    <p className="mt-5 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">{passCheckout ? "₩0" : "$0"}</p>
                    <p className="mt-1 text-sm font-semibold">{t("freeForAll")}</p>
                    <a href={freeHref} className="service-button mt-5 flex min-h-11 items-center justify-center px-4 font-semibold">
                        {mailing ? t("startFreeMail") : t("startFree")}
                    </a>
                    <div className="mt-6 border-t border-[var(--service-line)] pt-4 text-sm">
                        <p className="font-semibold">{t("letter")}</p>
                        <p className="mt-1 text-[var(--service-muted)]">{t("letterDesc")}</p>
                    </div>
                </section>
                <section aria-labelledby="plan-research" className="min-w-0 rounded-2xl border border-[var(--service-line)] bg-[var(--service-panel)] p-4 sm:p-6">
                    <h3 id="plan-research" className="text-2xl font-semibold tracking-tight">{research}</h3>
                    <p className="mt-1 text-[var(--service-muted)]">{t("researchDesc")}</p>
                    {EARLY_ACCESS ? (
                        <div className="mt-5">
                            <span className="inline-flex rounded-full border border-[var(--service-accent-ink)] bg-[var(--service-accent)] px-2.5 py-0.5 text-xs font-semibold text-[var(--service-accent-ink)]">{t("earlyAccess")}</span>
                            <p className="mt-3 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">₩0</p>
                            <p className="mt-1 text-sm text-[var(--service-muted)]">{t("launchPrice", { price: `₩${passPlans["1m"].amount.toLocaleString("ko-KR")}` })}</p>
                        </div>
                    ) : passCheckout ? (
                        <div className="mt-5 space-y-4">
                            <PassPlanPicker plan={plan} onChange={setPlan} />
                            <PassPlanPrice plan={plan} />
                        </div>
                    ) : liveCheckout ? (
                        <div className="mt-5 space-y-4">
                            <PaddleCyclePicker cycle={cycle} offers={livePaddleOffers} onChange={setCycle} />
                            <PaddlePlanPrice cycle={cycle} offers={livePaddleOffers} />
                        </div>
                    ) : <p className="mt-5 text-sm font-semibold">{t("monthlySub")}</p>}
                    <a href={paidHref}
                        className="service-button mt-5 flex min-h-11 items-center justify-center bg-brand px-4 font-semibold text-brand-on hover:bg-brand-hover">
                        {EARLY_ACCESS ? t("ctaEarly") : passCheckout ? t("ctaPass", { months: passPlans[plan].months }) : liveCheckout ? cycle === "annual" ? t("ctaAnnual") : t("ctaMonthly") : t("ctaInfo")}
                    </a>
                    <div className="mt-6 border-t border-[var(--service-line)] pt-4 text-sm">
                        <p className="font-semibold">{t("plusFree")}</p>
                        <p className="mt-1 text-[var(--service-muted)]">{t("plusTools")}</p>
                    </div>
                </section>
            </div>
            <p className="mt-5 text-sm leading-relaxed text-[var(--service-muted)]">
                {EARLY_ACCESS ? t("noteEarly") : passCheckout ? t("notePass") : t("noteSub")}
            </p>
            <h3 className="mb-2 mt-7 text-xl font-semibold">{t("compare")}</h3>
            <table className="w-full border-collapse text-[0.9375rem]">
                <thead>
                    <tr className="text-left text-neutral-600 dark:text-neutral-300">
                        <th scope="col" className="py-2.5 font-medium">{t("feature")}</th>
                        <th scope="col" className="w-[28%] font-medium">{t("free")}</th>
                        <th scope="col" className="w-[28%] font-medium">{research}</th>
                    </tr>
                </thead>
                <tbody>
                    {comparison.map(([feature, free, paid]) => (
                        <tr key={feature} className="border-t border-neutral-300 dark:border-border-subtle-dark">
                            <th scope="row" className="py-3 text-left font-normal">{feature}</th>
                            <td>{free}</td>
                            <td>{paid}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </dialog>
    );
}
