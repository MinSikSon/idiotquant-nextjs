import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { EARLY_ACCESS, parseResearchDestination } from "@/lib/researchAccess";
import { isMemberSandboxCheckout } from "@/lib/server/billingAccess";
import { auth } from "@/auth";
import { getTranslations } from "next-intl/server";
import BillingCheckout from "./BillingCheckout";
import EarlyAccessNotice from "./EarlyAccessNotice";
import { isPassPlan } from "./PassPlanPricing";
import PayAppCheckout from "./PayAppCheckout";
import ViewAsUserSwitch from "./ViewAsUserSwitch";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("billing");
    return { title: t("title") };
}
export const runtime = "edge";

type BillingSearchParams = Promise<{ session_id?: string | string[]; canceled?: string | string[]; toss?: string | string[]; code?: string | string[]; research?: string | string[]; cycle?: string | string[]; plan?: string | string[] }>;

export default async function BillingPage({ searchParams }: { searchParams: BillingSearchParams }) {
    if (!EARLY_ACCESS) return <CheckoutPage searchParams={searchParams} />;
    const session = await auth();
    const researchDestination = parseResearchDestination((await searchParams).research);
    const historyEnabled = Boolean(session?.user?.id) && process.env.NEXT_PUBLIC_PAYAPP_CHECKOUT === "true";
    const notice = historyEnabled
        ? <PayAppCheckout earlyAccess returnedSessionId={null} researchDestination={researchDestination} initialPlan="3m" />
        : <EarlyAccessNotice researchDestination={researchDestination} />;
    // 얼리액세스 중에도 관리자는 실제 역할로 판단해 결제 흐름을 시험할 수 있다.
    if ((session?.user as { role?: string } | undefined)?.role !== "admin") return notice;
    return <ViewAsUserSwitch user={notice} admin={<CheckoutPage searchParams={searchParams} />} />;
}

async function CheckoutPage({ searchParams }: { searchParams: BillingSearchParams }) {
    const payappEnabled = process.env.NEXT_PUBLIC_PAYAPP_CHECKOUT === "true";
    const paddleEnabled = process.env.NEXT_PUBLIC_PADDLE_CHECKOUT === "true";
    const memberSandbox = isMemberSandboxCheckout();
    if (!payappEnabled && !paddleEnabled && !memberSandbox && process.env.NEXT_PUBLIC_TOSS_TEST_CHECKOUT !== "true") notFound();

    const { session_id: sessionId, canceled, toss, code, research, cycle, plan } = await searchParams;
    const researchDestination = parseResearchDestination(research);
    const returnedSessionId = typeof sessionId === "string" && /^(?:cs_test_[a-zA-Z0-9]{1,180}|toss_[a-f0-9]{48}|payapp_[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.test(sessionId) ? sessionId : null;
    if (memberSandbox && !(await auth())?.user?.id) {
        const query = new URLSearchParams();
        if (researchDestination) query.set("research", researchDestination.href);
        if (returnedSessionId) query.set("session_id", returnedSessionId);
        if (cycle === "monthly" || cycle === "annual") query.set("cycle", cycle);
        const callbackUrl = query.size ? `/billing?${query}` : "/billing";
        redirect(`/login?${new URLSearchParams({ callbackUrl })}`);
    }
    if (payappEnabled) {
        return <PayAppCheckout returnedSessionId={returnedSessionId} researchDestination={researchDestination}
            initialPlan={isPassPlan(plan) ? plan : "3m"} />;
    }
    return (
        <BillingCheckout
            memberSandbox={memberSandbox}
            paddleEnabled={paddleEnabled || memberSandbox}
            returnedSessionId={returnedSessionId}
            initialCycle={cycle === "annual" ? "annual" : "monthly"}
            researchDestination={researchDestination}
            canceled={canceled === "1" || (toss === "failed" && code === "PAY_PROCESS_CANCELED")}
            failed={toss === "failed" && code !== "PAY_PROCESS_CANCELED"}
        />
    );
}
