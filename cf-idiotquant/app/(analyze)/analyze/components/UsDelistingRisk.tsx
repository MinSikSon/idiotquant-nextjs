"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { LockedAnalysisValue } from "@/components/locked-analysis-value";
import styles from "../analyze.module.css";
import { RiskOverview, RiskTileSummary, riskPriority } from "./RiskOverview";
import { ChevronDown } from "lucide-react";

type Status = "위험" | "주의" | "양호" | "—"; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역

interface Criterion {
  label: string;
  value: string;
  status: Status;
  note: string;
  law: string;
}

interface OpYear {
  year: string;
  op: number;
  rev: number;
}

interface SuspicionFlag {
  label: string;
  desc: string;
}

function findVal(arr: any[], concepts: string[]): number | null {
  if (!arr?.length) return null;
  for (const c of concepts) {
    const item = arr.find((i: any) => i.concept === c || i.concept === `us-gaap_${c}`);
    if (item?.value != null) {
      const n = Number(item.value);
      return isNaN(n) ? null : n;
    }
  }
  return null;
}

function fmtUSD(v: number | null): string {
  if (v === null) return "—";
  const abs = Math.abs(v);
  const s = v < 0 ? "-" : "+";
  if (abs >= 1e12) return `${s}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9)  return `${s}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6)  return `${s}$${(abs / 1e6).toFixed(1)}M`;
  return `${s}$${Math.round(abs).toLocaleString()}`;
}

function fmtUSDPlain(v: number | null): string {
  if (v === null) return "—";
  const abs = Math.abs(v);
  const s = v < 0 ? "-" : "";
  if (abs >= 1e12) return `${s}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9)  return `${s}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6)  return `${s}$${(abs / 1e6).toFixed(1)}M`;
  return `${s}$${Math.round(abs).toLocaleString()}`;
}

const STATUS_COLOR: Record<Status, string> = {
  "위험": "text-[var(--service-error)]", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
  "주의": "text-[var(--service-accent-ink)]", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
  "양호": "text-[var(--service-ink)]", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
  "—":    "text-[var(--service-muted)]",
};

const OVERALL_CONFIG = {
  "위험": { // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    sub: "usDangerSummary",
  },
  "주의": { // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    sub: "usCautionSummary",
  },
  "양호": { // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    sub: "usOkSummary",
  },
} as const;

