"use client";


import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import {
    SAFETY_LINE, VALUE_LINE,
    type SolidityPoint, type Quadrant,
} from "@/lib/utils/portfolioSolidity";

const PAD = { l: 7, r: 7, t: 7, b: 7 };
const W = 100 + PAD.l + PAD.r;
const H = 100 + PAD.t + PAD.b;
const px = (v: number) => PAD.l + v;
const py = (v: number) => PAD.t + (100 - v);

export default function SolidityPlane({
    points, value, safety, trapCount, sample = false,
}: {
    points: SolidityPoint[];
    value: number;
    safety: number;
    trapCount: number;
    sample?: boolean;
}) {
    const t = useTranslations("common.solidity");
    const uid = useId();
    const [active, setActive] = useState<SolidityPoint | null>(null);

    const spread = new Map<string, number>();
    const placed = points.map(p => {
        const key = `${p.value}:${p.safety}`;
        const n = spread.get(key) ?? 0;
        spread.set(key, n + 1);
        const ring = Math.floor(n / 6);
        const ang = (n % 6) * (Math.PI / 3) + ring * 0.5;
        const r = n === 0 ? 0 : 1.6 + ring * 1.5;
        return { ...p, cx: px(p.value) + Math.cos(ang) * r, cy: py(p.safety) + Math.sin(ang) * r };
    });

    function nearest(e: React.PointerEvent<SVGRectElement>): SolidityPoint | null {
        const box = e.currentTarget.getBoundingClientRect();
        if (!box.width || !box.height) return null;
        const x = ((e.clientX - box.left) / box.width) * W;
        const y = ((e.clientY - box.top) / box.height) * H;
        let best: (typeof placed)[number] | null = null;
        let bestD = Infinity;
        for (const p of placed) {
            const d = (p.cx - x) ** 2 + (p.cy - y) ** 2;
            if (d < bestD) { bestD = d; best = p; }
        }
        return best && bestD <= 22 ** 2 ? best : null;
    }

    return (
        <div className="px-5 pt-1 pb-3">
            <div className="flex flex-col items-start gap-3 min-[420px]:flex-row">
                <div className="relative shrink-0 w-[9.5rem] sm:w-[11rem]">
                    <svg
                        viewBox={`0 0 ${W} ${H}`}
                        className="w-full h-auto overflow-visible"
                        role="img"
                        aria-label={t("chartLabel", { count: points.length, trap: trapCount })}
                    >
                        <rect
                            x={px(VALUE_LINE)} y={py(SAFETY_LINE)}
                            width={100 - VALUE_LINE} height={SAFETY_LINE}
                            className="fill-rose-500/[0.07] dark:fill-rose-400/[0.09]"
                        />
                        <line x1={px(0)} y1={py(0)} x2={px(100)} y2={py(0)}
                              className="stroke-neutral-300 dark:stroke-[#4a4741]" strokeWidth=".7" />
                        <line x1={px(0)} y1={py(0)} x2={px(0)} y2={py(100)}
                              className="stroke-neutral-300 dark:stroke-[#4a4741]" strokeWidth=".7" />
                        <line x1={px(VALUE_LINE)} y1={py(0)} x2={px(VALUE_LINE)} y2={py(100)}
                              className="stroke-neutral-200 dark:stroke-[#3a3833]" strokeWidth=".6" strokeDasharray="2 2" />
                        <line x1={px(0)} y1={py(SAFETY_LINE)} x2={px(100)} y2={py(SAFETY_LINE)}
                              className="stroke-neutral-200 dark:stroke-[#3a3833]" strokeWidth=".6" strokeDasharray="2 2" />

                        <text x={px(97)} y={py(SAFETY_LINE) - 2.5} textAnchor="end"
                              className="fill-neutral-300 dark:fill-[#57534a] text-[7px] font-semibold">{t("quadrantLabel.solid")}</text>
                        <text x={px(3)} y={py(SAFETY_LINE) - 2.5}
                              className="fill-neutral-300 dark:fill-[#57534a] text-[7px] font-semibold">{t("quadrantLabel.plain")}</text>
                        <text x={px(3)} y={py(3)}
                              className="fill-neutral-300 dark:fill-[#57534a] text-[7px] font-semibold">{t("quadrantLabel.weak")}</text>
                        <text x={px(97)} y={py(3)} textAnchor="end"
                              className="fill-rose-400 dark:fill-rose-500/80 text-[7px] font-semibold">{t("quadrantLabel.trap")}</text>

                        <text x={PAD.l - 2.5} y={py(50)} textAnchor="middle"
                              transform={`rotate(-90 ${PAD.l - 2.5} ${py(50)})`}
                              className="fill-neutral-400 dark:fill-neutral-500 text-[6.5px] font-semibold">
                            {t("yAxis")}
                        </text>

                        {placed.map((p, i) => (
                            <circle
                                key={`${uid}-${p.ticker}-${i}`}
                                cx={p.cx} cy={p.cy} r={active?.ticker === p.ticker ? 3.6 : 2.4}
                                className={cn(
                                    "pointer-events-none motion-safe:transition-all",
                                    p.quadrant === "trap"
                                        ? "fill-rose-500 dark:fill-rose-400"
                                        : p.quadrant === "solid"
                                            ? "fill-brand-ink dark:fill-[#22c55e]"
                                            : "fill-neutral-300 dark:fill-[#57534a]"
                                )}
                            >
                                <title>{`${p.name} · ${t("scores", { value: p.value, safety: p.safety })}`}</title>
                            </circle>
                        ))}

                        <g className="pointer-events-none">
                            <line x1={px(value) - 5} y1={py(safety)} x2={px(value) + 5} y2={py(safety)}
                                  className="stroke-neutral-900 dark:stroke-neutral-100" strokeWidth="1.1" />
                            <line x1={px(value)} y1={py(safety) - 5} x2={px(value)} y2={py(safety) + 5}
                                  className="stroke-neutral-900 dark:stroke-neutral-100" strokeWidth="1.1" />
                            <circle cx={px(value)} cy={py(safety)} r="2.2"
                                    className="fill-white dark:fill-surface-dark-card stroke-neutral-900 dark:stroke-neutral-100"
                                    strokeWidth="1.1" />
                        </g>

                        <rect
                            x="0" y="0" width={W} height={H} fill="transparent"
                            className="cursor-pointer touch-none"
                            onPointerMove={e => { if (e.pointerType === "mouse") setActive(nearest(e)); }}
                            onPointerDown={e => setActive(nearest(e))}
                            onPointerLeave={e => { if (e.pointerType === "mouse") setActive(null); }}
                        />
                    </svg>

                    <div className="flex items-center justify-between mt-0.5 pl-3 text-xs font-semibold text-neutral-400 dark:text-neutral-500">
                        <span>{t("xAxisLow")}</span>
                        <span>{t("xAxisHigh")}</span>
                    </div>
                </div>

                <div className="flex-1 min-w-0 pt-1">
                    {active ? (
                        <div>
                            <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 break-words">
                                {active.name}
                            </p>
                            <p className="text-xs font-mono text-neutral-400 mt-0.5 tabular-nums">
                                {t("scores", { value: active.value, safety: active.safety })}
                            </p>
                            <p className={cn(
                                "text-xs font-semibold mt-1",
                                active.quadrant === "trap"
                                    ? "text-rose-600 dark:text-rose-400"
                                    : "text-neutral-500 dark:text-neutral-400"
                            )}>
                                {t(`quadrantLabel.${active.quadrant}`)} — {t(`quadrantDesc.${active.quadrant}`)}
                            </p>
                        </div>
                    ) : sample ? (
                        <div>
                            <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
                                {t.rich("sampleAxes", { b: chunks => <b className="font-semibold text-brand-ink dark:text-brand-ink">{chunks}</b> })}
                            </p>
                            <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400 mt-1.5">
                                {t.rich("sampleTrap", { b: chunks => <b className="font-semibold text-rose-600 dark:text-rose-400">{chunks}</b> })}
                            </p>
                        </div>
                    ) : trapCount > 0 ? (
                        <div>
                            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                {t("trapZone", { count: trapCount })}
                            </p>
                            <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400 mt-1">
                                {t.rich("trapExplain", { b: chunks => <b className="font-semibold">{chunks}</b> })}
                            </p>
                            <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1.5">
                                {t("tapHint")}
                            </p>
                        </div>
                    ) : (
                        <div>
                            <p className="text-xs font-semibold text-brand-ink dark:text-brand-ink">
                                {t("noTrap")}
                            </p>
                            <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400 mt-1">
                                {t("noTrapExplain")}
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
