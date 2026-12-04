"use client";

import { useState } from "react";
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
  if (name?.includes("매수")) return "buy";
  if (name?.includes("매도")) return "sell";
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
  const [search, setSearch] = useState("");
  const [side, setSide] = useState("");
  const query = search.trim().toLowerCase();
  const filtered = orders.filter(order => (
    `${order.name ?? ""} ${order.code ?? ""}`.toLowerCase().includes(query) &&
    (!side || order.side === side)
  ));
  const align = "text-right";
  const pending = view === "nccs";
  const emptyMessage = loading ? "주문 내역을 불러오는 중…" : orders.length ? "검색 조건에 맞는 주문이 없습니다." : "표시할 주문이 없습니다.";
  const headers = [
    { label: view === "nccs" && !overseas ? "상태" : overseas ? "주문시각" : "체결시각" },
    { label: overseas ? "종목 · 시장" : "종목" },
    { label: "구분" },
    { label: overseas ? "주문가" : "주문가 (원)", align },
    { label: "주문수량", align },
    { label: overseas ? "체결가" : "체결가 (원)", align },
    { label: "체결수량", align },
    ...(overseas ? [{ label: "체결금액", align }, { label: "처리상태" }] : []),
    { label: "미체결", align },
    { label: "주문번호", align },
  ];
  return (
    <section aria-label="증권사 주문·체결 내역" aria-busy={loading}>
      <div className={styles.tableToolbar}>
        <nav aria-label="증권사 주문 상태" className={styles.orderTabs}>
          <button type="button" aria-pressed={view === "ccnl"} onClick={() => onChange("ccnl")}>체결 <span>{filledCount}</span></button>
          <button type="button" aria-pressed={view === "nccs"} onClick={() => onChange("nccs")}>미체결 <span>{pendingCount}</span></button>
        </nav>
        <input type="search" aria-label="종목명 또는 코드" placeholder="종목명 또는 코드" value={search} onChange={event => setSearch(event.target.value)} />
        <select aria-label="매수·매도 구분" value={side} onChange={event => setSide(event.target.value)}>
          <option value="">매수·매도 전체</option><option value="buy">매수</option><option value="sell">매도</option>
        </select>
        <div className={styles.tableActions}>
          <div className={styles.orderQuery} role="group" aria-label="한국투자증권 주문 조회 시각">
            <span title="한국 시간 기준으로 주문 조회를 요청한 날짜">조회 기준일 {lastQuery ? <time dateTime={new Date(lastQuery.requestedAt).toISOString()}>{queryDateFormat.format(lastQuery.requestedAt).replace("/", ".")}</time> : "—"}</span>
            <span>마지막 조회 {lastQuery ? <time dateTime={new Date(lastQuery.retrievedAt).toISOString()}>{queryTimeFormat.format(lastQuery.retrievedAt)} KST</time> : "—"}</span>
          </div>
          {onViewReceipts && <button type="button" className={styles.orderReceiptsLink} onClick={onViewReceipts}>자동매매 접수<span className="hidden lg:inline"> 기록 보기</span></button>}
          <button type="button" className={cn("service-button-quiet", styles.orderRefresh)} aria-label="주문 새로고침" onClick={onRefresh} disabled={loading}>
            <RefreshCw size={13} aria-hidden="true" className={loading ? "animate-spin" : ""} /> <span className="hidden lg:inline">주문 새로고침</span>
          </button>
        </div>
      </div>
      {failed && <p role="alert" className="px-2 py-1 text-xs text-rose-600 dark:text-rose-400">증권사 주문을 조회하지 못했습니다. 새로고침해 주세요.</p>}
      <MobileOrderList className="lg:hidden" emptyMessage={emptyMessage}
        columns={[pending && !overseas ? "종목 · 상태" : overseas ? "종목 · 주문 시각" : "종목 · 체결 시각", pending ? "주문가 · 잔량" : "체결가 · 수량"]}
        orders={filtered.map(order => {
          const price = pending ? order.orderPrice : order.fillPrice;
          const quantity = pending ? order.remaining : order.fillQuantity;
          return {
            id: order.id,
            name: order.name || order.code || "—",
            code: order.name && order.code !== order.name ? order.code : undefined,
            buy: order.side && order.side === "buy",
            side: order.sideLabel || (order.side === "buy" ? "매수" : order.side === "sell" ? "매도" : "미확인"),
            time: order.time,
            price: !overseas && price !== "—" ? `${price}원` : price,
            quantity: quantity ? `${quantity}주` : "—",
            details: [
              { label: "주문번호", value: order.id || "—" },
              { label: "주문가", value: order.orderPrice },
              { label: "주문수량", value: order.orderQuantity ?? "—" },
              { label: "체결가", value: order.fillPrice },
              { label: "체결수량", value: order.fillQuantity ?? "—" },
              { label: "미체결수량", value: order.remaining ?? "—" },
              ...(overseas ? [
                { label: "시장", value: order.market ?? "—" },
                { label: "체결금액", value: order.fillAmount ?? "—" },
                { label: "처리상태", value: order.status ?? "—" },
              ] : []),
            ],
          };
        })}
      />
      <div tabIndex={0} role="region" aria-label="증권사 주문 상세 표" className="hidden overflow-x-auto lg:block">
        <table className={cn("w-full text-left", overseas ? "min-w-[920px]" : "min-w-[680px]")}>
          <TableHeader headers={headers} />
          <tbody className="divide-y divide-[var(--service-line)]">
            {filtered.map((order, index) => (
              <tr key={`${order.id}-${index}`}>
                <td className="whitespace-nowrap">{order.time}</td>
                <th scope="row" className="font-semibold">{order.name || order.code || "—"} {order.name && order.code && <span className="text-xs font-normal text-neutral-400">{order.code}</span>} {order.market && <span className="text-xs font-normal text-neutral-400">{order.market}</span>}</th>
                <td><span className={cn("rounded px-1.5 py-0.5 text-xs font-semibold", order.side === "buy" && "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300", order.side === "sell" && "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-300")}>{order.sideLabel || (order.side === "buy" ? "매수" : order.side === "sell" ? "매도" : "미확인")}</span></td>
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
