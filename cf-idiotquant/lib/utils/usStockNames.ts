import { useSyncExternalStore } from "react";
import { loadUsStockNames } from "./stockSearchData";
import type { StockSearchName } from "./stockSuggestions";

let directoryPromise: Promise<void> | undefined;
let directory: ReadonlyMap<string, StockSearchName> | undefined;
const listeners = new Set<() => void>();
const getDirectory = () => directory;
const noDirectory = () => undefined;
const noSubscription = () => () => {};

function subscribe(listener: () => void) {
    listeners.add(listener);
    directoryPromise ??= loadUsStockNames().then(stocks => {
        directory = new Map(stocks.map(stock => [stock.symbol.trim().toUpperCase(), stock]));
        for (const notify of listeners) notify();
    }, () => { directoryPromise = undefined; });
    return () => { listeners.delete(listener); };
}

export function useUsStockDirectory(enabled = true) {
    return useSyncExternalStore(enabled ? subscribe : noSubscription, getDirectory, noDirectory);
}

export function usStockDisplayName(stock: StockSearchName | undefined, originalName: string, locale: string): string {
    if (!stock) return originalName;
    if (locale !== "ko") return stock.name;
    return stock.koreanName || (originalName === stock.symbol ? stock.name : originalName);
}
