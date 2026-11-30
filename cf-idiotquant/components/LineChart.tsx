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

// IdiotQuant 테마와 싱크를 맞춘 프리미엄 컬러 팔레트
const tailwindPalette = {
    light: {
        primary: "#3b82f6",     // [#f0fdf4]0
        secondary: "#10b981",   // emerald-500
        accent: "#f59e0b",      // amber-500
        pink: "#ec4899",       // pink-500
        violet: "#8b5cf6",     // violet-500
        text: "#4b5563",       // gray-600
        grid: "#f3f4f6",       // gray-100
    },
    dark: {
        primary: "#60a5fa",     // [#16a34a]
        secondary: "#34d399",   // emerald-400
        accent: "#fbbf24",      // amber-400
        pink: "#f472b6",       // pink-400
        violet: "#a78bfa",     // violet-400
        text: "#9ca3af",       // gray-400
        grid: "#1f2937",       // gray-800
    },
};

// 커스텀 고해상도 툴팁 컴포넌트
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
    // forceTheme — 앱 테마를 무시하고 이 명암으로 그린다. 늘 어두운 바탕 위에 놓이는
    // 자리(게임의 브라운관 화면)에서 밝은 테마의 축 글자가 사라지는 것을 막는다.
    const mode = (props.forceTheme ?? theme) === "dark" ? "dark" : "light";

    const textColor = tailwindPalette[mode].text;

    // 인덱스별 매핑 시리즈 컬러 팔레트
    const colorPalette = useMemo(() => [
        tailwindPalette[mode].primary,
        tailwindPalette[mode].secondary,
        tailwindPalette[mode].accent,
        tailwindPalette[mode].pink,
        tailwindPalette[mode].violet,
    ], [mode]);

    // Recharts용 데이터 구조 결합 및 포맷팅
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

    // 상단 미니바 혹은 인라인 배치를 판단하는 플래그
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

    // 차트 외곽 마진 설정 (미니모드일 때는 패딩 공백 없이 영역을 꽉 채우도록 수치 극소화)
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
                        // 만약 개별 데이터 배열에 커스텀 컬러가 명시되어 있다면 최우선 적용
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

                {/* 상호작용을 켠 미니 차트는 떠 있는 툴팁 대신 상단에 날짜·종가를 표시한다. */}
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
