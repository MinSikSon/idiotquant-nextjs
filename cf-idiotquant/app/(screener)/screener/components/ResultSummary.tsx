"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { STRATEGY_HEX, STRATEGY_PRESETS_CLIENT } from "@/lib/constants/strategies";
import { scanRoePercent } from "@/lib/utils/scanFinancials";

/* 표 위 요약 — 147행을 스크롤하기 전에 "이 결과가 대체로 어떤 모양인지"를 먼저 준다. */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Item = Record<string, any>;
const num = (v: unknown) => { const n = Number(v); return isNaN(n) ? 0 : n; };
const roeOf = scanRoePercent;
// 95분위 — 축 상한용. 최댓값을 쓰면 이상치 하나가 나머지를 전부 원점으로 밀어붙인다.
const p95 = (xs: number[]) => {
  const v = xs.filter(x => x > 0).sort((a, b) => a - b);
  return v.length ? v[Math.min(v.length - 1, Math.floor(v.length * 0.95))] : 0;
};

const CARD = "border-b border-neutral-200 dark:border-border-subtle-dark py-4";
// 축 눈금 — 예전에는 neutral-300 이라 배경과 거의 구분되지 않았다. 축을 읽으라고 둔 글자다.
const AXIS = "text-xs font-mono tabular-nums text-neutral-500 dark:text-neutral-400";

export function ResultSummary({ list }: { list: Item[] }) {
  const t = useTranslations("screener.summary");
  if (list.length === 0) return null;

  // 분포(업종·전략)는 묶기 버튼 위 '결과 분포' 카드가 맡는다 — 같은 목록을 두 군데서
  // 세면 어느 쪽을 읽어야 할지 알 수 없다. 여기 남는 건 산점도 하나뿐이고,
  // 점 색의 범례는 그 카드의 전략 띠가 겸한다(같은 STRATEGY_HEX 를 쓴다).
  // 산점도 — 축 상한을 데이터에서 뽑는다. 고정 범위(PBR 1.0 / ROE 20%)를 쓰면 저평가
  //    모집단이 전부 좌하단 구석에 뭉쳐 아무것도 구분되지 않는다. 이상치 하나가 축을 잡아먹지
  //    않게 상한은 95분위로 잡고, 그보다 큰 값은 가장자리로 클램프한다.
  const scatter = list.filter(i => num(i.pbr) > 0);
  const xMax = Math.max(p95(scatter.map(i => num(i.pbr))), 0.1);
  const yMax = Math.max(p95(scatter.map(i => roeOf(i))), 1);
  // 점 크기는 일정하게 둔다. 예전에는 저평가 점수로 키웠는데, 등급 기준이 모호해 화면에서
  // 감춘 이상 "왜 이 점이 큰가"를 설명할 수 없는 채로 눈길만 끄는 셈이었다.
  const dots = scatter.map(i => {
    const strategy = STRATEGY_PRESETS_CLIENT.find(p => p.clientFilter?.(i))?.id ?? i.strategies?.[0];
    return {
      ticker: i.ticker,
      name: i.name,
      pbr: num(i.pbr),
      roe: roeOf(i),
      x: Math.min(num(i.pbr) / xMax, 1) * 100,
      y: Math.min(Math.max(roeOf(i), 0) / yMax, 1) * 100,
      size: 9,
      color: (strategy && STRATEGY_HEX[strategy]) || "#a3a3a3",
    };
  });

  return (
    <div className="mb-4">

      <div className={CARD}>
        <div className="flex items-baseline justify-between gap-2 mb-2.5">
          <p className="text-base font-semibold text-neutral-800 dark:text-neutral-100">{t("title")}</p>
          <span className="text-xs text-neutral-500 dark:text-neutral-400 shrink-0">{t("colorLegend")}</span>
        </div>

        <div className="flex gap-1.5">
          {/* 세로축 눈금 — 위가 큰 값. 축 이름(ROE)을 값 옆에 붙여 두면 무엇을 재는 축인지
              범례를 찾지 않아도 안다. */}
          <div className="w-[64px] shrink-0 h-[180px] flex flex-col justify-between items-end">
            {/* 눈금 글자의 가운데가 그 값의 높이에 오도록 위아래 끝만 반 칸씩 당긴다 */}
            <span className={cn(AXIS, "-translate-y-1/2")}>ROE {yMax.toFixed(0)}%</span>
            <span className={AXIS}>{(yMax / 2).toFixed(0)}%</span>
            <span className={cn(AXIS, "translate-y-1/2")}>0%</span>
          </div>

          <div className="relative flex-1 h-[180px] border-l border-b border-neutral-200 dark:border-border-subtle-dark">
            {[25, 50, 75].map(v => (
              <div key={`h${v}`} className="absolute inset-x-0 border-t border-neutral-200/60 dark:border-border-subtle-dark" style={{ bottom: `${v}%` }} />
            ))}
            {/* 세로 격자 — 가로축 눈금(0 · 중간 · 최대)을 눈으로 따라가게 해 준다 */}
            {[25, 50, 75].map(v => (
              <div key={`v${v}`} className="absolute inset-y-0 border-l border-neutral-200/60 dark:border-border-subtle-dark" style={{ left: `${v}%` }} />
            ))}
            {/* 색 = 전략. 위 '결과 분포' 카드의 전략 띠가 같은 색을 쓰므로 그게 곧 범례다. */}
            {dots.map(d => (
              <span
                key={d.ticker}
                title={`${d.name} · PBR ${d.pbr.toFixed(2)} · ROE ${d.roe.toFixed(1)}%`}
                className="absolute rounded-full opacity-75 -translate-x-1/2 translate-y-1/2 ring-[1.5px] ring-white dark:ring-surface-dark-card"
                style={{ left: `${d.x}%`, bottom: `${d.y}%`, width: d.size, height: d.size, background: d.color }}
              />
            ))}
          </div>
        </div>

        {/* 가로축 눈금 — 왼쪽 여백은 세로축 눈금 칸과 같은 폭이라 0 이 축 시작점에 선다 */}
        <div className="flex gap-1.5 mt-1">
          <span className="w-[64px] shrink-0" />
          <div className="flex-1 flex justify-between">
            <span className={AXIS}>PBR 0</span>
            <span className={AXIS}>{(xMax / 2).toFixed(2)}</span>
            <span className={AXIS}>{xMax.toFixed(2)}</span>
          </div>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400 break-keep">
          {t.rich("axisNote", { b: chunks => <span className="font-bold text-brand-ink">{chunks}</span> })}
        </p>
      </div>

    </div>
  );
}

