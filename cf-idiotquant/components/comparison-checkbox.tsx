"use client";

import { useTranslations } from "next-intl";

export type ComparisonChoice = { selected: boolean; disabled: boolean; toggle: () => void; purpose?: "etf" };

export function ComparisonCheckbox({ choice, name }: { choice?: ComparisonChoice; name: string }) {
    const t = useTranslations("common.comparison");
    if (!choice) return null;
    return <input type="checkbox" aria-label={`${name} ${choice.purpose === "etf" ? t("selectForEtf") : t("select")}`} checked={choice.selected}
        disabled={choice.disabled} onChange={choice.toggle}
        onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}
        className="h-5 w-5 shrink-0 cursor-pointer accent-brand disabled:cursor-not-allowed" />;
}
