
import { test } from "node:test";
import assert from "node:assert/strict";

import { newGame, score, standing, tombScore } from "@/lib/rogue/game";
import { bury, type Tomb } from "@/lib/rogue/storage";

function tomb(gold: number, depth: number, extra: Partial<Tomb> = {}): Tomb {
    return { at: 0, depth, gold, turns: 100, epitaph: "", won: false, ...extra };
}

function withStorage(fn: () => void): void {
    const store = new Map<string, string>();
    const g = globalThis as unknown as { localStorage?: unknown };
    g.localStorage = {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, String(v)),
        removeItem: (k: string) => void store.delete(k),
    };
    try {
        fn();
    } finally {
        delete g.localStorage;
    }
}

test("등수를 세는 법 — 높은 점수의 수 + 1 · 같은 점수는 공동", () => {
    {
        const list = [tomb(100, 10), tomb(500, 10), tomb(0, 1)];
        assert.equal(standing(1000, list).place, 1);
        assert.equal(standing(600, list).place, 2);
        assert.equal(standing(55, list).place, 3);
        assert.equal(standing(10, list).place, 4);
    }

    {
        const list = [tomb(200, 10), tomb(200, 10), tomb(200, 10), tomb(50, 1)];
        assert.equal(standing(700, list).place, 1, "나란한 점수인데 아래에 섰다");
        assert.equal(standing(100, list).place, 4, "공동 1등 셋 다음은 4등이다");
    }

    {
        const same = [tomb(0, 1), tomb(0, 1), tomb(0, 1)];
        const a = standing(50, same);
        assert.equal(a.place, 1);
        assert.ok(a.shared, "셋이 나란한데 혼자 1등이라고 한다");

        const b = standing(900, same);
        assert.equal(b.place, 1);
        assert.ok(!b.shared, "혼자 앞서는데 공동이라고 한다");

        const alone = standing(50, [tomb(0, 1)]);
        assert.ok(!alone.shared, "목록에 든 내 무덤을 남으로 세었다");
    }
});

test("분모와 최고 점수는 이번 판을 포함한다", () => {
    {
        const list = [tomb(0, 5), tomb(0, 6), tomb(0, 7)];
        assert.equal(standing(300, list).total, 3, "이번 판을 또 얹었다");
        assert.equal(standing(300, []).total, 1);
        assert.equal(standing(300, []).place, 1);
        assert.equal(standing(300, []).best, 300);
    }

    {
        const list = [tomb(0, 5), tomb(400, 20)];
        assert.equal(standing(300, list).best, 1400);
        assert.equal(standing(9999, list).best, 1400, "무덤에 이번 판이 들어 있으면 거기서 나온다");
    }
});

test("죽음 화면의 점수와 무덤의 점수가 같다 — 증표를 쥐고 죽은 판까지", () => {
    {
        for (const amulet of [false, true]) {
            const s = newGame(7);
            s.heroes[0].gold = 380;
            s.deepest = 14;
            s.heroes[0].hasAmulet = amulet;
            s.phase = "dead";
            const mine = score(s);
            const grave = tomb(s.heroes[0].gold, s.deepest, { won: false, amulet });
            assert.equal(
                tombScore(grave),
                mine,
                `증표 ${amulet ? "쥔" : "안 쥔"} 판의 점수가 무덤이 되며 달라졌다`,
            );
        }
    }

    {
        const oldWon = tomb(380, 26, { won: true });
        const oldDead = tomb(380, 14, { won: false });
        assert.equal(tombScore(oldWon), 380 + 10000 + 26 * 50, "살아 돌아온 판에서 증표가 빠졌다");
        assert.equal(tombScore(oldDead), 380 + 14 * 50, "죽은 판에 증표가 붙었다");
    }

    {
        const grave = tomb(0, 10, { won: false, amulet: true });
        assert.equal(tombScore(grave), 10000 + 500);
    }
});

test("무덤을 적은 쪽이 목록을 돌려준다 — 서른 판까지", () => {
    {
        withStorage(() => {
            const s = newGame(9);
            s.heroes[0].gold = 380;
            s.deepest = 14;
            s.heroes[0].hasAmulet = true;
            s.phase = "dead";
            const first = bury(s);
            assert.equal(first.length, 1, "이번 판이 목록에 없거나 두 번 들어갔다");
            assert.equal(first[0].amulet, true, "증표를 쥐고 죽은 것이 안 적혔다");
            assert.equal(tombScore(first[0]), score(s), "적고 나니 점수가 달라졌다");
            assert.deepEqual(
                { place: standing(score(s), first).place, total: standing(score(s), first).total },
                { place: 1, total: 1 },
            );

            const weak = newGame(10);
            weak.deepest = 2;
            weak.phase = "dead";
            const second = bury(weak);
            assert.equal(second.length, 2);
            const st = standing(score(weak), second);
            assert.deepEqual({ place: st.place, total: st.total }, { place: 2, total: 2 });
        });
    }

    {
        withStorage(() => {
            let last: Tomb[] = [];
            let deepest = newGame(1);
            for (let i = 0; i < 35; i++) {
                const s = newGame(100 + i);
                s.deepest = i + 1;
                s.phase = "dead";
                last = bury(s);
                deepest = s;
            }
            assert.equal(last.length, 30, "서른을 넘겨 쌓였다");
            const st = standing(score(deepest), last);
            assert.deepEqual({ place: st.place, total: st.total }, { place: 1, total: 30 });
        });
    }
});
