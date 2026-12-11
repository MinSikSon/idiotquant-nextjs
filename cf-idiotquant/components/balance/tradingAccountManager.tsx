"use client";

import { useRef, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import styles from "./balanceTheme.module.css";
import TradingAccountList from "./tradingAccountList";
import TradingAccountPanel from "./tradingAccountPanel";

export default function TradingAccountManager({ country, balanceKey, onChanged, compactDesktop }: {
  country: "KR" | "US"; balanceKey: string; onChanged?: () => void; compactDesktop?: boolean;
}) {
  const t = useTranslations("balance");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const backButton = useRef<HTMLButtonElement>(null);
  const lastAccount = useRef<HTMLElement | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const accountKey = selectedKey ?? balanceKey;

  const accountList = (
    <TradingAccountList country={country} balanceKey={accountKey} onSelect={key => {
      lastAccount.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setSelectedKey(key);
      setEditing(true);
      requestAnimationFrame(() => backButton.current?.focus({ preventScroll: true }));
    }} registrationKey={compactDesktop ? balanceKey : undefined} refreshToken={refreshToken} compactDesktop={compactDesktop} />
  );
  return (
    <div className={compactDesktop ? styles.accountLayout : "contents"} data-account-editing={editing}>
      {compactDesktop ? (
        <aside aria-label={t("registeredAccounts")}>{accountList}</aside>
      ) : <>
        <p className="mb-2 text-xs text-neutral-500 dark:text-neutral-400">
          {t("tokenCheckId")} <strong className="text-neutral-900 dark:text-neutral-100">{accountKey || t("unselected")}</strong>
          <span className="block mt-1">{t("separateFromMaster")}</span>
        </p>
        <details className="mb-3">
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">{t("accountListSelect")}</summary>
          {accountList}
        </details>
      </>}
      <div data-account-edit-pane>
        {compactDesktop && <button type="button" ref={backButton} className={`service-button-quiet ${styles.accountBack}`} onClick={() => {
          setEditing(false);
          requestAnimationFrame(() => lastAccount.current?.focus({ preventScroll: true }));
        }}>
          <ChevronLeft size={16} aria-hidden="true" />{t("accountList")}
        </button>}
        <TradingAccountPanel key={`${country}:${accountKey}`} country={country} balanceKey={accountKey} compactDesktop={compactDesktop} onChanged={() => {
          setRefreshToken(value => value + 1);
          if (accountKey === balanceKey) onChanged?.();
        }} />
      </div>
    </div>
  );
}
