"use client";

import { useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/locales";
import { wonIn } from "./format";
import AssetGoal from "@/components/AssetGoal";

const subscribe = () => () => {};
const UNAVAILABLE = "unavailable";

export default function AssetGoalPanel({ storageKey, current, month }: {
    storageKey: string;
    current: number | null;
    month: string;
}) {
    const t = useTranslations("ledger.goal");
    const locale = useLocale() as Locale;
    const [edited, setTarget] = useState<number>();
    const [storageFailed, setStorageFailed] = useState(false);
    const saved = useSyncExternalStore(subscribe, () => {
        try {
            const value = Number(localStorage.getItem(storageKey));
            return Number.isFinite(value) && value >= 0 && value <= 1e15 ? value : 0;
        } catch { return UNAVAILABLE; }
    }, () => null);

    if (saved === null) return null;
    const target = edited ?? (saved === UNAVAILABLE ? 0 : saved);
    return <AssetGoal target={target} current={current} unit={t("unit")} max={1e15}
        format={value => wonIn(Math.round(value), locale)}
        note={t("note", { month, storage: storageFailed || saved === UNAVAILABLE ? t("storageFailed") : t("storageLocal") })}
        onChange={value => {
            const next = Math.round(value);
            setTarget(next);
            try { localStorage.setItem(storageKey, String(next)); }
            catch { setStorageFailed(true); }
        }} />;
}
