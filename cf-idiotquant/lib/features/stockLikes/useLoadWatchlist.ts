"use client";

import { useCallback } from "react";
import { useAppDispatch } from "@/lib/hooks";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { reqGetMyLikes } from "./stockLikesSlice";

/** Read the current watchlist when its screen or signed-in scope becomes active. */
export function useLoadWatchlist(scope: string | boolean | undefined = true) {
    const dispatch = useAppDispatch();
    const load = useCallback(async (signal: AbortSignal) => {
        if (!signal.aborted) await dispatch(reqGetMyLikes());
    }, [dispatch]);
    useClientQuery(scope ? load : null, typeof scope === "string" ? scope : 0);
}
