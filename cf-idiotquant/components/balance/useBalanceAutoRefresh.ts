"use client";

import { usePolling } from "@/lib/utils/usePolling";

export function useBalanceAutoRefresh(enabled: boolean, refresh: () => void) {
    usePolling(enabled ? refresh : null, 30_000, null);
}
