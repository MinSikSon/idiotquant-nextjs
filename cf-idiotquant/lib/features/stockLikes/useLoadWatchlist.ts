"use client";

import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks";
import { reqGetMyLikes } from "./stockLikesSlice";

/** Read the current watchlist when its screen or signed-in scope becomes active. */
export function useLoadWatchlist(scope: string | boolean | undefined = true) {
    const dispatch = useAppDispatch();
    useEffect(() => {
        if (scope) void dispatch(reqGetMyLikes());
    }, [dispatch, scope]);
}
