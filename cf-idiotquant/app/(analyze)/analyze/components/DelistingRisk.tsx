"use client";

import { useLocale, useTranslations } from "next-intl";
import { annualKrIncomeRows, latestFirst } from "@/lib/utils/financialPeriods";

import { useCallback, useMemo, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LockedAnalysisValue } from "@/components/locked-analysis-value";
import { ChevronDown } from "lucide-react";
import { fmtJoEok } from "@/lib/utils/financeCalc";
import styles from "../analyze.module.css";
import { RiskOverview, RiskTileSummary, riskPriority } from "./RiskOverview";

interface DelistingRiskProps {
  showHistory: boolean;
  kiBS: any;
  kiIS: any;
  /** 참고 결과라는 안내. 결론 제목 바로 밑에 붙인다. */
  notice?: string;
  /** 위젯에 넣을 종합 판정 한 단어만 낸다. */
  summary?: boolean;
  compact?: boolean;
}

type CriterionStatus = "위험" | "주의" | "양호" | "—"; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역

interface Criterion {
  label: string;
  value: string;
  status: CriterionStatus;
  note: string;
  law: string;
}

// ── 연도별 영업이익 요약 ─────────────────────────────────────────────
interface OpYear {
  year: string;   // "YYYY"
  op: number;     // 영업이익 (억원)
  rev: number;    // 매출액 (억원)
  sgna: number;   // 판관비 (억원)
  nonOpInc: number; // 영업외수익 (억원)
}

// ── 의심 신호 ────────────────────────────────────────────────────────
interface SuspicionFlag {
  label: string;
  desc: ReactNode;
}

const STATUS_COLOR: Record<CriterionStatus, string> = {
  "위험": "text-[var(--service-error)]", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
  "주의": "text-[var(--service-accent-ink)]", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
  "양호": "text-[var(--service-ink)]", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
  "—":    "text-[var(--service-muted)]",
};

const OVERALL_CONFIG = {
  "위험": { // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    sub: "dangerSummary",
  },
  "주의": { // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    sub: "cautionSummary",
  },
  "양호": { // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    sub: "okSummary",
  },
} as const;

