"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { ArrowLeft, Check, ChevronDown, LoaderCircle } from "lucide-react";
import { PageHeader, PAGE_PRIMARY_ACTION_CLS, PAGE_WIDTH } from "@/components/pageHeader";
import { StockLogo } from "@/components/stockLogo";
import { createCommunityEtf, type CommunityEtf, type CommunityEtfDescription } from "@/lib/features/communityEtfs/api";
import { etfPickerHref, readEtfDraft, subscribeToEtfDraft, writeEtfDraft } from "@/lib/features/communityEtfs/draft";
import { CONTROL_FOCUS_CLS, CONTROL_INPUT_CLS } from "@/lib/ui-controls";
import { EtfShareButton } from "../EtfShareButton";

const fieldClass = `mt-2 w-full bg-surface-card px-3 py-2 text-base dark:bg-surface-dark-card ${CONTROL_INPUT_CLS}`;

export default function NewCommunityEtfPage() {
    const t = useTranslations("community");
    const tn = useTranslations("community.new");
    const { status } = useSession();
    const draft = useSyncExternalStore(subscribeToEtfDraft, readEtfDraft, () => undefined);
    const [editedDescription, setDescription] = useState<CommunityEtfDescription>();
    const description = editedDescription ?? draft?.description ?? { name: "", idea: "" };
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [published, setPublished] = useState<CommunityEtf>();

    function updateDescription(next: CommunityEtfDescription) {
        setDescription(next);
        if (draft) {
            try { writeEtfDraft({ ...draft, description: next }); }
            catch { /* 입력은 현재 화면에 유지하고 로그인 전 저장을 다시 시도한다. */ }
        }
    }

    async function publish(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!draft || draft.holdings.length < 2 || saving || status === "loading") return;
        const name = description.name.trim();
        const idea = description.idea.trim();
        if (!name || !idea) {
            setError(tn("needFields"));
            return;
        }
        setError("");
        if (status !== "authenticated") {
            try { writeEtfDraft({ ...draft, description }); }
            catch {
                setError(tn("saveInputFailed"));
                return;
            }
            window.location.assign("/login?callbackUrl=%2Fetfs%2Fnew");
            return;
        }
        setSaving(true);
        const result = await createCommunityEtf({ market: draft.market, holdings: draft.holdings, name, idea });
        if (!result.success || !result.data) {
            setSaving(false);
            setError(result.error || tn("publishFailed"));
            return;
        }
        try { writeEtfDraft(null); } catch { /* 공개된 결과는 계속 보여준다. */ }
        setPublished(result.data);
        setSaving(false);
    }

    return <>
        <PageHeader title={published ? tn("publishedTitle") : tn("title")} width="content" />
        <main className={`${PAGE_WIDTH.content} pb-[calc(var(--mobile-bottom-inset)+2rem)] pt-4 md:pt-6`}>
            <div className="mx-auto max-w-3xl">
                <Link href="/etfs/draft" className={`mb-3 inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-brand-ink ${CONTROL_FOCUS_CLS}`}>
                    <ArrowLeft size={16} aria-hidden="true" />{published ? t("nav.mine") : tn("backToDraft")}
                </Link>
                {published ? <section aria-labelledby="published-title" className="border-t border-neutral-200 py-4 dark:border-surface-dark-border">
                    <h2 id="published-title" className="flex items-start gap-2 text-lg font-semibold">
                        <Check size={20} className="mt-1 shrink-0 text-brand-ink" aria-hidden="true" />
                        <span className="min-w-0 break-words">{published.name}</span>
                    </h2>
                    <p role="status" className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">{tn("publishedNote")}</p>
                    <div className="mt-4 flex flex-wrap items-start gap-2">
                        <EtfShareButton item={published} />
                        <Link href="/etfs" className={`${PAGE_PRIMARY_ACTION_CLS} dark:text-neutral-950`}>{tn("viewFeed")}</Link>
                    </div>
                </section> : draft === undefined ? <p role="status" className="text-sm">{t("draft.loading")}</p>
                    : !draft || draft.holdings.length < 2 ? <section className="border-t border-neutral-200 py-4 dark:border-surface-dark-border">
                        <h2 className="text-lg font-semibold">{draft ? tn("pickOneMore") : tn("noHoldings")}</h2>
                        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">{tn("needTwo")}</p>
                        <Link href={etfPickerHref(draft?.market)} className={`${PAGE_PRIMARY_ACTION_CLS} dark:text-neutral-950 mt-4`}>{t("draft.pickStocks")}</Link>
                    </section> : <form onSubmit={event => void publish(event)} className="space-y-4">
                        <details className="group border-y border-neutral-200 dark:border-surface-dark-border">
                            <summary className={`flex min-h-11 cursor-pointer list-none flex-wrap items-center justify-between gap-x-3 rounded py-2 [&::-webkit-details-marker]:hidden ${CONTROL_FOCUS_CLS}`}>
                                <span className="inline-flex items-center gap-1 font-semibold">{tn("holdings")} <ChevronDown size={16} aria-hidden="true" className="text-brand-ink group-open:rotate-180" /></span>
                                <span className="text-sm tabular-nums text-neutral-600 dark:text-neutral-300">{t("draft.summary", { market: t(`market.${draft.market}`), stocks: t("stockCount", { count: draft.holdings.length }), weight: (100 / draft.holdings.length).toFixed(1) })}</span>
                            </summary>
                            <ul className="divide-y divide-neutral-200 border-t border-neutral-200 dark:divide-surface-dark-border dark:border-surface-dark-border">
                                {draft.holdings.map(stock => <li key={stock.ticker} className="flex min-h-12 items-center gap-2 py-1">
                                    <StockLogo ticker={stock.ticker} name={stock.name} isUs={draft.market === "US"} />
                                    <span className="min-w-0 break-words font-medium">{stock.name} <span className="text-xs text-neutral-600 dark:text-neutral-400">{stock.ticker}</span></span>
                                </li>)}
                            </ul>
                        </details>
                        <label className="block text-sm font-semibold">{t("etfName")}
                            <input required maxLength={40} disabled={saving} value={description.name} onChange={event => updateDescription({ ...description, name: event.target.value })} className={`min-h-11 ${fieldClass}`} placeholder={tn("namePlaceholder")} />
                        </label>
                        <label className="block text-sm font-semibold">{t("reason")}
                            <textarea required maxLength={140} rows={3} disabled={saving} value={description.idea} onChange={event => updateDescription({ ...description, idea: event.target.value })} className={`leading-relaxed ${fieldClass}`} />
                            <span className="mt-1 block text-right text-xs font-normal tabular-nums text-neutral-600 dark:text-neutral-400">{description.idea.length}/140</span>
                        </label>
                        <div className="border-t border-neutral-200 pt-3 dark:border-surface-dark-border">
                            <p id="etf-publish-scope" className="text-sm leading-6 text-neutral-600 dark:text-neutral-300">{tn("scope")}</p>
                            {status === "unauthenticated" && <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">{tn("signInNote")}</p>}
                            {error && <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
                            <button type="submit" aria-describedby="etf-publish-scope" disabled={saving || status === "loading"} className={`${PAGE_PRIMARY_ACTION_CLS} dark:text-neutral-950 mt-3`}>
                                {saving && <LoaderCircle size={17} aria-hidden="true" className="motion-safe:animate-spin" />}
                                {saving ? tn("publishing") : status === "unauthenticated" ? tn("signInContinue") : tn("publish")}
                            </button>
                        </div>
                    </form>}
            </div>
        </main>
    </>;
}
