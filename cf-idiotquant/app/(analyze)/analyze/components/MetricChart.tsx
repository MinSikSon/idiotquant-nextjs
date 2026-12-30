'use client';

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export default function MetricChart({ chart, bounds, domain, format, unit, name }: {
    chart: { label: string; value: number | null; date?: string }[];
    bounds: number[];
    domain: [number, number];
    format: (value: number) => string;
    unit: (value: number) => string;
    name: string;
}) {
    return (
        <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chart} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--service-line)" strokeDasharray="3 4" />
                <XAxis dataKey="label" stroke="var(--service-muted)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis domain={domain} width={44} stroke="var(--service-muted)" fontSize={11} tickLine={false} axisLine={false} tickFormatter={format} />
                {bounds.map(value => <ReferenceLine key={value} y={value} stroke="var(--service-accent-ink)" strokeWidth={1.5} strokeDasharray="5 4" />)}
                <Tooltip
                    contentStyle={{ background: 'var(--service-panel)', color: 'var(--service-ink)', borderColor: 'var(--service-line)' }}
                    labelFormatter={(_, entries) => entries[0]?.payload.date ?? ''}
                    formatter={value => typeof value === 'number' ? unit(value) : '—'}
                />
                <Line type="linear" dataKey="value" name={name} stroke="var(--service-ink)" strokeWidth={2} dot={{ r: 3, fill: 'var(--service-panel)' }} isAnimationActive={false} />
            </LineChart>
        </ResponsiveContainer>
    );
}
