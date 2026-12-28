"use client";

import { Line, LineChart, ReferenceArea, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { shortTime, type Point } from "./chartPoint";

export default function MarketChart({ points, baseline, latest, reference, tick, format, label, onSelect }: {
    points: Point[];
    baseline?: Point;
    latest?: Point;
    reference: { y: number; dashed: boolean };
    tick: (value: number) => string;
    format: (value: number) => string;
    label: string;
    onSelect: (time: string) => void;
}) {
    return (
        <ResponsiveContainer width="100%" height={200}>
            <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                style={baseline ? { cursor: "pointer" } : undefined}
                onClick={baseline ? ({ activeLabel }) => { if (activeLabel) onSelect(activeLabel); } : undefined}>
                <XAxis dataKey="time" tickFormatter={(time: string) => shortTime(time.slice(0, 7))} minTickGap={28} tickLine={false} axisLine={false} />
                <YAxis width={44} domain={["auto", "auto"]} tickFormatter={tick} tickLine={false} axisLine={false} />
                <ReferenceLine y={reference.y} {...reference.dashed
                    ? { stroke: "var(--service-action)", strokeDasharray: "3 3" }
                    : { stroke: "currentColor", strokeOpacity: 0.45 }} />
                {baseline && latest && <>
                    <ReferenceArea x1={baseline.time} x2={latest.time} fill="var(--service-action)" fillOpacity={0.1} stroke="none" />
                    <ReferenceLine x={baseline.time} stroke="var(--service-action)" strokeDasharray="3 3" />
                    <ReferenceDot x={baseline.time} y={baseline.value} r={4} fill="var(--service-action)" stroke="none" />
                </>}
                <Tooltip formatter={(value) => [format(Number(value)), label]} />
                <Line type="monotone" dataKey="value" stroke="currentColor" strokeWidth={1.6} dot={false} isAnimationActive={false} />
            </LineChart>
        </ResponsiveContainer>
    );
}
