"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, useMemo } from "react";
import {
    AreaChart,
    Area,
    Tooltip,
    XAxis,
    YAxis,
    ResponsiveContainer,
    Legend,
    ReferenceDot,
} from "recharts";
import { useTheme } from "next-themes";

const tailwindPalette = {
    light: {
        primary: "#3b82f6",
        secondary: "#10b981",
        accent: "#f59e0b",
        pink: "#ec4899",
        violet: "#8b5cf6",
        text: "#4b5563",
        grid: "#f3f4f6",
    },
    dark: {
        primary: "#60a5fa",
        secondary: "#34d399",
        accent: "#fbbf24",
        pink: "#f472b6",
        violet: "#a78bfa",
        text: "#9ca3af",
        grid: "#1f2937",
    },
};

const CustomTooltip = ({ active, payload, label, mode }: any) => {
    if (active && payload && payload.length) {
        return (
            <div className="bg-white/80 dark:bg-surface-dark-canvas/80 backdrop-blur-md px-3 py-2 rounded-xl border border-neutral-200/60 dark:border-border-subtle-dark/80 shadow-xl text-[11px] font-medium transition-all duration-200">
                <p className="text-neutral-400 dark:text-neutral-500 font-bold mb-1 font-mono tracking-wider">{label}</p>
                <div className="space-y-1">
                    {payload.map((entry: any, index: number) => (
                        <div key={index} className="flex items-center gap-2">
                            <div 
                                className="w-1.5 h-1.5 rounded-full shadow-sm" 
                                style={{ backgroundColor: entry.color || entry.stroke }} 
                            />
                            <span className="text-neutral-500 dark:text-neutral-400 font-semibold">{entry.name}:</span>
                            <span className="font-bold text-neutral-900 dark:text-white font-mono italic">
                                {typeof entry.value === "number" ? entry.value.toLocaleString() : entry.value}
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        );
    }
    return null;
};

export default function LineChart(props: any) {
    const t = useTranslations("metrics");
    const locale = useLocale();
    const { theme } = useTheme();
    const mode = (props.forceTheme ?? theme) === "dark" ? "dark" : "light";

    const textColor = tailwindPalette[mode].text;

    const colorPalette = useMemo(() => [
        tailwindPalette[mode].primary,
        tailwindPalette[mode].secondary,
        tailwindPalette[mode].accent,
        tailwindPalette[mode].pink,
        tailwindPalette[mode].violet,
    ], [mode]);

    const data = useMemo(() => {
        const categories = props.category_array || [];
        const series = props.data_array || [];
        return categories.map((label: any, idx: number) => {
            const row: any = { label };
            series.forEach((s: any) => {
                row[s.name] = s.data[idx] ?? null;
            });
            return row;
        });
    }, [props.data_array, props.category_array]);

    const isMiniMode = props.height <= 36 || props.show_yaxis_label === false;
    const interactive = !!props.interactive;
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
    const activeIndex = hoveredIndex ?? selectedIndex;
    const activeRow = activeIndex === null ? undefined : data[activeIndex];
    const activeSeries = props.data_array?.[0];
    const activePrice = activeRow?.[activeSeries?.name];
    const activeDate = String(activeRow?.label ?? '').replace(/^(\d{4})(\d{2})(\d{2})$/, '$1.$2.$3');
    const pointIndex = (state: { activeTooltipIndex?: string | number | null; isTooltipActive?: boolean }) => {
        if (!state.isTooltipActive || state.activeTooltipIndex == null) return null;
        const index = Number(state.activeTooltipIndex);
        return Number.isInteger(index) && index >= 0 && index < data.length ? index : null;
    };

    const chartMargin = isMiniMode
        ? { top: 2, right: 2, left: 2, bottom: 2 }
        : { top: 10, right: 10, left: 0, bottom: 5 };

    return (
        <div>
        {interactive && (
            <div className="flex min-h-7 items-center justify-between gap-2 px-2 text-[11px] tabular-nums">
                {activeRow && typeof activePrice === 'number' ? (
                    <>
                        <span className="text-neutral-500 dark:text-neutral-400">{activeDate}</span>
                        <span className="font-semibold text-neutral-900 dark:text-white">
                            {t("closingPrice", { price: activePrice.toLocaleString(locale, {
                                style: 'currency', currency: props.currency ?? 'KRW', currencyDisplay: 'narrowSymbol',
                            }) })}
                        </span>
                    </>
                ) : (
                    <span className="text-neutral-500 dark:text-neutral-400">{t("chartHint")}</span>
                )}
            </div>
        )}
        <ResponsiveContainer width={props.width ?? "100%"} height={props.height ?? 120}>
            <AreaChart
                data={data}
                margin={chartMargin}
                onMouseMove={interactive ? state => setHoveredIndex(pointIndex(state)) : undefined}
                onMouseLeave={interactive ? () => setHoveredIndex(null) : undefined}
                onClick={interactive ? state => setSelectedIndex(pointIndex(state)) : undefined}
                onTouchMove={interactive ? state => {
                    setHoveredIndex(null);
                    setSelectedIndex(pointIndex(state));
                } : undefined}
            >
                <defs>
                    {props.data_array?.map((s: any, index: number) => {
                        const strokeColor = s.color || colorPalette[index % colorPalette.length];
                        return (
                            <linearGradient
                                key={index}
                                id={`grad_${s.name.replace(/\s+/g, '_')}`}
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                            >
                                <stop offset="0%" stopColor={strokeColor} stopOpacity={mode === "dark" ? 0.25 : 0.2} />
                                <stop offset="100%" stopColor={strokeColor} stopOpacity={0.0} />
                            </linearGradient>
                        );
                    })}
                </defs>

                <XAxis
                    dataKey="label"
                    hide={true}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: textColor, fontSize: 9, fontFamily: "Pretendard Variable, sans-serif" }}
                />
                
                <YAxis
                    hide={props.show_yaxis_label === false}
                    tickLine={false}
                    axisLine={false}
                    domain={['auto', 'auto']}
                    tick={{ fill: textColor, fontSize: 9, fontFamily: "Pretendard Variable, sans-serif" }}
                    width={props.show_yaxis_label === false ? 0 : 35}
                />

                {(!isMiniMode || interactive) && (
                    <Tooltip
                        content={interactive ? () => null : <CustomTooltip mode={mode} />}
                        cursor={{ stroke: tailwindPalette[mode].grid, strokeWidth: 1, strokeDasharray: "4 4" }}
                    />
                )}

                {!!!props.legend_disable && !isMiniMode && (
                    <Legend
                        verticalAlign="bottom"
                        height={24}
                        iconType="circle"
                        iconSize={6}
                        wrapperStyle={{
                            fontSize: "10px",
                            fontWeight: 600,
                            fontFamily: "Pretendard Variable, sans-serif",
                            letterSpacing: "0.05em",
                            textTransform: "uppercase",
                            paddingTop: "6px",
                            color: textColor,
                        }}
                    />
                )}

                {props.data_array?.map((s: any, index: number) => {
                    const finalColor = s.color || colorPalette[index % colorPalette.length];
                    return (
                        <Area
                            key={s.name}
                            type="monotone"
                            dataKey={s.name}
                            name={s.name}
                            stroke={finalColor}
                            strokeWidth={isMiniMode ? 1.5 : 2}
                            fill={`url(#grad_${s.name.replace(/\s+/g, '_')})`}
                            isAnimationActive={false}
                            dot={false}
                            activeDot={!isMiniMode || interactive ? {
                                r: 3.5,
                                stroke: finalColor,
                                strokeWidth: 1.5,
                                fill: mode === "dark" ? "#09090b" : "#ffffff",
                            } : false}
                        />
                    );
                })}

                {interactive && activeRow && typeof activePrice === 'number' && (
                    <ReferenceDot
                        x={activeRow.label}
                        y={activePrice}
                        r={3.5}
                        fill={activeSeries.color || colorPalette[0]}
                        stroke={mode === 'dark' ? '#09090b' : '#ffffff'}
                        strokeWidth={1.5}
                    />
                )}
            </AreaChart>
        </ResponsiveContainer>
        </div>
    );
}
