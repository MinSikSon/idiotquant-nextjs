"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "./shared";
import { cn } from "@/lib/utils";
import styles from "./balanceTheme.module.css";

export interface MobileOrder {
  id?: string;
  name: string;
  code?: string;
  buy?: boolean;
  side: string;
  time: string;
  price: string;
  quantity: string;
  details: { label: string; value: string }[];
}

export function MobileOrderList({ orders, emptyMessage, columns, className }: {
  orders: MobileOrder[];
  emptyMessage: string;
  columns?: [string, string];
  className?: string;
}) {
  const t = useTranslations("balance");
  return (
    <div data-mobile-row-list className={cn("divide-y divide-[var(--service-line)]", className ?? "md:hidden")}>
      {columns && orders.length > 0 && (
        <div className={cn(styles.mobileOrderColumns, styles.mobileColumns)}>
          <span>{columns[0]}</span><span>{t("side")}</span><span>{columns[1]}</span><span aria-hidden="true" />
        </div>
      )}
      {orders.length === 0 && <EmptyState message={emptyMessage} />}
      {orders.map((order, index) => (
        <details key={`${order.id}-${index}`} className="group/order">
          <summary className={cn(styles.mobileOrderColumns, "min-h-11 cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
            <span className="min-w-0 break-words">
              <span className="block text-sm font-bold">{order.name}</span>
              <span className="block text-xs text-[var(--service-muted)]">{[order.code, order.time].filter(Boolean).join(" · ")}</span>
            </span>
            <span className={cn("justify-self-start rounded px-1 py-0.5 text-xs font-semibold",
              order.buy === true && "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
              order.buy === false && "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-300")}>{order.side}</span>
            <span className="min-w-0 break-words text-right tabular-nums">
              <span className="block text-sm font-semibold">{order.price}</span>
              <span className="block text-xs text-[var(--service-muted)]">{order.quantity}</span>
            </span>
            <ChevronDown size={14} aria-hidden="true" className="text-neutral-400 transition-transform group-open/order:rotate-180" />
          </summary>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[var(--service-line)] bg-[var(--service-panel-alt)] px-3 py-2.5 text-xs">
            {order.details.map(detail => <div key={detail.label} className="min-w-0"><dt className="text-[var(--service-muted)]">{detail.label}</dt><dd className="mt-0.5 break-words font-semibold tabular-nums">{detail.value}</dd></div>)}
          </dl>
        </details>
      ))}
    </div>
  );
}
