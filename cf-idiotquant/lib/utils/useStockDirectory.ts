"use client";

import { useSyncExternalStore } from "react";
import { getStockDirectory, subscribeToStockDirectory } from "./stockSearchData";

const disabledSubscribe = () => () => {};
const getEmptyDirectory = () => undefined;

export function useStockDirectory(enabled = true) {
  return useSyncExternalStore(
    enabled ? subscribeToStockDirectory : disabledSubscribe,
    enabled ? getStockDirectory : getEmptyDirectory,
    getEmptyDirectory,
  );
}
