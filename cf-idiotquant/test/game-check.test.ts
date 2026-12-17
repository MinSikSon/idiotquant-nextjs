
import { test } from "node:test";
import assert from "node:assert/strict";

import { MAX_ROLL, MIN_ROLL, odds, roll } from "@/lib/game/core/check";
import { CLIENTS, needOf } from "@/lib/game/core/clients";

function seeded(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

test("odds 가 낸 값이 1만 번 굴린 비율과 같다 · 문턱이 범위를 벗어나면 0 아니면 1 이다", () => {
    {
        const N = 10_000;
        for (let need = MIN_ROLL; need <= MAX_ROLL; need++) {
            const rand = seeded(need * 7919);
            let hit = 0;
            for (let i = 0; i < N; i++) if (roll(need, true, rand).ok) hit++;
            const got = hit / N;
            assert.ok(Math.abs(got - odds(need)) < 0.02,
                `${need}+ — 셈은 ${(odds(need) * 100).toFixed(1)}% 인데 굴리니 ${(got * 100).toFixed(1)}%`);
        }
    }

    {
        assert.equal(odds(MIN_ROLL), 1, "2+ 는 반드시 통한다");
        assert.equal(odds(MIN_ROLL - 5), 1);
        assert.equal(odds(MAX_ROLL), 1 / 36, "12 는 1/36 이다");
        assert.equal(odds(MAX_ROLL + 1), 0, "13+ 은 나올 수 없다");
    }
});

test("근거가 문턱을 올리는 사람은 없다 — 이 게임의 논지다 · 어머니는 안 움직이고 박 대리는 통째로 움직인다", () => {
    {
        for (const c of CLIENTS) {
            assert.ok(needOf(c, true) <= needOf(c, false),
                `${c.name}: 근거를 대면 ${needOf(c, true)}+ 인데 안 대면 ${needOf(c, false)}+ 다`);
        }
    }

    {
        const mother = CLIENTS.find(c => c.id === "mother")!;
        const park = CLIENTS.find(c => c.id === "park")!;
        assert.equal(needOf(mother, true), needOf(mother, false), "어머니는 원래 받아 준다");
        const moved = (c: typeof park) => needOf(c, false) - needOf(c, true);
        assert.ok(moved(park) > moved(mother), "박 대리가 근거에 제일 크게 움직여야 한다");
        for (const c of CLIENTS) {
            assert.ok(moved(c) <= moved(park), `${c.name} 이 박 대리보다 크게 움직인다`);
        }
    }
});
