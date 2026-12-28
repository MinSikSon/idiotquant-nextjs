"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { StockGroup, UsCapitalStockItem } from "@/lib/features/capital/capitalSlice";
import { defaultGroupName, readStockList } from "@/lib/features/capital/stockList";
import { stockPlacement } from "@/lib/features/capital/stockPlacement";
import { cn } from "@/lib/utils";
import { seoulDate } from "@/lib/utils/newsletterValuation";
import styles from "./portfolio.module.css";

export function NewGroupForm({ country, groups, candidates, liked, creating, onCreate, onCancel }: {
  country: "KR" | "US";
  groups: StockGroup[];
  candidates: UsCapitalStockItem[];
  liked: ReadonlySet<string>;
  creating: boolean;
  onCreate: (name: string, tickers: string[]) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("portfolio");
  const stockList = useTranslations("balanceStockList");
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());

  const list = readStockList(text, country);
  const stocks = list.stocks.map(stock => {
    const placement = stockPlacement(stock.ticker, country, groups, candidates, liked);
    return { ...stock, ...placement, picked: placement.allowed && (placement.group === null) !== flipped.has(stock.ticker) };
  }).sort((a, b) => Number(b.group !== null) - Number(a.group !== null) || Number(b.allowed) - Number(a.allowed));
  const picked = stocks.filter(stock => stock.picked).map(stock => stock.symbol);
  const grouped = stocks.filter(stock => stock.group !== null).length;
  const blocked = stocks.filter(stock => !stock.allowed).length;
  const autoName = defaultGroupName(list.date ?? seoulDate(), list.strategy ?? t("paste.unnamed"), groups.map(group => group.name));
  const finalName = name.trim() || (picked.length ? autoName : "");
  const flip = (ticker: string) => setFlipped(current => {
    const next = new Set(current);
    if (!next.delete(ticker)) next.add(ticker);
    return next;
  });

  return <form className={styles.newGroup} onSubmit={event => { event.preventDefault(); if (finalName) onCreate(finalName, picked); }}>
    <input autoFocus aria-label={stockList("groupName")} placeholder={stocks.length ? autoName : stockList("groupName")} value={name} maxLength={40} disabled={creating} onChange={event => setName(event.target.value)} />
    {picked.length > 0 && !name.trim() && <p>{t("paste.autoName", { name: autoName })}</p>}
    {stocks.length === 0 ? <>
      <textarea rows={4} aria-label={t("paste.label")} placeholder={t("paste.placeholder")} value={text} disabled={creating} onChange={event => setText(event.target.value)} />
      {text.trim() && <p role="alert" className={styles.pasteError}>{t(country === "KR" ? "paste.noneKr" : "paste.noneUs")}</p>}
    </> : <>
      <div className={styles.pasteHead}>
        <b role="status">{t("paste.found", { count: stocks.length })}</b>
        <button type="button" className={cn("service-button-quiet", styles.link)} disabled={creating} onClick={() => { setText(""); setFlipped(new Set()); }}>{t("paste.again")}</button>
      </div>
      {grouped > 0 && <p>{t("paste.grouped", { count: grouped })}</p>}
      {blocked > 0 && <p>{t("paste.blocked", { count: blocked })}</p>}
      <ul>
        {stocks.map(stock => <li key={stock.ticker}>
          <label>
            <input type="checkbox" checked={stock.picked} disabled={!stock.allowed || creating} onChange={() => flip(stock.ticker)} />
            <span>{stock.name}</span>
            {stock.group !== null ? <small>{t("paste.inGroup", { name: stock.group })}</small> : !stock.allowed && <small>{t("paste.notCandidate")}</small>}
          </label>
        </li>)}
      </ul>
      <p>{t("paste.paused")}</p>
    </>}
    <div className={styles.newGroupActions}>
      <button type="button" className="service-button-quiet" disabled={creating} onClick={onCancel}>{t("cancel")}</button>
      <button type="submit" disabled={creating || !finalName || (stocks.length > 0 && !picked.length)}>{stocks.length ? stockList("btnCreate", { count: picked.length }) : t("add")}</button>
    </div>
  </form>;
}
