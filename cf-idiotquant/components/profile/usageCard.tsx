"use client";


import { Gauge, HardDrive, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { apiRequest } from "@/lib/features/apiRequest";
import { cn } from "@/lib/utils";

interface Usage {
    available: boolean;
    reason?: string;
    day: string;
    limits: { d1RowsRead: number; d1RowsWritten: number; kvReads: number; kvWrites: number };
    used?: { d1RowsRead: number; d1RowsWritten: number; kvReads: number; kvWrites: number };
    storage?: Storage;
}

type Storage =
    | { available: false; reason: string }
    | {
        available: true;
        limits: { d1Bytes: number; d1DatabaseBytes: number; kvBytes: number };
        d1Bytes: number;
        largestD1: { name: string; bytes: number };
        kvBytes: number;
    };

const ROWS = [
    { key: "d1RowsRead", unit: "rows" },
    { key: "d1RowsWritten", unit: "rows" },
    { key: "kvReads", unit: "times" },
    { key: "kvWrites", unit: "times" },
] as const;

function toneOf(pct: number) {
    if (pct >= 100) return { bar: "bg-red-500", text: "text-red-600 dark:text-red-400" };
    if (pct >= 80) return { bar: "bg-amber-500", text: "text-amber-600 dark:text-amber-500" };
    return { bar: "bg-brand", text: "text-neutral-500 dark:text-neutral-400" };
}

function formatBytes(bytes: number) {
    const [value, unit] = bytes >= 1e9 ? [bytes / 1e9, "GB"] : [bytes / 1e6, "MB"];
    return `${value.toLocaleString(undefined, { maximumFractionDigits: 1 })}${unit}`;
}

function SectionHeader({ icon: Icon, title, note }: { icon: LucideIcon; title: string; note: string }) {
    return (
        <div className="flex items-center gap-2 px-5 pt-4 pb-3">
            <Icon size={13} className="text-neutral-400" />
            <span className="text-xs font-semibold text-neutral-400 dark:text-neutral-500 tracking-tight leading-tight">
                {title}
            </span>
            <span className="ml-auto text-xs text-neutral-400 dark:text-neutral-500">
                {note}
            </span>
        </div>
    );
}

function UsageRow({ label, used, limit, format }: { label: string; used: number; limit: number; format: (used: number, limit: number) => string }) {
    const pct = limit > 0 ? (used / limit) * 100 : 0;
    const tone = toneOf(pct);
    return (
        <div>
            <div className="flex items-baseline justify-between gap-2 mb-1">
                <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">{label}</span>
                <span className={cn("text-xs tabular-nums", tone.text)}>
                    {format(used, limit)}
                    <b className="ml-1.5">{Math.round(pct)}%</b>
                </span>
            </div>
            <div className="h-1.5 rounded-full bg-neutral-100 dark:bg-surface-dark-hover overflow-hidden">
                <div className={cn("h-full rounded-full motion-safe:transition-all", tone.bar)}
                    style={{ width: `${Math.min(100, pct)}%` }} />
            </div>
        </div>
    );
}

function StorageSection({ storage }: { storage: Storage }) {
    const t = useTranslations("common.usage");
    const format = (used: number, limit: number) => `${formatBytes(used)} / ${formatBytes(limit)}`;
    return (
        <div className="border-t border-neutral-200 dark:border-border-subtle-dark">
            <SectionHeader icon={HardDrive} title={t("storageTitle")} note={t("storageLimits")} />
            <div className="px-5 pb-5">
                {storage.available ? (
                    <div className="space-y-3">
                        <UsageRow label={t("d1Storage")} used={storage.d1Bytes} limit={storage.limits.d1Bytes} format={format} />
                        <UsageRow label={`D1 ${storage.largestD1.name}`} used={storage.largestD1.bytes} limit={storage.limits.d1DatabaseBytes} format={format} />
                        <UsageRow label={t("kvStorage")} used={storage.kvBytes} limit={storage.limits.kvBytes} format={format} />
                    </div>
                ) : (
                    <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                        {t("storageReadFailed")}
                        <span className="block mt-1 text-xs text-neutral-400 dark:text-neutral-500 break-words">{storage.reason}</span>
                    </p>
                )}
            </div>
        </div>
    );
}

const loadUsage = () => apiRequest("/admin/usage");

export default function UsageCard() {
    const t = useTranslations("common.usage");
    const { result } = useClientQuery(loadUsage);
    const response = result?.data;
    const loading = !result;
    const usage: Usage | null = response?.success === false ? null : response?.data ?? null;
    const reason = response?.success === false
        ? `${response.error ?? t("requestFailed")} (HTTP ${response.status})`
        : usage?.available === false ? usage.reason ?? null : null;

    return (
        <div className="overflow-hidden">
            <SectionHeader icon={Gauge} title={t("title")} note={t("reset")} />

            <div className="px-5 pb-5">
                {loading && <div className="h-20 rounded-xl bg-neutral-200 dark:bg-surface-dark-elevated motion-safe:animate-pulse" />}

                {!loading && (!usage || !usage.available) && (
                    <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                        {t("readFailed")}
                        <span className="block mt-1 text-xs text-neutral-400 dark:text-neutral-500 break-words">
                            {reason ?? t("noReason")}
                        </span>
                    </p>
                )}

                {!loading && usage?.available && usage.used && (
                    <div className="space-y-3">
                        {ROWS.map(({ key, unit }) => (
                            <UsageRow key={key} label={t(key)} used={usage.used![key]} limit={usage.limits[key]}
                                format={(used, limit) => `${used.toLocaleString()} / ${limit.toLocaleString()}${t(unit)}`} />
                        ))}
                    </div>
                )}
            </div>

            {!loading && usage?.storage && <StorageSection storage={usage.storage} />}
        </div>
    );
}
