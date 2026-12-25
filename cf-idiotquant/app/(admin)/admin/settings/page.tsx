"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Settings } from "lucide-react";
import { PAGE_WIDTH, PageHeader } from "@/components/pageHeader";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { setViewAsUser, useViewAsUser } from "@/lib/viewAsUser";
import { cn } from "@/lib/utils";
import styles from "../dashboard.module.css";

const loadCooldown = (signal: AbortSignal) => fetch("/api/proxy/user/withdraw-cooldown", { signal })
  .then(response => response.json() as Promise<{ days?: number }>);

export default function AdminSettingsPage() {
  const t = useTranslations("admin.dashboard");
  const title = useTranslations("admin.shell.pages")("settings");
  const viewAsUser = useViewAsUser();
  const { result: cooldownResult } = useClientQuery(loadCooldown);
  const [editedCooldown, setCooldownDays] = useState<string>();
  const cooldownDays = editedCooldown ?? (cooldownResult?.data?.days == null ? "" : String(cooldownResult.data.days));
  const [cooldownSaving, setCooldownSaving] = useState(false);
  const [cooldownMsg, setCooldownMsg] = useState<string | null>(null);

  const saveCooldown = async () => {
    setCooldownSaving(true);
    setCooldownMsg(null);
    try {
      const res = await fetch("/api/proxy/user/withdraw-cooldown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days: Number(cooldownDays) }),
      });
      const d = await res.json();
      if (res.ok && d?.success) {
        setCooldownDays(String(d.days));
        setCooldownMsg(t("saved"));
      } else {
        setCooldownMsg(d?.error ?? t("saveFailed"));
      }
    } catch {
      setCooldownMsg(t("saveFailed"));
    } finally {
      setCooldownSaving(false);
    }
  };

  return <>
    <PageHeader icon={<Settings size={18} />} title={title} mobileTitleInNavigation />
    <main className={cn(PAGE_WIDTH.data, styles.dashboard)}>
      <section className={styles.panel}>
        <div className={cn(styles.row, styles.setting)}>
          <div>
            <h2><label htmlFor="cooldown-days">{t("cooldown")}</label></h2>
            <p id="cooldown-hint">{t("cooldownHint")}</p>
          </div>
          <div>
            <div className={styles.controls}>
              <input id="cooldown-days" aria-describedby="cooldown-hint" type="number" min={0} max={3650}
                value={cooldownDays} onChange={e => setCooldownDays(e.target.value)} />
              <span>{t("days")}</span>
              <button type="button" onClick={saveCooldown} disabled={cooldownSaving || cooldownDays === ""}
                className="bg-brand text-brand-on hover:bg-brand-hover">
                {cooldownSaving ? t("saving") : t("save")}
              </button>
            </div>
            {cooldownMsg && <p role="status">{cooldownMsg}</p>}
          </div>
        </div>
        <div className={cn(styles.row, styles.setting, styles.divided)}>
          <div>
            <h2 id="view-as-user">{t("viewAsUser")}</h2>
            <p>{t("viewAsUserHint")}</p>
          </div>
          <button type="button" aria-labelledby="view-as-user" aria-pressed={viewAsUser} onClick={() => setViewAsUser(!viewAsUser)}
            className={viewAsUser ? "bg-brand text-brand-on hover:bg-brand-hover" : undefined}>
            {viewAsUser ? t("on") : t("off")}
          </button>
        </div>
      </section>
    </main>
  </>;
}
