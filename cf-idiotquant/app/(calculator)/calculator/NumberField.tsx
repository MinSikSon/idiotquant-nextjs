"use client";

// 숫자 입력칸 — **치는 동안에는 친 글자를 그대로 둔다.**
//
// ── 무엇이 고장이었나 ──────────────────────────────────────────
// 칸이 `value={숫자}` 에 매 글자마다 `Number(...)` 를 태워 `sanitize` 한 결과를 도로
// 그리고 있었다. 그런데 **치는 중인 글자는 아직 숫자가 아니다.**
//
//   · 마지막 자리를 지우면 `Number("")` 가 0 이라 그 0 이 다시 그려졌다 —
//     **칸을 비울 수가 없었다.** 500 을 치려면 먼저 0 을 지워야 하는데 그게 안 된다.
//   · 지울 수가 없으니 0 뒤에 이어 치게 되고, 친 글자의 숫자값이 지금 값과 같으면
//     (`"00"` → 0) 리액트가 다시 그릴 것이 없다고 보아 **「01」이 그대로 남았다.**
//
// 그래서 칸에 글자를 하나 들려 준다(`draft`). 치는 동안은 그 글자가 보이고, 숫자로
// 읽히는 순간에만 바깥 값을 확정한다. 칸을 떠나면 `draft` 를 버려서 **확정되고
// 다듬어진(sanitize) 숫자**로 돌아온다 — 한계를 넘겨 쳤으면 거기서 바로잡힌다.
//
// ── `type="number"` 를 안 쓴다 ────────────────────────────────
// 그 타입은 브라우저가 못 읽는 중간 글자에 `e.target.value` 로 **빈 글자를 준다** —
// `"7."` 도 `"-"` 도 빈 글자다. 글자를 들고 있겠다는 이 컴포넌트와 정면으로 부딪힌다
// (친 글자가 빈 칸으로 지워진다). `inputMode="decimal"` 이 숫자 자판을 띄우는 일은
// 그대로 하므로 폰에서 달라지는 것은 없다.
//
// **오르내림 화살표는 없어진다.** 대신 마우스 휠이 칸 위를 지날 때 값이 몰래 바뀌던
// 것도 같이 없어진다 — 문서를 굴리다 투자금이 바뀌는 쪽이 더 나쁘다.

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
