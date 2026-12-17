
import { test } from "node:test";
import assert from "node:assert/strict";

import { newGame, perform } from "@/lib/rogue/game";
import { addToPack, canOffHand, heroAttackText, offHandWeapon } from "@/lib/rogue/hero";
import { makeItem } from "@/lib/rogue/items";
import { heroAttack, isDetail } from "@/lib/rogue/combat";
import { Rng } from "@/lib/rogue/rng";
import { spawnMonster } from "@/lib/rogue/monsters";
import { DUAL_WIELD } from "@/lib/rogue/origins";
import { T, idx, type GameState, type HeroOrigin } from "@/lib/rogue/types";

function armed(seed: number, origin: HeroOrigin, type: string) {
    const s = newGame(seed, {}, {}, {}, {}, origin);
    const hero = s.heroes[0];
    const mk = (id: number) => {
        const it = makeItem("weapon", type, id, -1, -1);
        it.plusHit = 0;
        it.plusDam = 0;
        return addToPack(hero, it)!;
    };
    const main = mk(970);
    const off = mk(971);
    perform(s, { t: "wield", letter: main.letter! });
    return { s, hero, main, off };
}

test("직업이 정한 그 종류만 보조손에 쥔다", () => {
    {
        for (const [origin, types] of Object.entries(DUAL_WIELD) as [HeroOrigin, string[]][]) {
            for (const type of types) {
                const { s, hero, off } = armed(5001, origin, type);
                assert.ok(canOffHand(hero, off), `${origin} 이 ${type} 을 보조손에 못 쥔다`);
                perform(s, { t: "offHand", letter: off.letter! });
                assert.equal(offHandWeapon(hero)?.id, off.id, `${origin} 의 보조손이 안 채워졌다`);
            }
        }
    }

    {
        const { s, hero } = armed(5002, "rogue", "long sword");
        const extra = hero.pack.filter((it) => it.type === "long sword")[1];
        assert.ok(!canOffHand(hero, extra), "도적이 장검을 보조손에 쥔다");
        const before = hero.offWeaponId;
        perform(s, { t: "offHand", letter: extra.letter! });
        assert.equal(hero.offWeaponId, before, "거절했는데 보조손이 채워졌다");
    }

    {
        const { hero, off } = armed(50021, "knight", "two-handed sword");
        assert.ok(!canOffHand(hero, off), "근위대가 양손검을 보조손에 쥔다");
    }

    {
        for (const origin of ["alchemist", "scholar"] as HeroOrigin[]) {
            const { hero, off } = armed(5003, origin, "dagger");
            assert.ok(!canOffHand(hero, off), `${origin} 이 이도류를 쓴다`);
        }
    }

    {
        const { hero, off } = armed(5004, "rogue", "dagger");
        hero.weaponId = null;
        assert.ok(!canOffHand(hero, off), "맨손인데 보조손만 채운다");
    }

    {
        const { hero, main } = armed(5005, "rogue", "dagger");
        assert.ok(!canOffHand(hero, main), "쥐고 있는 그 칼을 보조손에도 든다");
    }
});

