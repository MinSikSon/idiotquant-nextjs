"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { ArrowRight, Plus, X } from "lucide-react";
import { PageHeader, PAGE_PRIMARY_ACTION_CLS, PAGE_WIDTH } from "@/components/pageHeader";
import { StockLogo } from "@/components/stockLogo";
import { etfPickerHref, readEtfDraft, subscribeToEtfDraft, writeEtfDraft } from "@/lib/features/communityEtfs/draft";
import { CONTROL_FOCUS_CLS } from "@/lib/ui-controls";
import { EtfNavigation } from "../EtfNavigation";
import { MyPublishedEtfs } from "./MyPublishedEtfs";

export default function CommunityEtfDraftPage() {
    const t = useTranslations("community");
    const tt = useTranslations("community.draft");
    const { data: session, status } = useSession();
    const draft = useSyncExternalStore(subscribeToEtfDraft, readEtfDraft, () => undefined);
    const [error, setError] = useState("");
    const count = draft?.holdings.length ?? 0;

    function removeHolding(ticker: string) {
        if (!draft) return;
        const next = { ...draft, holdings: draft.holdings.filter(holding => holding.ticker !== ticker) };
        try {
            writeEtfDraft(next);
            setError("");
        } catch {
            setError(tt("removeFailed"));
        }
    }

    return <>
        <PageHeader title={tt("title")} width="content" tabs={<EtfNavigation active="mine" />}
            primaryAction={draft !== undefined && <Link href={etfPickerHref(draft?.market)} className={`${PAGE_PRIMARY_ACTION_CLS} dark:text-neutral-950 max-[479px]:px-0`}>
                <Plus size={16} aria-hidden="true" /><span className="max-[479px]:sr-only">{count ? tt("addStocks") : tt("pickStocks")}</span>
            </Link>} />
        <main className={`${PAGE_WIDTH.content} pt-5 pb-[calc(var(--mobile-bottom-inset)+2rem)] md:pt-8`}>
            <div className="mx-auto grid max-w-3xl gap-8 md:grid-cols-2 md:gap-10">
                <section aria-labelledby="draft-title">
                    <h2 id="draft-title" className="text-lg font-semibold">{tt("heading")}</h2>
                    {draft === undefined ? <p role="status" className="py-3 text-sm text-neutral-600 dark:text-neutral-300">{tt("loading")}</p>
                        : !draft ? <p className="mt-2 text-sm leading-6 text-neutral-600 dark:text-neutral-300">{tt("empty")}</p>
                        : <>
                            <p className="mt-2 text-sm tabular-nums text-neutral-600 dark:text-neutral-300">
                                {tt("summary", { market: t(`market.${draft.market}`), stocks: t("stockCount", { count }), weight: (100 / count).toFixed(1) })}
                            </p>
                            <ul className="mt-3 divide-y divide-neutral-200 border-y border-neutral-200 dark:divide-surface-dark-border dark:border-surface-dark-border">
                                {draft.holdings.map(holding => <li key={holding.ticker} className="flex min-h-14 items-center gap-3 py-1">
                                    <StockLogo ticker={holding.ticker} name={holding.name} isUs={draft.market === "US"} />
                                    <span className="min-w-0 flex-1 break-words font-medium">{holding.name} <span className="text-xs text-neutral-600 dark:text-neutral-400">{holding.ticker}</span></span>
                                    <button type="button" onClick={() => removeHolding(holding.ticker)} aria-label={tt("removeAria", { name: holding.name })} className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-surface-dark-hover ${CONTROL_FOCUS_CLS}`}><X size={18} aria-hidden="true" /></button>
                                </li>)}
                            </ul>
                            {error && <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
                            {count >= 2
                                ? <Link href="/etfs/new" className={`${PAGE_PRIMARY_ACTION_CLS} dark:text-neutral-950 mt-4`}>{tt("write")} <ArrowRight size={16} aria-hidden="true" /></Link>
                                : <p role="status" className="mt-3 text-sm font-medium text-brand-ink">{tt("addOne")}</p>}
                        </>}
                    {count > 0 && <p className="mt-3 text-xs leading-5 text-neutral-600 dark:text-neutral-400">{tt("note")}</p>}
                </section>
                <section aria-labelledby="published-etfs-title" className="border-t border-neutral-200 pt-4 dark:border-surface-dark-border md:border-l md:border-t-0 md:pl-8 md:pt-0">
                    <h2 id="published-etfs-title" className="text-lg font-semibold">{tt("mine")}</h2>
                    {status === "loading" ? <p role="status" className="py-3 text-sm text-neutral-600 dark:text-neutral-300">{tt("loadingMine")}</p>
                        : session?.user?.id ? <MyPublishedEtfs key={session.user.id} />
                        : <Link href="/login?callbackUrl=%2Fetfs%2Fdraft" className={`inline-flex min-h-11 items-center rounded text-sm font-semibold text-brand-ink underline-offset-4 hover:underline ${CONTROL_FOCUS_CLS}`}>{tt("signIn")}</Link>}
                </section>
            </div>
        </main>
    </>;
}