/* 지표 설명 스트립 — 첫 방문자는 펼친 채로 시작하고, 한 번 닫으면 기억한다. */
const TERMS = [
  { term: "ncavTerm", rule: "≥ 1.0", desc: "ncavDesc" },
  { term: "PBR", rule: "< 0.5", desc: "pbrDesc" },
  { term: "ROE", rule: "≥ 8%", desc: "roeDesc" },
] as const;

export function TermStrip() {
  const text = useTranslations("screener.summary");
  const [open, setOpen] = useState(() =>
    typeof window === "undefined" ? true : localStorage.getItem("screener:guide") !== "0"
  );
  const toggle = () => {
    setOpen(v => {
      localStorage.setItem("screener:guide", v ? "0" : "1");
      return !v;
    });
  };

  return (
    <div className="mb-4 border-b border-neutral-200 dark:border-border-subtle-dark">
      <button type="button" onClick={toggle} aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-base font-semibold text-neutral-800 dark:text-neutral-100">
        {text("termsTitle")}
        <ChevronDown size={16} aria-hidden="true" className={open ? "rotate-180" : undefined} />
      </button>
      {open && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 pt-2">
          {TERMS.map(t => (
            <div key={t.term} className="min-w-0">
              <div className="flex items-center gap-1.5 mb-1.5">
                <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{t.term === "ncavTerm" ? text(t.term) : t.term}</span>
                <span className="px-1.5 py-0.5 rounded bg-brand-ink/10 text-brand-ink text-xs font-mono font-semibold">{t.rule}</span>
              </div>
              <p className="text-sm leading-relaxed text-neutral-500 dark:text-neutral-400 break-keep">{text(t.desc)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