test("이도류는 두 번 굴리고, 보조손은 불리하다", () => {
    const duel = (seed: number, dual: boolean) => {
        const { s, hero, off } = armed(seed, "rogue", "dagger");
        if (dual) perform(s, { t: "offHand", letter: off.letter! });
        const mx = hero.x + 1;
        s.level.tiles[idx(mx, hero.y)] = T.FLOOR;
        const m = spawnMonster("Z", mx, hero.y, new Rng(seed));
        m.hp = 400;
        m.maxHp = 400;
        s.level.monsters = [m];
        return { s, hero, m };
    };

    {
        const one = duel(5101, false);
        perform(one.s, { t: "move", dx: 1, dy: 0 });
        const two = duel(5101, true);
        perform(two.s, { t: "move", dx: 1, dy: 0 });

        const swings = (st: GameState) =>
            st.messages
                .filter(isDetail)
                .filter((l) => l.startsWith("· 명중 굴림: 나 ") || l.startsWith("· 명중 굴림: 주손 ") || l.startsWith("· 명중 굴림: 보조손 ")).length;
        assert.equal(swings(one.s), 1, "한 자루인데 굴림 줄이 하나가 아니다");
        assert.equal(swings(two.s), 2, "두 자루인데 굴림 줄이 둘이 아니다");
        assert.ok(
            two.s.messages.some((l) => l.startsWith("· 명중 굴림: 주손 ")) && two.s.messages.some((l) => l.startsWith("· 명중 굴림: 보조손 ")),
            "이도류 기록에서 주손과 보조손이 함께 구분되지 않는다",
        );
    }

    {
        const s = newGame(5150, { Z: 1 }, {}, {}, {}, "rogue");
        const hero = s.heroes[0];
        hero.str = 18;
        const mk = (id: number) => addToPack(hero, makeItem("weapon", "dagger", id, -1, -1))!;
        const main = mk(970);
        const off = mk(971);
        perform(s, { t: "wield", letter: main.letter! });
        perform(s, { t: "offHand", letter: off.letter! });

        let hitLine: string | undefined;
        let damLines: string[] = [];
        for (let n = 0; n < 200 && !hitLine; n++) {
            hero.hp = hero.maxHp;
            const mx = hero.x + 1;
            s.level.tiles[idx(mx, hero.y)] = T.FLOOR;
            const m = spawnMonster("Z", mx, hero.y, new Rng(n));
            m.hp = 900;
            m.maxHp = 900;
            s.level.monsters = [m];
            const fresh = heroAttack(s, hero, m, new Rng(n)).messages.filter(isDetail);
            const off명중 = fresh.find((l) => l.startsWith("· 명중 굴림: 보조손 "));
            const stop = fresh.findIndex((l) => l.startsWith("· 명중 굴림: 좀비"));
            const mine = stop >= 0 ? fresh.slice(0, stop) : fresh;
            const dam = mine.filter((l) => l.startsWith("· 피해 굴림"));
            if (off명중 && /\((명중|대성공)\)/.test(off명중) && dam.length >= 2) {
                hitLine = off명중;
                damLines = dam;
            }
        }
        assert.ok(hitLine, "예순 번을 쳤는데 보조손이 한 번도 안 맞았다");

        assert.match(
            hitLine!,
            /[−-]\d+\(보조손\)/,
            `보조손의 명중 불리가 굴림에 안 실렸다: ${hitLine}`,
        );
        assert.ok(damLines.length >= 2, `공격력 줄이 둘이 아니다: ${JSON.stringify(damLines)}`);
        assert.ok(damLines[0].includes("힘"), `주손 공격력에 힘이 없다: ${damLines[0]}`);
        assert.ok(
            !damLines[1].includes("힘"),
            `보조손 공격력에 힘이 얹혔다 — 화면은 안 얹는다고 적는데 굴림은 얹는다: ${damLines[1]}`,
        );
    }

    {
        let hurtOne = 0;
        let hurtTwo = 0;
        for (let n = 0; n < 400; n++) {
            const one = duel(5200 + n, false);
            const two = duel(5200 + n, true);
            perform(one.s, { t: "move", dx: 1, dy: 0 });
            perform(two.s, { t: "move", dx: 1, dy: 0 });
            hurtOne += one.m.maxHp - one.m.hp;
            hurtTwo += two.m.maxHp - two.m.hp;
        }
        assert.ok(hurtTwo > hurtOne, `두 자루가 더 안 아프다 (${hurtOne} vs ${hurtTwo})`);
        assert.ok(
            hurtTwo < hurtOne * 2,
            `보조손이 주손과 똑같이 세다 (${hurtOne} vs ${hurtTwo}) — 한 자루를 쥘 까닭이 사라진다`,
        );
    }
});

test("화면이 적는 피해와 실제로 쥔 것이 같다", () => {
    const { s, hero, off } = armed(5301, "rogue", "dagger");
    hero.str = 18;
    const alone = heroAttackText(hero, s.known);
    perform(s, { t: "offHand", letter: off.letter! });
    const both = heroAttackText(hero, s.known);

    assert.ok(!alone.includes("+ "), `한 자루인데 두 자루로 적힌다: ${alone}`);
    assert.ok(both.includes("+ "), `두 자루인데 한 자루로 적힌다: ${both}`);
    const [mainText, offText] = both.split(" + ");
    assert.notEqual(mainText, offText, `두 손의 피해가 같게 적힌다: ${both}`);
});

test("짝이 안 맞게 되면 보조손이 저절로 내려간다", () => {
    const { s, hero, off } = armed(5401, "rogue", "dagger");
    perform(s, { t: "offHand", letter: off.letter! });
    assert.ok(offHandWeapon(hero), "보조손이 안 채워졌다");

    const sword = addToPack(hero, makeItem("weapon", "long sword", 980, -1, -1))!;
    perform(s, { t: "wield", letter: sword.letter! });
    assert.equal(
        hero.offWeaponId,
        null,
        "짝이 안 맞는 이도류가 남았다 — 화면과 굴림이 조용히 어긋난다",
    );
    assert.ok(
        s.messages.some((m) => m.includes("보조손에서 내렸다")),
        "말없이 내려놨다",
    );
});
