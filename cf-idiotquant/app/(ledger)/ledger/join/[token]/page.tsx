"use client";

import { useClientQuery } from "@/lib/utils/clientQuery";
import { useCallback, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Users, Check } from "lucide-react";

import { useAppDispatch } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/pageHeader";
import { setActiveOwner } from "@/lib/features/ledger/ledgerSlice";
import {
    getLedgerInvite, acceptLedgerInvite,
} from "@/lib/features/ledger/ledgerAPI";

// 토큰이 주소에 들어가는 유일한 동적 라우트다 — 정적으로 구울 수 없고,
// Cloudflare Pages 빌드는 그런 경로에 edge 런타임을 요구한다.
export const runtime = "edge";

const CARD_CLS =
    "bg-surface-card dark:bg-surface-dark-card border border-neutral-200 dark:border-border-subtle-dark rounded-2xl";

/**
 * 초대 수락 화면.
 *
 * 이 경로는 middleware 의 public 목록에 없다 — 로그인하지 않았으면 자동으로
 * /login?callbackUrl=/ledger/join/<token> 으로 보내지고, 카카오 가입까지 마치면
 * 다시 여기로 돌아온다. 그래서 "회원이 아니면 가입" 흐름에 따로 만들 것이 없다.
 */
export default function LedgerJoinPage() {
    const t = useTranslations("ledger.join");
    const { token } = useParams<{ token: string }>();
    const { status } = useSession();
    const router = useRouter();
    const dispatch = useAppDispatch();

    const loadPreview = useCallback(() => getLedgerInvite(token), [token]);
    const { result } = useClientQuery(status === "authenticated" && token ? loadPreview : null);
    const preview = result?.data?.data ?? null;
    const loading = !result;
    const [joining, setJoining] = useState(false);
    const [acceptError, setError] = useState<string | null>(null);
    const error = acceptError ?? (result?.data?.success === false
        ? result.data.error ?? t("checkFailed")
        : result?.error ? t("checkFailed") : null);

    async function handleAccept() {
        setJoining(true);
        setError(null);

        const result = await acceptLedgerInvite(token);
        if (result?.success === false) {
            setError(result?.error ?? t("acceptFailed"));
            setJoining(false);
            return;
        }

        // 수락하자마자 그 가계부를 펼쳐준다 — 수락하고 다시 찾아 들어가게 두지 않는다.
        dispatch(setActiveOwner(String(result?.data?.owner_user_id)));
        router.replace("/ledger");
    }

    const header = (
        <PageHeader
            share={{ path: "/ledger" }}
            title={t("title")}
            mobileTitleInNavigation
            containerClassName="max-w-lg mx-auto px-4 sm:px-6"
        />
    );

    const shell = (children: React.ReactNode) => (
        <div className="min-h-screen bg-surface-canvas dark:bg-surface-dark-canvas">
            {header}
            <div className="max-w-lg mx-auto px-4 sm:px-6 py-6">
                <div className={cn(CARD_CLS, "py-10 px-5 text-center")}>{children}</div>
            </div>
        </div>
    );

    // middleware 가 막아주지만, 세션이 정리되는 찰나에 여기로 떨어질 수 있다.
    if (status === "loading" || (status === "authenticated" && loading)) {
        return shell(<div className="h-6 w-40 mx-auto bg-neutral-200 dark:bg-surface-dark-elevated rounded animate-pulse" />);
    }

    if (status === "unauthenticated") {
        return shell(
            <>
                <p className="text-[13px] font-bold text-neutral-700 dark:text-neutral-300">
                    {t("signInToCheck")}
                </p>
                <Link
                    href={`/login?callbackUrl=/ledger/join/${token}`}
                    className="inline-block service-button mt-4 px-5 py-2.5 bg-brand hover:bg-brand-hover text-brand-on text-xs font-black"
                >
                    {t("signInContinue")}
                </Link>
            </>
        );
    }

    if (error || !preview) {
        return shell(
            <>
                <p className="text-[13px] font-bold text-neutral-700 dark:text-neutral-300">
                    {error ?? t("notFound")}
                </p>
                <Link href="/ledger" className="service-button inline-block mt-4 px-5 py-2.5 border border-neutral-200 dark:border-surface-dark-border text-xs font-black text-neutral-600 dark:text-neutral-400">
                    {t("toMyLedger")}
                </Link>
            </>
        );
    }

    const owner = preview.owner_name ?? t("partner");

    if (preview.already_member || preview.is_mine) {
        return shell(
            <>
                <Check size={28} className="mx-auto mb-3 text-brand-ink" strokeWidth={2.4} />
                <p className="text-[13px] font-bold text-neutral-700 dark:text-neutral-300">
                    {preview.is_mine ? t("mine") : t("alreadyIn", { owner })}
                </p>
                <Link href="/ledger" className="inline-block service-button mt-4 px-5 py-2.5 bg-brand hover:bg-brand-hover text-brand-on text-xs font-black">
                    {t("open")}
                </Link>
            </>
        );
    }

    if (preview.expired || preview.used) {
        return shell(
            <>
                <p className="text-[13px] font-bold text-neutral-700 dark:text-neutral-300">
                    {preview.used ? t("used") : t("expired")}
                </p>
                <p className="mt-1.5 text-xs text-neutral-400 dark:text-neutral-500">
                    {t("askNew", { owner })}
                </p>
            </>
        );
    }

    return shell(
        <>
            <Users size={28} className="mx-auto mb-3 text-brand-ink" strokeWidth={2.2} />
            <p className="text-[15px] font-black text-neutral-900 dark:text-white">
                {t("invited", { owner })}
            </p>
            {/* 수락하면 무엇을 보게 되는지 먼저 알린다 — 눌러본 뒤에 알면 늦다. */}
            <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                {t.rich("explain", {
                    owner,
                    b: (chunks) => <b className="text-neutral-700 dark:text-neutral-300">{chunks}</b>,
                    br: () => <br />,
                })}
            </p>

            <button
                type="button"
                onClick={handleAccept}
                disabled={joining}
                className="w-full min-h-[50px] service-button mt-5 bg-brand hover:bg-brand-hover text-brand-on text-sm font-black disabled:opacity-50"
            >
                {joining ? t("joining") : t("accept")}
            </button>
            <Link href="/ledger" className="block mt-2 text-xs font-bold text-neutral-400 dark:text-neutral-500">
                {t("later")}
            </Link>
        </>
    );
}
