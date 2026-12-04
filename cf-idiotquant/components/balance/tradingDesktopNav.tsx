"use client";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import styles from "./balanceTheme.module.css";

const tabs = [
  ["stocks", "종목 관리"],
  ["receipts", "주문 접수 기록"],
  ["targets", "현재 매매 대상·최근 결과"],
] as const;

const settings = [
  ["funding", "예수금·충전"],
  ["plan", "자동매매 플랜"],
  ["conditions", "계좌 기본 조건·예산"],
] as const;

export type TradingDesktopView = (typeof tabs | typeof settings)[number][0];

export default function TradingDesktopNav({ view, onChange, status }: {
  view: TradingDesktopView;
  onChange: (view: TradingDesktopView) => void;
  status: React.ReactNode;
}) {
  const setting = settings.find(([id]) => id === view);
  return (
    <nav className={styles.tradingNav} aria-label="자동매매 화면">
      {tabs.map(([id, label]) => (
        <button key={id} type="button" aria-pressed={id === view} onClick={() => onChange(id)}>{id === "targets" ? <><span className="hidden lg:inline">{label}</span><span className="lg:hidden">매매 대상·결과</span></> : label}</button>
      ))}
      <div className={styles.tradingStatus}>{status}</div>
      <details className={styles.tradingSettings}>
        <summary aria-label={setting?.[1] ?? "자동매매 설정"}>
          <span className="hidden lg:inline">{setting?.[1] ?? "자동매매 설정"}</span>
          <ChevronDown size={13} className="hidden lg:block" aria-hidden="true" />
          <SlidersHorizontal size={16} className="lg:hidden" aria-hidden="true" />
        </summary>
        <div>
          <div className="px-2 py-1 lg:hidden">{status}</div>
          {settings.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={id === view} onClick={event => {
              event.currentTarget.closest("details")?.removeAttribute("open");
              onChange(id);
            }}>{label}</button>
          ))}
        </div>
      </details>
    </nav>
  );
}
