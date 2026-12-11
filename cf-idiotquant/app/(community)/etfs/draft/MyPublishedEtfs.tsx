"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { PAGE_PRIMARY_ACTION_CLS } from "@/components/pageHeader";
import { CONTROL_FOCUS_CLS, CONTROL_INPUT_CLS } from "@/lib/ui-controls";
import {
    deleteCommunityEtf, getCommunityEtfs, updateCommunityEtf,
    type CommunityEtf, type CommunityEtfDescription,
} from "@/lib/features/communityEtfs/api";

import { EtfShareButton } from "../EtfShareButton";

const PAGE_SIZE = 20;
const EMPTY_ETFS: CommunityEtf[] = [];
const loadPublishedEtfs = () => getCommunityEtfs(PAGE_SIZE, 0, true);
const actionClass = `min-h-11 rounded px-2 text-sm font-semibold text-brand-ink hover:underline disabled:opacity-50 ${CONTROL_FOCUS_CLS}`;
const fieldClass = `mt-1 w-full bg-surface-card px-3 py-2 text-base dark:bg-surface-dark-card ${CONTROL_INPUT_CLS}`;

type Action = { id: string; kind: "edit"; description: CommunityEtfDescription } | { id: string; kind: "delete" };

export function MyPublishedEtfs() {
    const t = useTranslations("community");
    const LOAD_ERROR = t("loadPublishedFailed");
    const { result: initial, retry } = useClientQuery(loadPublishedEtfs);
    const [editedItems, setItems] = useState<CommunityEtf[]>();
    const [loadingMore, setLoading] = useState(false);
    const [hasNextPage, setHasMore] = useState<boolean>();
    const [pageError, setLoadError] = useState("");
    const firstPage = initial?.data?.success && Array.isArray(initial.data.data) ? initial.data.data : EMPTY_ETFS;
    const items = editedItems ?? firstPage;
    const loading = !initial || loadingMore;
    const hasMore = hasNextPage ?? firstPage.length === PAGE_SIZE;
    const initialError = initial && (!initial.data?.success || !Array.isArray(initial.data.data)) ? initial.data?.error || LOAD_ERROR : "";
    const loadError = pageError || initialError;
    const [action, setAction] = useState<Action | null>(null);
    const [saving, setSaving] = useState(false);
    const [feedback, setFeedback] = useState<{ error: boolean; text: string }>();

    async function loadMore() {
        if (initialError) {
            retry();
            return;
        }
        setLoading(true);
        setLoadError("");
        try {
            const result = await getCommunityEtfs(PAGE_SIZE, items.length, true);
            if (!result.success || !Array.isArray(result.data)) {
                setLoadError(result.error || LOAD_ERROR);
                return;
            }
            const page = result.data;
            setItems(current => [...(current ?? firstPage), ...page]);
            setHasMore(page.length === PAGE_SIZE);
        } catch {
            setLoadError(LOAD_ERROR);
        } finally {
            setLoading(false);
        }
    }

    async function manage() {
        if (!action || saving) return;
        setFeedback(undefined);
        setSaving(true);
        const { id, kind } = action;
        if (kind === "edit") {
            const result = await updateCommunityEtf(id, action.description);
            if (result.success && result.data) {
                const description = result.data;
                setItems(current => (current ?? firstPage).map(item => item.id === id ? { ...item, ...description } : item));
                setAction(null);
                setFeedback({ error: false, text: t("updated") });
            } else setFeedback({ error: true, text: result.error || t("updateFailed") });
        } else {
            const result = await deleteCommunityEtf(id);
            if (result.success) {
                setItems(current => (current ?? firstPage).filter(item => item.id !== id));
                setAction(null);
                setFeedback({ error: false, text: t("deleted") });
            } else setFeedback({ error: true, text: result.error || t("deleteFailed") });
        }
        setSaving(false);
    }

    return <>
        {!loading && !loadError && items.length === 0 && <p className="py-3 text-sm text-neutral-600 dark:text-neutral-300">{t("nonePublished")}</p>}
        {items.length > 0 && <ul className="divide-y divide-neutral-200 dark:divide-surface-dark-border">
            {items.map(item => <li key={item.id} className="py-2">
                <div className="flex flex-wrap items-center justify-between gap-x-3">
                    <div className="min-w-0">
                        <h3 className="break-words font-semibold">{item.name}</h3>
                        <p className="text-xs tabular-nums text-neutral-600 dark:text-neutral-300">{t("marketStocks", { market: t(`market.${item.market}`), stocks: t("stockCount", { count: item.holdings.length }) })}</p>
                    </div>
                    <div className="flex gap-1">
                        <button type="button" className={actionClass} aria-label={t("editAria", { name: item.name })} disabled={saving || loading} onClick={() => { setFeedback(undefined); setAction({ id: item.id, kind: "edit", description: { name: item.name, idea: item.idea } }); }}>{t("edit")}</button>
                        <button type="button" className={actionClass} aria-label={t("deleteAria", { name: item.name })} disabled={saving || loading} onClick={() => { setFeedback(undefined); setAction({ id: item.id, kind: "delete" }); }}>{t("delete")}</button>
                    </div>
                </div>
                {action?.id === item.id && action.kind === "edit" ? <form className="space-y-2" onSubmit={event => { event.preventDefault(); void manage(); }}>
                    <label className="block text-sm">{t("etfName")}<input required maxLength={40} className={fieldClass} value={action.description.name} disabled={saving} onChange={event => setAction({ ...action, description: { ...action.description, name: event.target.value } })} /></label>
                    <label className="block text-sm">{t("reason")}<textarea required maxLength={140} rows={3} className={fieldClass} value={action.description.idea} disabled={saving} onChange={event => setAction({ ...action, description: { ...action.description, idea: event.target.value } })} /></label>
                    <div className="flex gap-2">
                        <button type="submit" className={`${PAGE_PRIMARY_ACTION_CLS} dark:text-neutral-950`} disabled={saving || !action.description.name.trim() || !action.description.idea.trim()}>{saving ? t("saving") : t("save")}</button>
                        <button type="button" className={actionClass} disabled={saving} onClick={() => { setFeedback(undefined); setAction(null); }}>{t("cancel")}</button>
                    </div>
                </form> : <p className="break-words text-sm text-neutral-700 dark:text-neutral-300">{item.idea}</p>}
                {action?.id !== item.id && <div className="mt-2"><EtfShareButton item={item} /></div>}
                {action?.id === item.id && action.kind === "delete" && <div className="mt-2">
                    <p className="text-sm">{t("deleteQuestion")}</p>
                    <div className="flex gap-2">
                        <button type="button" className={`min-h-11 rounded px-2 text-sm font-semibold text-rose-700 hover:underline disabled:opacity-50 dark:text-rose-300 ${CONTROL_FOCUS_CLS}`} disabled={saving} onClick={() => void manage()}>{saving ? t("deleting") : t("deleteConfirm")}</button>
                        <button type="button" className={actionClass} disabled={saving} onClick={() => { setFeedback(undefined); setAction(null); }}>{t("cancel")}</button>
                    </div>
                </div>}
                {action?.id === item.id && feedback?.error && <p role="alert" className="py-2 text-sm text-rose-700 dark:text-rose-300">{feedback.text}</p>}
            </li>)}
        </ul>}
        {feedback && !feedback.error && <p role="status" className="py-2 text-sm text-brand-ink">{feedback.text}</p>}
        {loadError && <p role="alert" className="py-2 text-sm text-rose-700 dark:text-rose-300">{loadError}</p>}
        {loading ? <p role="status" className="py-3 text-sm text-neutral-600 dark:text-neutral-300">{t("loadingPublished")}</p>
            : (hasMore || loadError) && <button type="button" className={actionClass} disabled={Boolean(action)} onClick={() => void loadMore()}>{loadError ? t("reload") : t("morePublished")}</button>}
    </>;
}
