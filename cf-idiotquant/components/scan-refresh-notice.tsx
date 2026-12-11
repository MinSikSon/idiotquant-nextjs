import { useTranslations } from "next-intl";

export default function ScanRefreshNotice({ refreshing, error, onRetry }: {
    refreshing: boolean;
    error: string | null;
    onRetry: () => void;
}) {
    const t = useTranslations("common.scanRefresh");
    if (!refreshing && !error) return null;
    return (
        <p role="status" className="my-2 flex flex-wrap items-center gap-2 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
            {refreshing ? t("refreshing") : <>
                <span>{t("failed")}</span>
                <button type="button" onClick={onRetry} className="min-h-9 px-2 font-medium text-brand-ink hover:underline">{t("retry")}</button>
            </>}
        </p>
    );
}
