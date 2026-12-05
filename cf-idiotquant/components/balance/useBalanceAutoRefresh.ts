"use client";

import { usePolling } from "@/lib/utils/usePolling";

export function useBalanceAutoRefresh(enabled: boolean, refresh: () => Promise<void>) {
    usePolling(enabled ? refresh : null, 30_000, null);
}
