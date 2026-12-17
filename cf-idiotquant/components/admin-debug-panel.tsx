"use client";

// 관리자에게만 뜨는 디버그 시트. 실패한 /api/proxy 요청의 원문을 개발자 도구 없이 본다.
// 띄울지는 navigation.tsx 가 실제 역할(realAdmin)로 정한다. 이 파일은 권한을 판단하지 않는다.

import { useEffect, useState } from "react";
import type { Session } from "next-auth";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { Bug } from "lucide-react";
import { clearApiLog, useApiLog, type ApiLogEntry } from "@/lib/debugLog";
import { useTheme } from "@/lib/themePreference";
import { cn } from "@/lib/utils";

const BUILD_SHA = process.env.NEXT_PUBLIC_BUILD_SHA?.slice(0, 7);

const isFailure = (entry: ApiLogEntry) => entry.error !== undefined;
const clock = (at: number) => new Date(at).toLocaleTimeString("en-GB", { hour12: false });

export function AdminDebugPanel({ session }: { session: Session }) {
  const t = useTranslations("admin.debug");
  const log = useApiLog();
  const [open, setOpen] = useState(false);
  const failures = log.filter(isFailure);

  if (!open) {
    return (
      <button
        type="button"
        data-admin-debug-open
        onClick={() => setOpen(true)}
        className="fixed z-50 bottom-[calc(var(--mobile-bottom-inset)+12px)] right-3 md:bottom-4 md:right-4 flex items-center gap-1.5 rounded-xl bg-[var(--service-panel)] px-3 py-1.5 text-[11px] font-bold"
      >
        <Bug size={13} className="shrink-0" />
        {t("title")}
        {failures.length > 0 && (
          <span className="rounded-full bg-[var(--service-error)] px-1.5 text-[10px] font-extrabold text-[var(--service-canvas)]">
            {failures.length}
          </span>
        )}
      </button>
    );
  }

  return (
    <section
      aria-label={t("title")}
      data-admin-debug-panel
      className="fixed z-50 right-0 top-[var(--navigation-h,48px)] bottom-[var(--mobile-bottom-inset)] md:bottom-0 w-full md:w-[340px] overflow-y-auto border-l border-[var(--service-card-border)] bg-[var(--service-panel)] text-[12px] text-[var(--service-ink)] shadow-2xl"
    >
      <header className="flex items-center justify-between border-b border-[var(--service-line)] px-4 py-3">
        <h2 className="text-[13px] font-bold">{t("title")}</h2>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-2.5 py-1 text-[11px] font-bold">
          {t("close")} ›
        </button>
      </header>

      <div className="border-b border-[var(--service-line)] px-4 py-3">
        <p className="text-[var(--service-muted)]">{t("failed")}</p>
        <p className="text-[32px] font-extrabold leading-tight">
          <span className={cn(failures.length > 0 && "text-[var(--service-error)]")}>{failures.length}</span>
          <span className="ml-1 text-[12px] font-normal text-[var(--service-muted)]">{t("ofRecent", { count: log.length })}</span>
        </p>
        <p className="text-[var(--service-muted)]">
          {(session.user as { role?: string } | undefined)?.role}
          {BUILD_SHA && <> · {t("build")} <span className="font-mono">{BUILD_SHA}</span></>}
        </p>
      </div>

      <Section title={t("session")}>
        <Facts rows={[
          [t("name"), session.user?.name],
          [t("email"), session.user?.email],
          [t("expires"), new Date(session.expires).toLocaleString()],
        ]} />
      </Section>

      <Section title={t("screen")} defaultOpen>
        <ScreenFacts />
      </Section>

      <Requests log={log} />
    </section>
  );
}

function Section({ title, defaultOpen, children }: { title: string; defaultOpen?: boolean; children: React.ReactNode }) {
  return (
    <details open={defaultOpen} className="group border-b border-[var(--service-line)] px-4 py-3">
      <summary className="cursor-pointer list-none font-bold text-[var(--service-muted)] [&::-webkit-details-marker]:hidden">
        {title} <span className="group-open:hidden">▸</span><span className="hidden group-open:inline">▾</span>
      </summary>
      <div className="mt-1.5">{children}</div>
    </details>
  );
}

function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[64px_1fr] gap-y-1">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-[var(--service-muted)]">{label}</dt>
          <dd className="min-w-0 break-all">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ScreenFacts() {
  const t = useTranslations("admin.debug");
  const locale = useLocale();
  const theme = useTheme();
  const pathname = usePathname();
  const [size, setSize] = useState(() => [window.innerWidth, window.innerHeight]);

  useEffect(() => {
    const onResize = () => setSize([window.innerWidth, window.innerHeight]);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <Facts rows={[
      [t("path"), <span key="path" className="font-mono">{pathname}{window.location.search}</span>],
      [t("size"), `${size[0]} × ${size[1]} · ${theme} · ${locale}`],
    ]} />
  );
}

function Requests({ log }: { log: ApiLogEntry[] }) {
  const t = useTranslations("admin.debug");
  const [failedOnly, setFailedOnly] = useState(true);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const shown = failedOnly ? log.filter(isFailure) : log;

  const copy = async (entry: ApiLogEntry) => {
    await navigator.clipboard.writeText(`${entry.method} ${entry.url} → ${entry.status}\n${entry.error ?? ""}`);
    setCopiedId(entry.id);
  };

  return (
    <div className="px-4 py-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="font-bold text-[var(--service-muted)]">{t("requests")}</p>
        <label className="flex items-center gap-1.5 text-[var(--service-muted)]">
          <input type="checkbox" checked={failedOnly} onChange={e => setFailedOnly(e.target.checked)} />
          {t("failedOnly")}
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="text-[var(--service-muted)]">{failedOnly ? t("emptyFailed") : t("empty")}</p>
      ) : (
        <ul className="space-y-2 font-mono">
          {shown.map(entry => (
            <li key={entry.id}>
              <div className="flex gap-2">
                <span className={cn("w-[30px] shrink-0", isFailure(entry) ? "text-[var(--service-error)]" : "text-[var(--service-muted)]")}>
                  {entry.status || "—"}
                </span>
                <span className="min-w-0 flex-1 truncate" title={entry.url}>{entry.method} {entry.url}</span>
                <span className="shrink-0 text-[var(--service-muted)]">{entry.ms}ms</span>
              </div>
              <div className="ml-[38px]">
                {entry.error && <p className="whitespace-pre-wrap break-all text-[var(--service-error)]">{entry.error}</p>}
                <p className="text-[var(--service-muted)]">
                  {clock(entry.at)}
                  {entry.error && (
                    <> · <button type="button" onClick={() => copy(entry)} className="service-button-quiet underline">
                      {copiedId === entry.id ? t("copied") : t("copy")}
                    </button></>
                  )}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {log.length > 0 && (
        <button type="button" onClick={clearApiLog} className="mt-3 rounded-lg px-2.5 py-1 text-[11px] font-bold">
          {t("clear")}
        </button>
      )}
    </div>
  );
}
