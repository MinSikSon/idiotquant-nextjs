"use client";


import { useState } from "react";

import { acceptsDraft, draftValue, trimLeadingZero } from "./calc";

export function NumberField({
    id, value, onCommit, allowNegative = false, className, ariaLabel,
}: {
    id?: string;
    value: number;
    onCommit: (v: number) => void;
    allowNegative?: boolean;
    className?: string;
    ariaLabel?: string;
}) {
    const [draft, setDraft] = useState<string | null>(null);

    return (
        <input
            id={id}
            type="text"
            inputMode="decimal"
            value={draft ?? String(value)}
            aria-label={ariaLabel}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
                if (!acceptsDraft(e.target.value, allowNegative)) return;
                const raw = trimLeadingZero(e.target.value);
                setDraft(raw);
                const n = draftValue(raw);
                if (n !== null) onCommit(n);
            }}
            onBlur={() => setDraft(null)}
            className={className}
        />
    );
}
