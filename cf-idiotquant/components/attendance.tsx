"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { HeroPortrait } from "@/components/hero";
import { attendanceLevel, levelReward, type AttendanceLevel } from "@/lib/attendance";

type Checked = { userId: string; xp: number | null };
type Notice = { gained: number; before: AttendanceLevel; after: AttendanceLevel };

let checked: Checked | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const publish = (next: Checked) => {
    if (checked?.userId === next.userId && checked.xp !== null && (next.xp === null || checked.xp >= next.xp)) return;
    checked = next;
    listeners.forEach(listener => listener());
};

export const updateAttendance = (userId: string, xp: number) => publish({ userId, xp });

export function useAttendance(): AttendanceLevel | null {
    const userId = useSession().data?.user?.id;
    const xp = useSyncExternalStore(subscribe, () => checked && checked.userId === userId ? checked.xp : null, () => null);
    return xp === null ? null : attendanceLevel(xp);
}

export function useAttendanceSettled(): boolean {
    const userId = useSession().data?.user?.id;
    return useSyncExternalStore(subscribe, () => !!checked && checked.userId === userId, () => false);
}

const levelPointsBetween = (from: number, to: number) => {
    let points = 0;
    for (let level = from + 1; level <= to; level++) points += levelReward(level);
    return points;
};

export function AttendanceCheckIn() {
    const t = useTranslations("attendance");
    const userId = useSession().data?.user?.id;
    const [notice, setNotice] = useState<Notice | null>(null);

    useEffect(() => {
        if (!userId) return;
        let cancelled = false;
        fetch("/api/user/attendance", { method: "POST" })
            .then(response => response.ok ? response.json() as Promise<{ xp: number; gained: number }> : Promise.reject())
            .then(({ xp, gained }) => {
                if (cancelled) return;
                publish({ userId, xp });
                if (gained > 0) setNotice({ gained, before: attendanceLevel(xp - gained), after: attendanceLevel(xp) });
            })
            .catch(() => { if (!cancelled) publish({ userId, xp: null }); });
        return () => { cancelled = true; };
    }, [userId]);

    useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(null), notice.after.level > notice.before.level ? 6000 : 3000);
        return () => clearTimeout(timer);
    }, [notice]);

    if (!notice) return null;
    const { after } = notice;
    const leveledUp = after.level > notice.before.level;
    return <div role="status" className="pointer-events-none fixed inset-x-3 bottom-[calc(var(--mobile-bottom-inset,0px)+12px)] z-[90] flex justify-center md:bottom-6">
        <div className={`pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl border-[1.5px] border-[var(--service-ink)] px-3 py-2.5 text-[var(--service-ink)] shadow-[0_3px_0_var(--service-ink)] ${leveledUp ? "bg-[var(--service-accent)]" : "bg-[var(--service-panel)]"}`}>
            <HeroPortrait framed className="size-[52px]" />
            <div className="min-w-0 flex-1">{leveledUp ? <>
                <p className="text-sm font-extrabold">{t("levelUp", { level: after.level, points: levelPointsBetween(notice.before.level, after.level) })}</p>
                <Link href="/screener" className="mt-0.5 block text-xs text-[var(--service-muted)] underline-offset-2 hover:underline" onClick={() => setNotice(null)}>{t("useInScreener")}</Link>
            </> : <>
                <p className="text-sm font-extrabold">{t("gained", { xp: notice.gained })}</p>
                <p className="mt-0.5 text-xs text-[var(--service-muted)]">{after.need ? t("toNext", { level: after.level, xp: after.need - after.xp }) : t("maxLevel")}</p>
                {after.need > 0 && <AttendanceBar level={after} className="mt-2" />}
            </>}</div>
        </div>
    </div>;
}

export function AttendanceBar({ level, className = "" }: { level: AttendanceLevel; className?: string }) {
    const progress = level.need ? level.xp / level.need * 100 : 100;
    return <div aria-hidden="true" className={`h-1.5 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--service-line)_70%,transparent)] ${className}`}>
        <div className="h-full rounded-full bg-[var(--service-action)]" style={{ width: `${progress}%` }} />
    </div>;
}
