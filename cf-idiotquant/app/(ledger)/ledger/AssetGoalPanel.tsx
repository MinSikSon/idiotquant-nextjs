"use client";

import { useState, useSyncExternalStore } from "react";
import AssetGoal from "@/components/AssetGoal";

const subscribe = () => () => {};
const UNAVAILABLE = "unavailable";

export default function AssetGoalPanel({ storageKey, current, month }: {
    storageKey: string;
    current: number | null;
    month: string;
}) {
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
    return <AssetGoal target={target} current={current} unit="원" max={1e15}
        format={value => `${Math.round(value).toLocaleString("ko-KR")}원`}
        note={`${month} 순자산 기준 · ${storageFailed || saved === UNAVAILABLE ? "브라우저 저장 불가: 이번 화면에서만 유지" : "이 브라우저에만 저장되며 다른 기기·공유 멤버와 동기화되지 않습니다"}`}
        onChange={value => {
            const next = Math.round(value);
            setTarget(next);
            try { localStorage.setItem(storageKey, String(next)); }
            catch { setStorageFailed(true); }
        }} />;
}
