
import { test } from "node:test";
import assert from "node:assert/strict";

import { FRAMES } from "@/lib/game/ui/artFrames";

import { cutToPark, ART_KEYS } from "@/lib/game/core/interlude";
import { CHAPTERS } from "@/lib/game/core/chapters";
import type { EndReason } from "@/lib/game/core/types";

const LAST = CHAPTERS[CHAPTERS.length - 1]!;



const REASONS: EndReason[] = ["debtCleared", "debtRemains", "burnout", "ruined"];

test("엔딩 넷이 저마다 자기 그림 키를 낸다 · 표의 모든 키가 선언된 슬롯이다 — 오타 난 파일 이름이 조용히 지나가지 않게", () => {
    {
        for (const r of REASONS) {
            const cut = cutToPark(LAST, r, "제목");
            assert.equal(cut.art, `park-${r}`);
            assert.deepEqual(cut.lines, ["제목"]);
        }
    }

    {
        for (const key of Object.keys(FRAMES)) {
            assert.ok((ART_KEYS as readonly string[]).includes(key),
                `${key} 는 ArtKey 에 없다 — game-art-src 의 파일 이름을 볼 것`);
        }
    }
});
