
import { test } from "node:test";
import assert from "node:assert/strict";

import { bandsOf, cells, designSize, wrapCells } from "@/lib/game/ui/theme";

const PORTRAIT_H: number[] = [];
for (let h = 398; h <= 1200; h++) PORTRAIT_H.push(h);

const LANDSCAPE: Array<[number, number]> = [];
for (let h = 300; h <= 560; h += 4) {
    for (const ratio of [1.6, 1.9, 2.2, 2.6]) LANDSCAPE.push([Math.round(h * ratio), h]);
}

test("접은 줄은 어느 것도 칸을 안 넘는다 · 접어도 글자는 하나도 안 사라진다", () => {
    {
        const say = "현대전자에게 240주를 권했다. 근거는 「반도체 수출이 늘고 있다」.";
        for (const room of [10, 16, 24, 40, 60]) {
            for (const line of wrapCells(say, room)) {
                assert.ok(cells(line) <= room, `칸 ${room}: "${line}" 이 ${cells(line)} 칸`);
            }
        }
    }

    {
        const say = "3턴 김영수에게 1,240주를 권했다. 근거는 「환율이 잡히고 있다」.";
        const joined = wrapCells(say, 20).join("").replace(/\s/g, "");
        assert.equal(joined, say.replace(/\s/g, ""));
        assert.ok(!wrapCells(say, 20).some(l => l.includes("…")));
    }
});