function OpBar({ val, max }: { val: number; max: number }) {
  const pct = max > 0 ? Math.min(Math.abs(val) / max, 1) * 100 : 0;
  const isPos = val >= 0;
  return (
    <div className="h-2.5 min-w-0 overflow-hidden rounded-full bg-[var(--service-soft)]">
      <div
        className={cn("h-full rounded-full transition-all",
          isPos ? "bg-[var(--service-action)]" : "bg-[var(--service-error)]"
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

interface Props {
  showHistory: boolean;
  finnhubData: any;
  usDetail: any;
  /** 참고 결과라는 안내. 결론 제목 바로 밑에 붙인다. */
  notice?: string;
  /** 위젯에 넣을 종합 판정 한 단어만 낸다. */
  summary?: boolean;
  compact?: boolean;
}

export function UsDelistingRisk({ finnhubData, usDetail, showHistory, notice, summary, compact }: Props) {
  const t = useTranslations("risk");
  const statusLabel = (status: "위험" | "주의" | "양호" | "—") => // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    t(({ "위험": "danger", "주의": "caution", "양호": "ok", "—": "noData" } as const)[status]); // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
  const result = useMemo(() => {
    const allReports: any[] = finnhubData?.annualData ?? finnhubData?.data ?? [];
    const annuals = allReports
      .filter((r: any) => /^(10-K|20-F|40-F)(\/A)?$/.test(r.form ?? ""))
      .sort((a: any, b: any) => (b.year ?? 0) - (a.year ?? 0))
      .slice(0, 5);

    if (annuals.length === 0) return null;

    const latest = annuals[0];
    const bs = finnhubData?.data?.[0]?.report?.bs ?? [];
    const ic = latest.report?.ic ?? [];
    const cf = latest.report?.cf ?? [];

    const equity = findVal(bs, [
      "StockholdersEquity",
      "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest",
    ]);
    const currentAssets = findVal(bs, ["AssetsCurrent"]);
    const currentLiab   = findVal(bs, ["LiabilitiesCurrent"]);

    const revenue   = findVal(ic, [
      "RevenueFromContractWithCustomerExcludingAssessedTax",
      "Revenues",
      "SalesRevenueNet",
    ]);
    const opIncome  = findVal(ic, ["OperatingIncomeLoss"]);
    const netIncome = findVal(ic, ["NetIncomeLoss"]);
    const cfo       = findVal(cf, ["NetCashProvidedByUsedInOperatingActivities"]);

    const price = Number(usDetail?.output?.last ?? 0);

    const criteria: Criterion[] = [];

    // 1. 주가
    if (price > 0) {
      criteria.push({
        label: t("price"),
        value: `$${price.toFixed(2)}`,
        status: price < 1 ? "위험" : price < 5 ? "주의" : "양호", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
        note: price < 1
          ? t("lowPrice")
          : price < 5
          ? t("watchPrice")
          : t("normalPrice"),
        law: "NASDAQ Rule 5550(a)(2) / NYSE §802.01C",
      });
    }

    // 2. 주주자본
    if (equity !== null) {
      criteria.push({
        label: t("shareholderEquity"),
        value: fmtUSDPlain(equity),
        status: equity < 0 ? "위험" : equity < 2_500_000 ? "주의" : "양호", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
        note: equity < 0
          ? t("negativeEquity")
          : equity < 2_500_000
          ? t("lowEquity")
          : t("ok"),
        law: "NASDAQ Rule 5550(b)(1)",
      });
    }

    // 3. 유동비율
    if (currentAssets !== null && currentLiab !== null && currentLiab > 0) {
      const ratio = currentAssets / currentLiab;
      criteria.push({
        label: t("currentRatio"),
        value: `${ratio.toFixed(2)}x`,
        status: ratio < 1 ? "위험" : ratio < 1.5 ? "주의" : "양호", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
        note: ratio < 1
          ? t("shortfall")
          : ratio < 1.5
          ? t("lowLiquidity")
          : t("adequateLiquidity"),
        law: "참고지표", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
      });
    }

    // 4. 영업현금흐름
    if (cfo !== null) {
      criteria.push({
        label: t("operatingCash"),
        value: fmtUSDPlain(cfo),
        status: cfo < 0 ? "주의" : "양호", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
        note: cfo < 0
          ? t("cashOutflow")
          : t("cashGeneration"),
        law: "참고지표", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
      });
    }

    // 5. 당기순이익
    if (netIncome !== null) {
      criteria.push({
        label: t("netIncome"),
        value: fmtUSDPlain(netIncome),
        status: netIncome < 0 ? "주의" : "양호", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
        note: netIncome < 0 ? t("usNetLoss") : t("usNetProfit"),
        law: "참고지표", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
      });
    }

    // ── 영업이익 연간 추이 ───────────────────────────────────────────
    const opYears: OpYear[] = annuals.map((r: any) => {
      const ric = r.report?.ic ?? [];
      return {
        year: String(r.year ?? "?"),
        op:  findVal(ric, ["OperatingIncomeLoss"]) ?? 0,
        rev: findVal(ric, [
          "RevenueFromContractWithCustomerExcludingAssessedTax",
          "Revenues",
          "SalesRevenueNet",
        ]) ?? 0,
      };
    });

    let consLossCount = 0;
    for (const y of opYears) {
      if (y.op < 0) consLossCount++;
      else break;
    }

    let prevLossCount = 0;
    for (let i = 1; i < opYears.length; i++) {
      if (opYears[i].op < 0) prevLossCount++;
      else break;
    }

    const curOp  = opYears[0];
    const prevOp = opYears[1] ?? null;
    const isAvoidancePattern = (curOp?.op ?? 0) > 0 && prevLossCount >= 2;

    const flags: SuspicionFlag[] = [];
    if (isAvoidancePattern && curOp) {
      if (curOp.rev > 0 && (curOp.op / curOp.rev) * 100 < 0.5)
        flags.push({
          label: t("thinMargin"),
          desc: t("thinMarginUs", { margin: ((curOp.op / curOp.rev) * 100).toFixed(2) }),
        });
      if (prevOp && prevOp.rev > 0 && curOp.rev < prevOp.rev)
        flags.push({
          label: t("revenueDownProfit"),
          desc: t("revenueDownProfitUs"),
        });
    }

    const dangerCount  = criteria.filter(c => c.status === "위험").length; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    const cautionCount = criteria.filter(c => c.status === "주의").length; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    const overallGrade: Status =
      dangerCount >= 1 || consLossCount >= 3 ? "위험" // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
      : cautionCount >= 2 || consLossCount >= 2 ? "주의" // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
      : "양호"; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역

    return { criteria, opYears, consLossCount, isAvoidancePattern, flags, overallGrade };
  }, [finnhubData, usDetail, t]);

  if (summary) return result ? <RiskTileSummary criteria={result.criteria} status={result.overallGrade} statusLabel={statusLabel} /> : statusLabel("—");
  if (!result) {
    return (
      <div className={styles.riskCard}>
        <p className={styles.riskNote}>{t("riskDataMissing")}</p>
      </div>
    );
  }

  const { criteria, opYears, consLossCount, isAvoidancePattern, flags, overallGrade } = result;
  const maxAbsOp = Math.max(...opYears.map(y => Math.abs(y.op)), 1);
  const cfg = OVERALL_CONFIG[overallGrade as Exclude<Status, "—">] ?? OVERALL_CONFIG["양호"]; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
  const visibleCriteria = [...criteria];
  if (compact) {
    for (const key of ["price", "shareholderEquity", "currentRatio", "operatingCash", "netIncome"] as const) {
      const label = t(key);
      if (!criteria.some(criterion => criterion.label === label)) {
        visibleCriteria.push({ label, value: "—", status: "—", note: "", law: "" });
      }
    }
    visibleCriteria.sort(riskPriority);
  }

  return (
    <div data-share-risk data-share-overall={overallGrade} className={cn(styles.riskCard, compact && styles.compactRisk)}>
      {compact ? <RiskOverview title={t("usTitle")} criteria={visibleCriteria} overall={overallGrade} overallLabel={statusLabel(overallGrade)} notice={notice} /> : <div className={styles.riskHeader}>
        <div>
          <p className={styles.conclusionEyebrow}>{t("usTitle")}</p>
          <h3 className={styles.riskHeadline}>{t(cfg.sub)}</h3>
          {notice && <p className={styles.riskIntro}>{notice}</p>}
        </div>
        <span className={styles.riskStamp} data-status={overallGrade}>{statusLabel(overallGrade)}</span>
      </div>}

      <div className={styles.riskBody}>
        <div>
          {visibleCriteria.map(c => {
            const hasLaw = Boolean(c.law) && c.law !== "참고지표"; // i18n-ignore 상태·근거 코드값
            if (compact) {
              const hasDetails = Boolean(c.note) || hasLaw;
              const Row = hasDetails ? "details" : "div";
              const RowBody = hasDetails ? "summary" : "div";
              return (
                <Row key={c.label} data-share-risk-row data-share-label={c.label} data-share-status={c.status} data-share-value={c.value} data-share-note={c.note} data-share-law={c.law} className={cn("group", styles.riskRow)}>
                  <RowBody className={cn("flex min-h-9 items-center gap-2 py-1 text-sm", hasDetails && "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
                    <i aria-hidden="true" className={styles.riskDot} data-status={c.status} />
                    <span className="mr-auto min-w-0">{c.label}</span>
                    {c.value !== "—" && <b className={cn("tabular-nums", STATUS_COLOR[c.status])}>{c.value}</b>}
                    <b className={cn("whitespace-nowrap text-xs", STATUS_COLOR[c.status])}>{statusLabel(c.status)}</b>
                    {hasDetails && <ChevronDown size={14} aria-hidden="true" className="shrink-0 group-open:rotate-180" />}
                  </RowBody>
                  {hasDetails && <div className={cn(styles.riskIntro, "pb-2 pl-5")}>
                    {c.note && <p>{c.note}</p>}
                    {hasLaw && <p>{c.law}</p>}
                  </div>}
                </Row>
              );
            }
            return (
              <div key={c.label} data-share-risk-row data-share-label={c.label} data-share-status={c.status} data-share-value={c.value} data-share-note={c.note} data-share-law={c.law} className={cn("break-keep py-2", styles.riskRow)}>

                <div className="flex-1 min-w-0">
                  <div className={cn(styles.riskCheck, "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]")}>
                    <span className="inline-flex min-w-0 items-center gap-2.5 text-[0.875rem]"><i aria-hidden="true" className={styles.riskDot} data-status={c.status} />{c.label}</span>
                  <span className={cn("shrink-0 whitespace-nowrap text-[0.8125rem] font-extrabold", STATUS_COLOR[c.status])}>{statusLabel(c.status)}</span>
                    <span className={cn("col-span-2 min-w-0 break-words text-[0.9375rem] font-extrabold tabular-nums sm:col-span-1", STATUS_COLOR[c.status])}>{c.value}</span>
                  </div>
                  <p className="mt-0.5 pl-6 text-[0.8125rem] leading-relaxed text-[var(--service-muted)]">{c.note}</p>
                  {hasLaw && (
                    <details className="group mt-1 pl-6 text-[0.8125rem] leading-relaxed text-[var(--service-muted)]"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-medium [&::-webkit-details-marker]:hidden">{t("criteria")}<ChevronDown size={15} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" /></summary><p className="mt-2 break-words">{c.law}</p></details>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* 영업이익 연간 바 차트 */}
        {opYears.length > 0 && (
          <div className={styles.riskHistory}>
            <p className={cn(styles.conclusionEyebrow, "mb-2")}>{t("usAnnualOperating")}</p>
            <div className="space-y-2">
              {opYears.map((y, i) => (
                <div key={y.year} className={cn(styles.riskYear, "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 sm:grid-cols-[3rem_minmax(0,1fr)_auto]")}>
                  <span className="whitespace-nowrap text-sm tabular-nums text-[var(--service-muted)]">{y.year}</span>
                  <span className={cn(
                    "text-right text-sm font-extrabold tabular-nums whitespace-nowrap sm:order-3",
                    (showHistory || i === 0) && (y.op >= 0 ? "text-[var(--service-ink)]" : "text-[var(--service-error)]"),
                  )}>
                    {!showHistory && i > 0 ? <LockedAnalysisValue /> : fmtUSD(y.op)}
                  </span>
                  <div className="col-span-2 min-w-0 sm:order-2 sm:col-span-1">
                    {showHistory || i === 0
                      ? <OpBar val={y.op} max={showHistory ? maxAbsOp : Math.abs(y.op)} />
                      : <div aria-hidden="true" className="h-2.5 w-1/2 rounded-full bg-[var(--service-muted)] blur-[3px]" />}
                  </div>
                </div>
              ))}
            </div>
            {consLossCount > 0 && (
              <p className={cn(styles.riskNote, "font-bold text-[var(--service-accent-ink)]")}>
                {t.rich("usLossYears", { count: () => showHistory ? consLossCount : <LockedAnalysisValue /> })}
              </p>
            )}
          </div>
        )}

        {/* 흑자전환 의심 패턴 */}
        {isAvoidancePattern && (
          <div className={styles.riskAlert}>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="font-bold text-[var(--service-accent-ink)]">{t("returnedToProfit")}</span>
            </div>
            <p className="mb-2">
              {t.rich("usReturnedToProfitDetail", { count: () => showHistory ? opYears.length - 1 : <LockedAnalysisValue /> })}
            </p>
            {flags.map(f => (
              <div key={f.label} className="flex items-start gap-1.5 mt-1">
                <span className="mt-0.5 shrink-0 font-bold text-[var(--service-accent-ink)]">•</span>
                <p>
                  <span className="font-bold">{f.label}</span> — {f.desc}
                </p>
              </div>
            ))}
            {flags.length === 0 && (
              <p>{t("noMoreSignals")}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
