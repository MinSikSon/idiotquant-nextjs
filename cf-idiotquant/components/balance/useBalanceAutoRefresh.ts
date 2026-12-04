"use client";

import { useEffect } from "react";

export function useBalanceAutoRefresh(enabled: boolean, refresh: () => void) {
    useEffect(() => {
        if (!enabled) return;
        const interval = setInterval(refresh, 30_000);
        return () => clearInterval(interval);
    }, [enabled, refresh]);
}
