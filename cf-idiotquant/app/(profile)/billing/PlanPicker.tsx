"use client";

import { Check, ChartNoAxesCombined, Mail, X } from "lucide-react";
import { useCallback, useRef, useSyncExternalStore, type ReactNode } from "react";

// 로그인 전에는 서버가 가격을 내려주지 않아 Paddle 월 구독 가격을 여기 적는다. Paddle 가격을 바꾸면 함께 고친다.
const MONTHLY_PRICE = "$5";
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

const plans: { id: string; icon: ReactNode; name: string; tagline: string; price: string; priceNote: string; callbackUrl: string; heading?: string; feature: [string, string] }[] = [
    {
        id: "free", icon: <Mail aria-hidden size={40} strokeWidth={1.4} />, name: "무료", tagline: "아침마다 메일로 받는 종목",
        price: "$0", priceNote: "모두에게 무료", callbackUrl: "/mailing",
        feature: ["퀀트 레터", "매일 오전 9시에 시장별 최대 5종목의 3년 주가와 전략별 적정가"],
    },
    {
        id: "monthly", icon: <ChartNoAxesCombined aria-hidden size={40} strokeWidth={1.4} />, name: "월 구독", tagline: "궁금한 종목을 바로 열어 보고 싶을 때",
        price: MONTHLY_PRICE, priceNote: "월", callbackUrl: "/billing", heading: "무료의 모든 혜택, 추가로:",
        feature: ["종목 분석", "국내외 종목을 이름이나 티커로 찾아 적정가치·위험 신호·재무 흐름 확인"],
    },
];

const comparison = [
    ["퀀트 레터, 매일 오전 9시", "예", "예"],
    ["종목 분석, 국내외 전 종목", "아니요", "예"],
    ["결제 주기", "해당 없음", "월간"],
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
    const attach = useCallback((element: HTMLDialogElement | null) => {
        if (!element) dialog.current?.close();
        dialog.current = element;
        if (element && !element.open) element.showModal();
    }, []);

    return (
        <dialog ref={attach} aria-labelledby="plan-picker-title"
            onCancel={event => { event.preventDefault(); onClose(); }}
            onClick={event => { if (event.target === dialog.current) onClose(); }}
            className="mx-auto mb-0 mt-auto max-h-[94dvh] w-full max-w-3xl break-keep rounded-t-2xl border border-neutral-300 bg-surface-canvas px-4 pb-7 pt-6 text-neutral-900 backdrop:bg-black/55 dark:border-border-subtle-dark dark:bg-surface-dark-canvas dark:text-neutral-100 sm:my-auto sm:rounded-2xl sm:px-10 sm:pb-10 sm:pt-8">
            <button type="button" aria-label="닫기" onClick={onClose}
                className="service-button-quiet absolute right-2 top-2 inline-flex size-11 items-center justify-center rounded-full">
                <X aria-hidden size={22} />
            </button>
            <h2 id="plan-picker-title" className="mb-7 mt-3 text-center text-4xl font-semibold tracking-tight sm:text-5xl">요금제</h2>
            <div className="grid gap-4 sm:grid-cols-2">
                {plans.map(plan => (
                    <section key={plan.id} aria-labelledby={`plan-${plan.id}`}
                        className="rounded-2xl border border-neutral-300 bg-surface-card px-7 pb-8 pt-7 dark:border-border-subtle-dark dark:bg-surface-dark-card">
                        {plan.icon}
                        <h3 id={`plan-${plan.id}`} className="mt-4 text-3xl font-semibold tracking-tight">{plan.name}</h3>
                        <p className="mt-0.5 text-neutral-600 dark:text-neutral-300">{plan.tagline}</p>
                        <p className="mt-7 text-2xl font-semibold tabular-nums">{plan.price}</p>
                        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">{plan.priceNote}</p>
                        <a href={loginUrl(plan.callbackUrl)}
                            className={`service-button mt-6 flex min-h-11 items-center justify-center px-4 font-semibold ${plan.heading ? "bg-brand text-brand-on hover:bg-brand-hover" : ""}`}>
                            idiotquant 사용해 보기
                        </a>
                        <hr className="my-7 border-neutral-300 dark:border-border-subtle-dark" />
                        {plan.heading && <p className="mb-3.5 text-[0.9375rem] font-bold">{plan.heading}</p>}
                        <p className="grid grid-cols-[16px_1fr] gap-3 text-[0.9375rem] leading-normal">
                            <Check aria-hidden size={16} strokeWidth={2.2} className="mt-1" />
                            <span><b>{plan.feature[0]}</b>, {plan.feature[1]}</span>
                        </p>
                    </section>
                ))}
            </div>
            <p className="mt-5 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                월 구독은 매월 자동 갱신됩니다. 언제든 해지할 수 있고, 해지해도 이미 결제한 기간이 끝날 때까지 종목 분석을 쓸 수 있습니다.
            </p>
            <h3 className="mb-3 mt-10 text-xl font-semibold">플랜별 기능 비교</h3>
            <table className="w-full border-collapse text-[0.9375rem]">
                <thead>
                    <tr className="text-left text-neutral-600 dark:text-neutral-300">
                        <th scope="col" className="py-2.5 font-medium">기능</th>
                        <th scope="col" className="w-[28%] font-medium">무료</th>
                        <th scope="col" className="w-[28%] font-medium">월 구독</th>
                    </tr>
                </thead>
                <tbody>
                    {comparison.map(([feature, free, monthly]) => (
                        <tr key={feature} className="border-t border-neutral-300 dark:border-border-subtle-dark">
                            <th scope="row" className="py-3 text-left font-normal">{feature}</th>
                            <td>{free}</td>
                            <td>{monthly}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </dialog>
    );
}
