"use client";

import { X } from "lucide-react";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";

import { EARLY_ACCESS } from "@/lib/researchAccess";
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

const comparison = [
    ["퀀트 레터", "제공", "제공"],
    ["국내외 종목 분석", "—", "제공"],
    EARLY_ACCESS ? ["결제 방식", "—", "얼리액세스 무료"] : passCheckout ? ["결제 방식", "—", "1·3·12개월 이용권"] : ["결제 주기", "—", liveCheckout ? "월간 또는 연간" : "월간"],
];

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

export default function PlanPicker({ onClose }: { onClose: () => void }) {
    const dialog = useRef<HTMLDialogElement | null>(null);
    const [cycle, setCycle] = useState<PaddleCycle>("monthly");
    const [plan, setPlan] = useState<PassPlan>("3m");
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
            <button type="button" aria-label="닫기" onClick={onClose}
                className="service-button-quiet absolute right-2 top-2 inline-flex size-11 items-center justify-center rounded-full">
                <X aria-hidden size={22} />
            </button>
            <h2 id="plan-picker-title" className="mb-6 pr-10 text-3xl font-semibold tracking-tight sm:text-5xl">{passCheckout ? "요금제" : "구독 요금제"}</h2>
            <div className="grid items-start gap-4 md:grid-cols-[1fr_1.18fr]">
                <section aria-labelledby="plan-free" className="min-w-0 rounded-2xl border border-[var(--service-line)] bg-[var(--service-panel)] p-4 sm:p-6">
                    <h3 id="plan-free" className="text-2xl font-semibold tracking-tight">무료</h3>
                    <p className="mt-1 text-[var(--service-muted)]">아침마다 메일로 받는 종목</p>
                    <p className="mt-5 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">{passCheckout ? "₩0" : "$0"}</p>
                    <p className="mt-1 text-sm font-semibold">모두에게 무료</p>
                    <a href={loginUrl("/mailing")} className="service-button mt-5 flex min-h-11 items-center justify-center px-4 font-semibold">
                        무료 퀀트 레터 시작
                    </a>
                    <div className="mt-6 border-t border-[var(--service-line)] pt-4 text-sm">
                        <p className="font-semibold">퀀트 레터</p>
                        <p className="mt-1 text-[var(--service-muted)]">매일 오전 9시에 시장별 최대 5종목의 3년 주가와 전략별 적정가를 받아보세요.</p>
                    </div>
                </section>
                <section aria-labelledby="plan-research" className="min-w-0 rounded-2xl border border-[var(--service-line)] bg-[var(--service-panel)] p-4 sm:p-6">
                    <h3 id="plan-research" className="text-2xl font-semibold tracking-tight">{EARLY_ACCESS ? "종목 분석" : passCheckout ? "종목 분석 이용권" : "종목 분석 구독"}</h3>
                    <p className="mt-1 text-[var(--service-muted)]">국내외 종목의 적정가치, 재무 흐름, 위험 신호를 확인하세요.</p>
                    {EARLY_ACCESS ? (
                        <div className="mt-5">
                            <span className="inline-flex rounded-full border border-[var(--service-accent-ink)] bg-[var(--service-accent)] px-2.5 py-0.5 text-xs font-semibold text-[var(--service-accent-ink)]">얼리액세스</span>
                            <p className="mt-3 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">₩0</p>
                            <p className="mt-1 text-sm text-[var(--service-muted)]">정식 판매 시 1개월 {`₩${passPlans["1m"].amount.toLocaleString("ko-KR")}`}</p>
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
                    ) : <p className="mt-5 text-sm font-semibold">월간 구독</p>}
                    <a href={loginUrl(EARLY_ACCESS ? "/analyze" : passCheckout ? `/billing?plan=${plan}` : liveCheckout ? `/billing?cycle=${cycle}` : "/billing")}
                        className="service-button mt-5 flex min-h-11 items-center justify-center bg-brand px-4 font-semibold text-brand-on hover:bg-brand-hover">
                        {EARLY_ACCESS ? "로그인하고 무료로 이용하기" : passCheckout ? `${passPlans[plan].months}개월 이용권 구매` : liveCheckout ? cycle === "annual" ? "연간 구독 선택" : "월간 구독 선택" : "구독 안내 보기"}
                    </a>
                    <div className="mt-6 border-t border-[var(--service-line)] pt-4 text-sm">
                        <p className="font-semibold">무료 혜택에 더해</p>
                        <p className="mt-1 text-[var(--service-muted)]">종목 검색·발굴·분석·비교</p>
                    </div>
                </section>
            </div>
            <p className="mt-5 text-sm leading-relaxed text-[var(--service-muted)]">
                {EARLY_ACCESS
                    ? "얼리액세스 기간에는 로그인만 하면 종목 분석을 무료로 이용합니다. 유료 이용권 판매를 시작하면 미리 알려 드립니다."
                    : passCheckout
                    ? "이용권은 자동 갱신 없이 한 번 결제합니다. 이용 중에 다시 구매하면 남은 기간 뒤에 이어 붙습니다. 결제일 다음 날부터 7일 이내에는 전액, 이후에는 남은 기간 금액에서 10%를 뺀 금액을 환불합니다."
                    : "구독은 선택한 결제 주기마다 자동 갱신됩니다. 해지 후에도 이미 결제한 기간 동안 이용할 수 있습니다."}
            </p>
            <h3 className="mb-2 mt-7 text-xl font-semibold">요금제 비교</h3>
            <table className="w-full border-collapse text-[0.9375rem]">
                <thead>
                    <tr className="text-left text-neutral-600 dark:text-neutral-300">
                        <th scope="col" className="py-2.5 font-medium">기능</th>
                        <th scope="col" className="w-[28%] font-medium">무료</th>
                        <th scope="col" className="w-[28%] font-medium">{EARLY_ACCESS ? "종목 분석" : passCheckout ? "종목 분석 이용권" : "종목 분석 구독"}</th>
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
