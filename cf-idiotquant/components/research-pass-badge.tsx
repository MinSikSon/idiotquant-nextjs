"use client";

import { useLocale } from "next-intl";
import { LockKeyhole, LockKeyholeOpen } from "lucide-react";
import { useStockSearchModal } from "@/components/stock-search-provider";
import { cn } from "@/lib/utils";

const TEXT = {
    ko: { active: "이용 중", until: (date: string) => `${date}까지`, locked: "이용권 필요", lockedSubject: "잠김" },
    en: { active: "Active", until: (date: string) => `until ${date}`, locked: "Pass required", lockedSubject: "locked" },
    ja: { active: "利用中", until: (date: string) => `${date}まで`, locked: "利用券が必要です", lockedSubject: "ロック中" },
} as const;

/** 종목 리서치가 열렸는지와 이용권 만료일. `subject` 는 앞에 붙는 기능 이름(예: "종목 분석"). */
export function ResearchPassBadge({ subject, className }: { subject?: string; className?: string }) {
    const locale = useLocale();
    const { researchGranted, researchExpiresAt } = useStockSearchModal();
    const text = TEXT[locale as keyof typeof TEXT] ?? TEXT.ko;
    const until = researchExpiresAt && text.until(new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", timeZone: "Asia/Seoul" })
        .format(new Date(researchExpiresAt)));
    const Icon = researchGranted ? LockKeyholeOpen : LockKeyhole;
    const status = researchGranted ? text.active : subject ? text.lockedSubject : text.locked;

    return <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold leading-5",
        researchGranted
            ? "border-[var(--service-accent-ink)] bg-[var(--service-accent)] text-[var(--service-accent-ink)]"
            : "border-[var(--service-line)] bg-[var(--service-soft)] text-[var(--service-muted)]", className)}>
        <Icon aria-hidden size={12} strokeWidth={2.2} />
        {[subject ? `${subject} ${status}` : status, until].filter(Boolean).join(" · ")}
    </span>;
}
