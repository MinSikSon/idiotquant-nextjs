"use client";


import { useTranslations } from "next-intl";
import {
    trAmtEok, isHalted, isManaged, isDelisting,
    isCautionAdvised, isOverheated, marketWarn, w52Position, LOW_TR_AMT_EOK,
} from "@/lib/utils/stockRisk";
import { screenerRisks } from "../risk";

export {
    trAmtEok, isHalted, isManaged, isDelisting,
    isCautionAdvised, isOverheated, marketWarn, w52Position, LOW_TR_AMT_EOK,
};

const ROSE = "px-1.5 py-0.5 rounded text-xs font-black bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-400 whitespace-nowrap";
const AMBER = "px-1.5 py-0.5 rounded text-xs font-black bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 whitespace-nowrap";

export function LiquidityBadge({ item }: { item: any }) {
  const t = useTranslations("liquidity");
    if (isDelisting(item)) return <span className={ROSE} title={t("delistingDescription")}>{t("delisting")}</span>;
    if (isHalted(item)) return <span className={ROSE}>{t("halted")}</span>;
    if (isManaged(item)) return <span className={ROSE}>{t("managed")}</span>;

    const warn = marketWarn(item);
    if (warn === "투자경고" || warn === "투자위험") {
        return <span className={ROSE}>{t(warn === "투자경고" ? "warning" : "danger")}</span>;
    }

    if (isCautionAdvised(item)) return <span className={AMBER}>{t("caution")}</span>;
    if (isOverheated(item)) return <span className={AMBER} title={t("overheatedDescription")}>{t("overheated")}</span>;

    const risk = screenerRisks(item);
    const labels = [
        risk.chinaSmall === true && t("chinaSmall"),
        risk.lowLiquidity === true && t("lowLiquidity"),
        risk.cashBurn === true && t("cashBurn"),
    ].filter(Boolean) as string[];
    const unknown = [
        risk.chinaSmall === null && t("locationSize"),
        risk.lowLiquidity === null && t("tradingValue"),
        risk.cashBurn === null && t("cashHistory"),
    ].filter(Boolean);
    const title = [
        ...labels,
        unknown.length > 0 && t("unknown", { fields: unknown.join(", ") }),
        t("description"),
    ].filter(Boolean).join(" · ");
    if (!labels.length && !unknown.length) return null;
    return <span className={labels.length ? AMBER : "min-w-0 shrink-[99] truncate px-1.5 py-0.5 rounded text-xs text-neutral-500 dark:text-neutral-400"} title={title} aria-label={title}>
        {labels.length ? `${labels[0]}${labels.length > 1 ? ` +${labels.length - 1}` : ""}` : t("unverified")}
    </span>;
}
