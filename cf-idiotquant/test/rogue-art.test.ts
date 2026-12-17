
import { test } from "node:test";
import assert from "node:assert/strict";

import { ART_LETTERS, artWidth, monsterArt } from "@/app/(game)/games/monsterArt";
import { MONSTERS } from "@/lib/rogue/monsters";

const MAX_COLS = 20;
const MAX_ROWS = 8;

test("폰에서 안 무너진다 — 너비·줄 수·탭", () => {
    assert.deepEqual([...ART_LETTERS].sort(), Object.keys(MONSTERS).sort(), "그림이 빠진 몬스터가 있다");
    {
        for (const ch of ART_LETTERS) {
            const w = artWidth(ch);
            assert.ok(w > 0, `${ch} 의 그림이 비었다`);
            assert.ok(w <= MAX_COLS, `${ch}(${MONSTERS[ch].name}) 가 ${w}칸이다 — ${MAX_COLS}칸까지`);
        }
    }

    {
        for (const ch of ART_LETTERS) {
            const lines = monsterArt(ch)!.split("\n");
            assert.ok(lines.length <= MAX_ROWS, `${ch} 가 ${lines.length}줄이다 — ${MAX_ROWS}줄까지`);
            assert.ok(lines.length >= 3, `${ch} 가 ${lines.length}줄뿐이다`);
            assert.notEqual(lines[0].trim(), "", `${ch} 의 첫 줄이 비었다`);
            assert.notEqual(lines[lines.length - 1].trim(), "", `${ch} 의 마지막 줄이 비었다`);
        }
    }

    {
        for (const ch of ART_LETTERS) {
            assert.ok(!monsterArt(ch)!.includes("\t"), `${ch} 에 탭이 들어 있다`);
        }
    }
});