// ── 영업이익 추이 바 (최대 절대값 기준 정규화) ───────────────────────
function OpBar({ val, max }: { val: number; max: number }) {
  const pct = max > 0 ? Math.min(Math.abs(val) / max, 1) * 100 : 0;
  const isPos = val >= 0;
  return (
    <div className="h-2.5 min-w-0 overflow-hidden rounded-full bg-[var(--service-soft)]">
      <div
        className={cn("h-full rounded-full transition-all", isPos ? "bg-[var(--service-action)]" : "bg-[var(--service-error)]")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function DelistingRisk({ kiBS, kiIS, showHistory, notice, summary, compact }: DelistingRiskProps) {
  const t = useTranslations("risk");
  const locale = useLocale();
  const statusLabel = (status: "위험" | "주의" | "양호" | "—") => // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    t(({ "위험": "danger", "주의": "caution", "양호": "ok", "—": "noData" } as const)[status]); // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
  const formatCurrency = useMemo(() => new Intl.NumberFormat(locale, {
    style: "currency", currency: "KRW", currencyDisplay: "narrowSymbol", notation: "compact", maximumFractionDigits: 2,
  }), [locale]);
  const formatEok = useCallback((value: number) => locale === "ko" ? fmtJoEok(value) : formatCurrency.format(value * 100_000_000), [formatCurrency, locale]);
  const result = useMemo(() => {
    const bs = latestFirst<any>(kiBS?.output)[0];
    const rawPeriods: any[] = annualKrIncomeRows<any>(kiIS);
    if (!bs || rawPeriods.length === 0) return null;

    // ── IS: 최신순 정렬 ───────────────────────────────────────────────
    const periods = [...rawPeriods].sort((a, b) =>
      String(b.stac_yymm ?? "").localeCompare(String(a.stac_yymm ?? ""))
    );
    const is_ = periods[0];

    const cpfn      = Number(bs.cpfn       ?? 0);
    const totalCptl = Number(bs.total_cptl ?? 0);
    const cras      = Number(bs.cras       ?? 0);
    const flowLblt  = Number(bs.flow_lblt  ?? 0);

    const saleAccount = Number(is_.sale_account ?? 0);
    const bsopPrti    = Number(is_.bsop_prti    ?? 0);
    const thtrNtin    = Number(is_.thtr_ntin    ?? 0);

    const fmt = (v: number) => `${v >= 0 ? "+" : "-"}${formatEok(Math.abs(v))}`;

    const criteria: Criterion[] = [];

    // ── 1. 자본잠식률 ────────────────────────────────────────────────
    if (cpfn > 0) {
      const rate = ((cpfn - totalCptl) / cpfn) * 100;
      let status: CriterionStatus;
      let note: string;
      if (totalCptl <= 0) {
        status = "위험"; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
        note = t("capitalComplete");
      } else if (rate >= 50) {
        status = "위험"; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
        note = t("capitalHigh");
      } else if (rate > 0) {
        status = "주의"; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
        note = t("capitalModerate");
      } else {
        status = "양호"; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
        note = "";
      }
      criteria.push({ label: t("capitalImpairment"), value: `${rate.toFixed(1)}%`, status, note, law: t("bothMarkets") });
    } else {
      criteria.push({ label: t("capitalImpairment"), value: "—", status: "—", note: t("capitalMissing"), law: t("bothMarkets") });
    }

    // ── 2. 영업이익 (최신 1개년) ─────────────────────────────────────
    criteria.push({
      label: t("operatingIncome"),
      value: fmt(bsopPrti),
      status: bsopPrti >= 0 ? "양호" : "주의", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
      note: bsopPrti < 0 ? t("operatingLossRule") : "",
      law: t("kospiRule"),
    });

    // ── 3. 당기순이익 ────────────────────────────────────────────────
    criteria.push({
      label: t("netIncome"),
      value: fmt(thtrNtin),
      status: thtrNtin >= 0 ? "양호" : "주의", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
      note: thtrNtin < 0 ? t("netLossWarning") : "",
      law: "참고지표", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    });

    // ── 4. 매출액 ────────────────────────────────────────────────────
    {
      let status: CriterionStatus;
      let note: string;
      if (saleAccount <= 0) {
        status = "—"; note = "";
      } else if (saleAccount < 50) {
        status = "위험"; note = t("revenueRisk"); // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
      } else if (saleAccount < 100) {
        status = "주의"; note = t("revenueWatch"); // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
      } else {
        status = "양호"; note = ""; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
      }
      criteria.push({ label: t("revenue"), value: saleAccount > 0 ? formatEok(saleAccount) : "—", status, note, law: t("bothMarkets") });
    }

    // ── 5. 유동비율 ─────────────────────────────────────────────────
    if (flowLblt > 0) {
      const ratio = (cras / flowLblt) * 100;
      criteria.push({
        label: t("currentRatio"),
        value: `${ratio.toFixed(0)}%`,
        status: ratio < 100 ? "주의" : "양호", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
        note: ratio < 100 ? t("liquidityWarning") : "",
        law: "참고지표", // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
      });
    } else {
      criteria.push({ label: t("currentRatio"), value: "—", status: "—", note: t("noCurrentLiabilities"), law: "참고지표" }); // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    }

    // ── 영업이익 연속 이력 + 관리종목 회피 의심 분석 ────────────────
    const opYears: OpYear[] = periods.slice(0, 5).map(p => ({
      year: String(p.stac_yymm ?? "").slice(0, 4),
      op:      Number(p.bsop_prti    ?? 0),
      rev:     Number(p.sale_account ?? 0),
      sgna:    Number(p.sell_mang    ?? 0),
      nonOpInc: Number(p.bsop_non_ernn ?? 0),
    }));

    // 최신연도 기준 직전 N년 연속 손실 카운트
    let prevLossCount = 0;
    for (let i = 1; i < opYears.length; i++) {
      if (opYears[i].op < 0) prevLossCount++;
      else break;
    }

    const curOp  = opYears[0];
    const prevOp = opYears[1] ?? null;

    // 관리종목 회피 의심 패턴: 직전 3년 이상 손실 + 현재년 흑자전환
    const isAvoidancePattern = curOp.op > 0 && prevLossCount >= 3;

    // 의심 신호 목록
    const flags: SuspicionFlag[] = [];

    if (isAvoidancePattern) {
      // ① 마진이 극미 (영업이익률 < 0.5%)
      if (curOp.rev > 0 && (curOp.op / curOp.rev) * 100 < 0.5) {
        flags.push({
          label: t("thinMargin"),
          desc: t("thinMarginDetail", { margin: ((curOp.op / curOp.rev) * 100).toFixed(2) }),
        });
      }

      // ② 판관비 급감 (전년 대비 30%+ 감소)
      if (prevOp && prevOp.sgna > 0 && curOp.sgna > 0) {
        const sgnaDrop = (prevOp.sgna - curOp.sgna) / prevOp.sgna;
        if (sgnaDrop >= 0.30) {
          flags.push({
            label: t("sgaDrop"),
            desc: t.rich("sgaDropDetail", {
              drop: () => showHistory ? `${(sgnaDrop * 100).toFixed(0)}%` : <LockedAnalysisValue />,
              before: () => showHistory ? formatEok(prevOp.sgna) : <LockedAnalysisValue />,
              after: formatEok(curOp.sgna),
            }),
          });
        }
      }

      // ③ 매출 감소 중 흑자전환
      if (prevOp && prevOp.rev > 0 && curOp.rev < prevOp.rev) {
        flags.push({
          label: t("revenueDownProfit"),
          desc: t.rich("revenueDownProfitDetail", {
            before: () => showHistory ? formatEok(prevOp.rev) : <LockedAnalysisValue />,
            after: formatEok(curOp.rev),
          }),
        });
      }

      // ④ 영업외수익이 영업이익보다 큼 (영업이익의 질 낮음)
      if (curOp.nonOpInc > curOp.op && curOp.nonOpInc > 0) {
        flags.push({
          label: t("nonOperatingHigh"),
          desc: t("nonOperatingHighDetail", { nonOperating: formatEok(curOp.nonOpInc), operating: formatEok(curOp.op) }),
        });
      }
    }

    // 연속 손실 상태 요약 (현재년 포함)
    let consLossStatus: "위험" | "주의" | "양호" | "—" = "양호"; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    let consLossCount = 0;
    for (const y of opYears) {
      if (y.op < 0) consLossCount++;
      else break;
    }
    if (consLossCount >= 4) consLossStatus = "위험"; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    else if (consLossCount >= 2 || isAvoidancePattern) consLossStatus = "주의"; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역

    const maxAbsOp = Math.max(...opYears.map(y => Math.abs(y.op)), 1);

    const hasDanger  = criteria.some(c => c.status === "위험"); // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    const hasCaution = criteria.some(c => c.status === "주의") || consLossStatus !== "양호"; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
    const overall: "위험" | "주의" | "양호" = hasDanger ? "위험" : hasCaution ? "주의" : "양호"; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역

    return { criteria, overall, opYears, maxAbsOp, consLossCount, consLossStatus, isAvoidancePattern, flags, prevLossCount };
  }, [kiBS, kiIS, showHistory, formatEok, t]);

  if (!result) return summary ? statusLabel("—") : null;
  if (summary) return <RiskTileSummary criteria={result.criteria} status={result.overall} statusLabel={statusLabel} />;

  const { criteria, overall, opYears, maxAbsOp, consLossCount, consLossStatus, isAvoidancePattern, flags, prevLossCount } = result;
  const cfg = OVERALL_CONFIG[overall];
  const visibleCriteria = compact ? [...criteria].sort(riskPriority) : criteria;

  return (
    <div data-share-risk data-share-overall={overall} className={cn(styles.riskCard, compact && styles.compactRisk)}>
      {compact ? <RiskOverview title={`${t("krTitle")} ${t("krx")}`} criteria={visibleCriteria} overall={overall} overallLabel={statusLabel(overall)} notice={notice} /> : <div className={styles.riskHeader}>
        <div>
          <p className={styles.conclusionEyebrow}>{t("krTitle")} {t("krx")}</p>
          <h3 className={styles.riskHeadline}>{t(cfg.sub)}</h3>
          {notice && <p className={styles.riskIntro}>{notice}</p>}
        </div>
        <span className={styles.riskStamp} data-status={overall}>{statusLabel(overall)}</span>
      </div>}

      <div className={styles.riskBody}>

        {/* 기준 항목 목록 */}
        {visibleCriteria.map(c => {
          const hasLaw = c.law !== "참고지표"; // i18n-ignore 상태·근거 코드값, 화면은 statusLabel 로 번역
          const hasDetails = hasLaw || Boolean(c.note);
          const Row = hasDetails ? "details" : "div";
          const RowBody = hasDetails ? "summary" : "div";
          return (
            <Row key={c.label} data-share-risk-row data-share-label={c.label} data-share-status={c.status} data-share-value={c.value} data-share-note={c.note} data-share-law={c.law} className={cn("group", styles.riskRow)}>
              <RowBody className={cn("flex min-h-11 items-center gap-2.5 py-1", hasDetails && "cursor-pointer list-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current [&::-webkit-details-marker]:hidden")}>
                <i aria-hidden="true" className={styles.riskDot} data-status={c.status} />
                <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                  <span className="mr-auto break-words text-[0.875rem]">{c.label}</span>
                  {c.value !== "—" && <span className={cn("min-w-0 break-words text-[0.9375rem] font-extrabold tabular-nums", STATUS_COLOR[c.status])}>{c.value}</span>}
                  <span className={cn("whitespace-nowrap text-[0.8125rem] font-extrabold", STATUS_COLOR[c.status])}>{statusLabel(c.status)}</span>
                </span>
                {hasDetails && <ChevronDown size={14} aria-hidden="true" className="shrink-0 text-[var(--service-muted)] group-open:rotate-180" />}
              </RowBody>
              {hasDetails && (
                <div className="space-y-1 break-words pb-2 pl-6 text-[0.8125rem] leading-relaxed text-[var(--service-muted)]">
                  {c.note && <p>{c.note}</p>}
                  {hasLaw && <p>{t("criteria")} · {c.law}</p>}
                </div>
              )}
            </Row>
          );
        })}

        {/* ── 영업이익 연속 이력 ────────────────────────────────────── */}
        {opYears.length >= 2 && (
          <div className={styles.riskHistory}>
            {/* 섹션 헤더 */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className={styles.conclusionEyebrow}>{t("annualOperating")}</span>
              <span className={cn("text-[0.8125rem] font-extrabold", STATUS_COLOR[consLossStatus])}>
                {consLossCount >= 1 ? t.rich("lossYears", { count: () => showHistory ? consLossCount : <LockedAnalysisValue /> }) : t("noLossYears")}
              </span>
            </div>

            {/* 연도별 바 */}
            <div className="space-y-2">
              {opYears.map((y, i) => (
                <div key={y.year} className={cn(styles.riskYear, "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 sm:grid-cols-[6rem_minmax(0,1fr)_auto]")}>
                  <span className="flex items-center gap-2 whitespace-nowrap text-sm tabular-nums text-[var(--service-muted)]">
                    {y.year}
                    {i === 0 && <span className="text-[0.75rem]">{t("latest")}</span>}
                  </span>
                  <span className={cn(
                    "text-right text-sm font-extrabold tabular-nums whitespace-nowrap sm:order-3",
                    (showHistory || i === 0) && (y.op >= 0 ? "text-[var(--service-ink)]" : "text-[var(--service-error)]"),
                  )}>
                    {!showHistory && i > 0 ? <LockedAnalysisValue /> : <>{y.op >= 0 ? "+" : "-"}{formatEok(Math.abs(y.op))}</>}
                  </span>
                  <div className="col-span-2 min-w-0 sm:order-2 sm:col-span-1">
                    {showHistory || i === 0
                      ? <OpBar val={y.op} max={showHistory ? maxAbsOp : Math.abs(y.op)} />
                      : <div aria-hidden="true" className="h-2.5 w-1/2 rounded-full bg-[var(--service-muted)] blur-[3px]" />}
                  </div>
                </div>
              ))}
            </div>

            <p className={styles.riskNote}>
              {t("lossRule")}
            </p>
          </div>
        )}

        {/* ── 관리종목 회피 의심 패턴 ───────────────────────────────── */}
        {isAvoidancePattern && (
          <div className={styles.riskAlert}>
            <div className="flex items-start gap-2 mb-2.5">
              <div>
                <span className="font-bold text-[var(--service-accent-ink)]">
                  {t("returnedToProfit")}
                </span>
                <p>
                  {t.rich("returnedToProfitDetail", { count: () => showHistory ? prevLossCount : <LockedAnalysisValue /> })}
                </p>
              </div>
            </div>

            {flags.length > 0 ? (
              <div className="space-y-2 mt-1">
                {flags.map(f => (
                  <div key={f.label} className="flex items-start gap-2 pl-1">
                    <span className="mt-0.5 shrink-0 text-[var(--service-accent-ink)]">•</span>
                    <div>
                      <span className="font-bold text-[var(--service-accent-ink)]">{f.label}: </span>
                      <span>{f.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p>
                {t("noMoreSignals")}
              </p>
            )}

            <p>
              {t("readFilings")}
            </p>
          </div>
        )}

        {/* ── 푸터 ─────────────────────────────────────────────────── */}
        <p className={styles.riskNote}>
          {t("riskSource")}
        </p>
      </div>
    </div>
  );
}
