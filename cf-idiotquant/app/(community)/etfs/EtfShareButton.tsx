"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { PAGE_ACTION_CLS } from "@/components/pageHeader";
import { CONTROL_ICON_BUTTON_CLS } from "@/lib/ui-controls";
import { useToast, ToastContainer } from "@/components/ui/toast";
import type { CommunityEtf } from "@/lib/features/communityEtfs/api";
import { etfHoldingsText } from "@/lib/features/communityEtfs/marketData";

export function EtfShareButton({ item, iconOnly = false }: { item: CommunityEtf; iconOnly?: boolean }) {
    const t = useTranslations("community");
    const [feedback, setFeedback] = useState<{ error: boolean; text: string }>();
    const { toasts, addToast, removeToast } = useToast();
    const [sharing, setSharing] = useState(false);

    async function share() {
        setSharing(true);
        setFeedback(undefined);
        const text = [
            t("shareTitle", { name: item.name }),
            item.idea,
            t("shareScope", { market: t(`market.${item.market}`), stocks: t("stockCount", { count: item.holdings.length }) }),
            etfHoldingsText(item.holdings),
            t("shareFeed", { url: new URL("/etfs", window.location.origin).href }),
        ].join("\n\n");

        try {
            if (navigator.share) {
                try {
                    await navigator.share({ title: item.name, text });
                    return;
                } catch (error) {
                    if (error instanceof DOMException && error.name === "AbortError") return;
                }
            }
            await navigator.clipboard.writeText(text);
            if (iconOnly) addToast("success", t("shareCopied"));
            else setFeedback({ error: false, text: t("shareCopied") });
        } catch {
            const message = t("shareFailed");
            if (iconOnly) addToast("error", message);
            else setFeedback({ error: true, text: message });
        } finally {
            setSharing(false);
        }
    }

    return <div className="min-w-0">
        <button type="button" onClick={() => void share()} disabled={sharing} aria-label={t("shareAria", { name: item.name })} title={iconOnly ? t("shareLabel") : undefined} className={iconOnly ? CONTROL_ICON_BUTTON_CLS : PAGE_ACTION_CLS}>
            <Share2 size={18} aria-hidden="true" />{!iconOnly && t("shareLabel")}
        </button>
        {iconOnly && toasts.length > 0 && <ToastContainer toasts={toasts} onRemove={removeToast} />}
        {feedback && <p role={feedback.error ? "alert" : "status"} className={`mt-1 text-sm ${feedback.error ? "text-rose-700 dark:text-rose-300" : "text-brand-ink"}`}>{feedback.text}</p>}
    </div>;
}
