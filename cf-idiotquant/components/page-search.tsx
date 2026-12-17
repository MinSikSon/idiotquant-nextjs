"use client";

import { useLayoutEffect, useRef } from "react";
import { useStockSearchModal, type PageSearchConfig } from "@/components/stock-search-provider";

export function PageSearch({ label, purpose, disabledMessage, onSelect, market, options, stockNames, requireSelection, useBalanceStockIndex, disabled = false, guideTrigger }: PageSearchConfig) {
  const { register } = useStockSearchModal();
  const callback = useRef(onSelect);
  useLayoutEffect(() => { callback.current = onSelect; }, [onSelect]);
  useLayoutEffect(() => register({ label, purpose, disabledMessage, market, options, stockNames, requireSelection, useBalanceStockIndex, disabled, guideTrigger, onSelect: value => callback.current(value) }),
    [register, label, purpose, disabledMessage, market, options, stockNames, requireSelection, useBalanceStockIndex, disabled, guideTrigger]);

  return null;
}
