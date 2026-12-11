"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OrderQuery } from "@/lib/features/koreaInvestment/koreaInvestmentAPI";
import { MobileOrderList } from "./mobileOrderList";
import { EmptyRow, TableHeader } from "./shared";
import styles from "./balanceTheme.module.css";

type OrderView = "ccnl" | "nccs";
type OrderSide = "buy" | "sell";

const queryDateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit",
});
const queryTimeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function brokerOrderSide(code: unknown, name?: string): OrderSide | undefined {
  if (code === "02") return "buy";
  if (code === "01") return "sell";
  if (name?.includes("매수")) return "buy"; // i18n-ignore 증권사가 주는 한글 값
  if (name?.includes("매도")) return "sell"; // i18n-ignore 증권사가 주는 한글 값
}

export type BrokerOrder = {
  id?: string;
  code?: string;
  name?: string;
  side?: OrderSide;
  sideLabel?: string;
  time: string;
  orderPrice: string;
  orderQuantity?: string;
  fillPrice: string;
  fillQuantity?: string;
  remaining?: string;
  market?: string;
  fillAmount?: string;
  status?: string;
};

export default function BrokerOrdersTable({ orders, view, onChange, filledCount, pendingCount, loading, failed, orderQuery: lastQuery, onRefresh, onViewReceipts, overseas }: {
  orders: BrokerOrder[];
  view: OrderView;
  onChange: (view: OrderView) => void;
  filledCount: number;
  pendingCount: number;
  loading: boolean;
  failed: boolean;
  orderQuery?: OrderQuery;
  onRefresh: () => void;
  onViewReceipts?: () => void;
  overseas?: boolean;
}) {
  const t = useTranslations("balanceBroker");
  const [search, setSearch] = useState("");
  const [side, setSide] = useState("");
  const query = search.trim().toLowerCase();
  const filtered = orders.filter(order => (
    `${order.name ?? ""} ${order.code ?? ""}`.toLowerCase().includes(query) &&
    (!side || order.side === side)
  ));
  const align = "text-right";
  const pending = view === "nccs";
  const emptyMessage = loading ? t("loading") : orders.length ? t("noMatch") : t("noOrders");
  const headers = [
    { label: view === "nccs" && !overseas ? t("h.status") : overseas ? t("h.orderTime") : t("h.fillTime") },
    { label: overseas ? t("h.stockMarket") : t("h.stock") },
    { label: t("h.side") },
    { label: overseas ? t("h.orderPriceUs") : t("h.orderPriceKr"), align },
    { label: t("h.orderQty"), align },
    { label: overseas ? t("h.fillPriceUs") : t("h.fillPriceKr"), align },
    { label: t("h.fillQty"), align },
    ...(overseas ? [{ label: t("h.fillAmount"), align }, { label: t("h.procStatus") }] : []),
    { label: t("h.unfilled"), align },
    { label: t("h.orderNo"), align },
  ];
  return (
    <section aria-label={t("aria")} aria-busy={loading}>
      <div className={styles.tableToolbar}>
        <nav aria-label={t("tabsAria")} className={styles.orderTabs}>
          <button type="button" aria-pressed={view === "ccnl"} onClick={() => onChange("ccnl")}>{t("filled")} <span>{filledCount}</span></button>
          <button type="button" aria-pressed={view === "nccs"} onClick={() => onChange("nccs")}>{t("pendingTab")} <span>{pendingCount}</span></button>
        </nav>
        <input type="search" aria-label={t("searchLabel")} placeholder={t("searchLabel")} value={search} onChange={event => setSearch(event.target.value)} />
        <select aria-label={t("sideAria")} value={side} onChange={event => setSide(event.target.value)}>
          <option value="">{t("sideAll")}</option><option value="buy">{t("buy")}</option><option value="sell">{t("sell")}</option>
        </select>
        <div className={styles.tableActions}>
          <div className={styles.orderQuery} role="group" aria-label={t("queryAria")}>
            <span title={t("queryDateTitle")}>{t("queryDate")} {lastQuery ? <time dateTime={new Date(lastQuery.requestedAt).toISOString()}>{queryDateFormat.format(lastQuery.requestedAt).replace("/", ".")}</time> : "—"}</span>
            <span>{t("lastQuery")} {lastQuery ? <time dateTime={new Date(lastQuery.retrievedAt).toISOString()}>{queryTimeFormat.format(lastQuery.retrievedAt)} KST</time> : "—"}</span>
          </div>
          {onViewReceipts && <button type="button" className={styles.orderReceiptsLink} onClick={onViewReceipts}>{t("receiptsShort")}<span className="hidden lg:inline">{t("receiptsLong")}</span></button>}
          <button type="button" className={cn("service-button-quiet", styles.orderRefresh)} aria-label={t("refreshAria")} onClick={onRefresh} disabled={loading}>
            <RefreshCw size={13} aria-hidden="true" className={loading ? "animate-spin" : ""} /> <span className="hidden lg:inline">{t("refresh")}</span>
          </button>
        </div>
      </div>
      {failed && <p role="alert" className="px-2 py-1 text-xs text-rose-600 dark:text-rose-400">{t("failed")}</p>}
      <MobileOrderList className="lg:hidden" emptyMessage={emptyMessage}
        columns={[pending && !overseas ? t("m.stockStatus") : overseas ? t("m.stockOrderTime") : t("m.stockFillTime"), pending ? t("m.pendingCols") : t("m.fillCols")]}
        orders={filtered.map(order => {
          const price = pending ? order.orderPrice : order.fillPrice;
          const quantity = pending ? order.remaining : order.fillQuantity;
          return {
            id: order.id,
            name: order.name || order.code || "—",
            code: order.name && order.code !== order.name ? order.code : undefined,
            buy: order.side && order.side === "buy",
            side: order.sideLabel || (order.side === "buy" ? t("buy") : order.side === "sell" ? t("sell") : t("unknown")),
            time: order.time,
            price: !overseas && price !== "—" ? t("priceWon", { price }) : price,
            quantity: quantity ? t("qtyShares", { qty: quantity }) : "—",
            details: [
              { label: t("d.orderNo"), value: order.id || "—" },
              { label: t("d.orderPrice"), value: order.orderPrice },
              { label: t("d.orderQty"), value: order.orderQuantity ?? "—" },
              { label: t("d.fillPrice"), value: order.fillPrice },
              { label: t("d.fillQty"), value: order.fillQuantity ?? "—" },
              { label: t("d.unfilledQty"), value: order.remaining ?? "—" },
              ...(overseas ? [
                { label: t("d.market"), value: order.market ?? "—" },
                { label: t("d.fillAmount"), value: order.fillAmount ?? "—" },
                { label: t("d.status"), value: order.status ?? "—" },
              ] : []),
            ],
          };
        })}
      />
      <div tabIndex={0} role="region" aria-label={t("tableAria")} className="hidden overflow-x-auto lg:block">
        <table className={cn("w-full text-left", overseas ? "min-w-[920px]" : "min-w-[680px]")}>
          <TableHeader headers={headers} />
          <tbody className="divide-y divide-[var(--service-line)]">
            {filtered.map((order, index) => (
              <tr key={`${order.id}-${index}`}>
                <td className="whitespace-nowrap">{order.time}</td>
                <th scope="row" className="font-semibold">{order.name || order.code || "—"} {order.name && order.code && <span className="text-xs font-normal text-neutral-400">{order.code}</span>} {order.market && <span className="text-xs font-normal text-neutral-400">{order.market}</span>}</th>
                <td><span className={cn("rounded px-1.5 py-0.5 text-xs font-semibold", order.side === "buy" && "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300", order.side === "sell" && "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-300")}>{order.sideLabel || (order.side === "buy" ? t("buy") : order.side === "sell" ? t("sell") : t("unknown"))}</span></td>
                <td className={align}>{order.orderPrice}</td>
                <td className={align}>{order.orderQuantity ?? "—"}</td>
                <td className={cn(align, "font-semibold")}>{order.fillPrice}</td>
                <td className={cn(align, "font-semibold")}>{order.fillQuantity ?? "—"}</td>
                {overseas && <><td className={align}>{order.fillAmount}</td><td>{order.status}</td></>}
                <td className={cn(align, Number(order.remaining) > 0 && "font-bold text-amber-800 dark:text-amber-300")}>{order.remaining ?? "—"}</td>
                <td className={cn(align, "text-neutral-400")}>{order.id || "—"}</td>
              </tr>
            ))}
            {!filtered.length && <EmptyRow colSpan={headers.length} message={emptyMessage} />}
          </tbody>
        </table>
      </div>
    </section>
  );
}
