import { useTranslations } from "next-intl";
import styles from "../analyze.module.css";

const priority = { "위험": 0, "주의": 1, "—": 2, "양호": 3 } as const; // i18n-ignore 위험 판정 코드
type RiskStatus = keyof typeof priority;

export function riskPriority(first: { status: RiskStatus }, second: { status: RiskStatus }) {
  return priority[first.status] - priority[second.status];
}

export function RiskOverview({ title, criteria, overall, overallLabel, notice }: {
  title: string;
  criteria: readonly { status: RiskStatus }[];
  overall: RiskStatus;
  overallLabel: string;
  notice?: string;
}) {
  const t = useTranslations("risk");
  const counts = [0, 0, 0, 0];
  for (const { status } of criteria) counts[priority[status]] += 1;

  return (
    <div>
      <div className={styles.compactRiskHeading}>
        <h3 className={styles.conclusionEyebrow}>{title}</h3>
        <span className={styles.riskStamp} data-status={overall}>
          {t("overallStatus", { status: overallLabel })}
        </span>
      </div>
      <div className={styles.compactRiskSummary}>
        <span>{t("criteriaCounts", { danger: counts[0], caution: counts[1], missing: counts[2] })}</span>
        {notice && <details>
          <summary>{t("criteria")}</summary>
          <p className={styles.riskIntro}>{notice}</p>
        </details>}
      </div>
    </div>
  );
}


export function RiskTileSummary({ criteria, status, statusLabel }: {
  criteria: readonly { label: string; status: RiskStatus }[];
  status: RiskStatus;
  statusLabel: (status: RiskStatus) => string;
}) {
  return (
    <span className={styles.a1RiskSummary}>
      <b className={styles.tileValue}>{statusLabel(status)}</b>
      <span>{[...criteria].sort(riskPriority).slice(0, 3).map(criterion => (
        <span key={criterion.label}><span>{criterion.label}</span><b>{statusLabel(criterion.status)}</b></span>
      ))}</span>
    </span>
  );
}
