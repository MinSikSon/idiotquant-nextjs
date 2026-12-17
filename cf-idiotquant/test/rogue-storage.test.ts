
import { test } from "node:test";
import assert from "node:assert/strict";

import { newGame, perform, survey, type Command } from "@/lib/rogue/game";
import { ENCHANT_MAX, ENCHANT_MIN, makeItem } from "@/lib/rogue/items";
import { packItem } from "@/lib/rogue/hero";
import { deserialize, save, serialize } from "@/lib/rogue/storage";
import { Rng } from "@/lib/rogue/rng";
import { ALL_DIRS, MAP_H, MAP_W, type GameState } from "@/lib/rogue/types";

test("저장 실패를 호출자에게 알리고 다시 저장되면 회복한다", () => {
    const original = globalThis.localStorage;
    let fail = true;
    let written = "";
    Object.defineProperty(globalThis, "localStorage", {
        configurable: true,
        value: {
            setItem(_key: string, value: string) {
                if (fail) throw new Error("QuotaExceededError");
                written = value;
            },
        },
    });
    try {
        const state = newGame(42);
        assert.equal(save(state), false, "저장 공간이 없는데 성공으로 표시했다");
        fail = false;
        assert.equal(save(state), true, "저장 공간이 회복됐는데 실패 상태가 남았다");
        assert.ok(deserialize(written), "성공으로 표시한 판을 되읽을 수 없다");
    } finally {
        if (original === undefined) delete (globalThis as { localStorage?: Storage }).localStorage;
        else Object.defineProperty(globalThis, "localStorage", { configurable: true, value: original });
    }
});

function play(s: GameState, turns = 120) {
    const rng = new Rng(99);
    let cur = s;
    for (let i = 0; i < turns && cur.phase === "playing"; i++) {
        survey(cur);
        const r = rng.rnd(100);
        const d = rng.pick(ALL_DIRS)!;
        const letter = rng.pick(cur.heroes[0].pack)?.letter ?? "a";
        const cmd: Command =
            r < 70
                ? { t: "move", dx: d.dx, dy: d.dy }
                : r < 76
                  ? { t: "pickup" }
                  : r < 82
                    ? { t: "search" }
                    : r < 86
                      ? { t: "descend" }
                      : r < 90
                        ? { t: "quaff", letter }
                        : r < 94
                          ? { t: "wear", letter }
                          : r < 97
                            ? { t: "putOn", letter }
                            : { t: "throw", letter, dx: d.dx, dy: d.dy };
        cur = perform(cur, cmd);
    }
    return cur;
}

test("저장했다 되읽으면 같은 판이고, 옛 저장도 굴러간다", () => {
    {
        const s = newGame(2, {}, {}, {}, {}, "rogue");
        s.heroes[0].pack.push(makeItem("weapon", "sting", 9900, -1, -1));
        s.level.monsters = [];
        const back = deserialize(serialize(s))!;
        assert.equal(back.heroes[0].race, "hobbit", "호빗 종족이 저장에서 사라졌다");
        assert.equal(back.heroes[0].pack.at(-1)?.stingGlowing, false, "빛 필드가 없는 스팅을 복구하지 않았다");
        const old = JSON.parse(serialize(s));
        old.heroes[0].race = "orc";
        assert.equal(deserialize(JSON.stringify(old))?.heroes[0].race, "hobbit", "기존 오크 도적도 호빗으로 바뀌어야 한다");
        delete old.heroes[0].race;
        assert.equal(deserialize(JSON.stringify(old))?.heroes[0].race, "hobbit", "옛 도적의 기본 종족이 호빗이 아니다");
    }
    {
        const s = newGame(1234);
        const back = deserialize(serialize(s))!;
        assert.ok(back, "되읽지 못했다");
        assert.ok(back.level.tiles instanceof Uint8Array);
        assert.ok(back.level.flags instanceof Uint8Array);
        assert.ok(back.level.roomAt instanceof Int8Array);
        assert.equal(back.level.tiles.length, MAP_W * MAP_H);
        assert.deepEqual(Array.from(back.level.tiles), Array.from(s.level.tiles));
        assert.deepEqual(back.heroes[0], s.heroes[0]);
        assert.equal(back.level.monsters.length, s.level.monsters.length);
        assert.equal(back.level.monsters[0]?.def.ch, s.level.monsters[0]?.def.ch);
    }

    {
        const s = newGame(4242);
        const old = JSON.parse(serialize(s));
        old.v = 1;
        delete old.bestiary;
        delete old.level.traps;
        delete old.level.maze;
        delete old.heroes[0].stuck;
        delete old.heroes[0].detect;
        delete old.heroes[0].leftRingId;
        delete old.heroes[0].rightRingId;
        delete old.heroes[0].maxStr;
        delete old.heroes[0].power;
        delete old.heroes[0].maxPower;
        delete old.heroes[0].spells;
        for (const m of old.level.monsters) {
            delete m.speed;
            delete m.cancelled;
        }

        const back = deserialize(JSON.stringify(old));
        assert.ok(back, "옛 저장을 버렸다 — 굴리던 판이 날아간다");
        assert.deepEqual(back!.level.traps, []);
        assert.deepEqual(back!.bestiary, {});
        assert.equal(back!.heroes[0].stuck, 0);
        assert.ok(back!.heroes[0].maxPower > 0);
        assert.deepEqual(back!.heroes[0].spells, {});
        assert.equal(back!.heroes[0].leftRingId, null);
        play(back!);
    }

    {
        const s = newGame(24);
        const o = JSON.parse(serialize(s));
        const key = "scroll:blessed enchant";
        const keptKey = "scroll:identify";
        const kept = o.appearance[keptKey];
        delete o.appearance[key];

        const back = deserialize(JSON.stringify(o))!;
        assert.ok(back.appearance[key], "빠진 겉모습이 안 메워졌다");
        assert.ok(
            back.appearance[key].includes("주문서"),
            `주문서가 아닌 이름이 붙었다: ${back.appearance[key]}`,
        );
        assert.equal(back.appearance[keptKey], kept, "이미 있던 이름이 바뀌었다");

        const again = deserialize(JSON.stringify(o))!;
        assert.equal(again.appearance[key], back.appearance[key], "열 때마다 이름이 달라진다");
        play(back);
    }

    {
        const s = newGame(26);
        const o = JSON.parse(serialize(s)) as Record<string, unknown>;
        for (const h of o.heroes as Record<string, unknown>[]) delete h.offWeaponId;
        o.v = 6;

        const back = deserialize(JSON.stringify(o));
        assert.ok(back, "옛 저장을 버렸다 — 굴리던 판이 날아간다");
        assert.equal(back!.heroes[0].offWeaponId, null, "보조손 칸이 안 채워졌다");
        play(back!);
    }

    {
        const s = newGame(25);
        const o = JSON.parse(serialize(s)) as Record<string, unknown>;
        const one = (o.heroes as unknown[])[0];
        delete o.heroes;
        o.hero = one;
        o.v = 5;

        const back = deserialize(JSON.stringify(o));
        assert.ok(back, "옛 저장을 버렸다 — 굴리던 판이 날아간다");
        assert.equal(back!.heroes.length, 1, "영웅이 한 명으로 안 옮겨졌다");
        assert.ok(back!.heroes[0].hp > 0, "옮겨진 영웅이 비어 있다");
        assert.deepEqual(
            back!.heroes[0].pack.map((it) => it.type),
            s.heroes[0].pack.map((it) => it.type),
            "옮기면서 배낭이 바뀌었다",
        );
        play(back!);
    }
});

test("칸을 빼도 끝까지 굴러가고, 깨진 저장은 버린다", () => {
    {
        const base = newGame(777);
        const topLevel = Object.keys(JSON.parse(serialize(base)));
        const levelKeys = Object.keys(JSON.parse(serialize(base)).level);
        const heroKeys = Object.keys(JSON.parse(serialize(base)).heroes[0]);

        const attempts: { where: string; drop: (o: Record<string, unknown>) => void }[] = [
            ...topLevel.map((k) => ({
                where: `state.${k}`,
                drop: (o: Record<string, unknown>) => delete o[k],
            })),
            ...levelKeys.map((k) => ({
                where: `level.${k}`,
                drop: (o: Record<string, unknown>) => delete (o.level as Record<string, unknown>)[k],
            })),
            ...heroKeys.map((k) => ({
                where: `hero.${k}`,
                drop: (o: Record<string, unknown>) => delete ((o.heroes as Record<string, unknown>[])[0])[k],
            })),
        ];

        for (const a of attempts) {
            const o = JSON.parse(serialize(newGame(777)));
            a.drop(o);
            let back: GameState | null = null;
            try {
                back = deserialize(JSON.stringify(o));
            } catch (e) {
                assert.fail(`${a.where} 를 뺐더니 되읽다가 터졌다: ${(e as Error).message}`);
            }
            if (!back) continue;
            try {
                play(back, 60);
            } catch (e) {
                assert.fail(
                    `${a.where} 가 없는 저장이 불러와졌는데 굴리다 터졌다 — ` +
                        `storage.normalize 에 그 칸을 채우는 줄이 빠졌다: ${(e as Error).message}`,
                );
            }
        }
    }

    {
        for (const bad of [
            "",
            "{",
            "null",
            "[]",
            '"문자열"',
            "{}",
            '{"v":2}',
            '{"v":2,"hero":{}}',
            '{"v":2,"level":{},"hero":{}}',
            '{"v":2,"level":{"tiles":[1,2,3],"flags":[],"roomAt":[]},"hero":{}}',
        ]) {
            assert.equal(deserialize(bad), null, `${bad} 를 판으로 받아들였다`);
        }
    }
});

test("앞으로 나올 판은 안 읽고, 어긋난 기억은 새로 만든다", () => {
    {
        const o = JSON.parse(serialize(newGame(5)));
        o.v = 999;
        assert.equal(deserialize(JSON.stringify(o)), null);
    }

    {
        const o = JSON.parse(serialize(newGame(6)));
        o.level.flags = [1, 1, 1];
        o.level.roomAt = [];
        const back = deserialize(JSON.stringify(o))!;
        assert.ok(back);
        assert.equal(back.level.flags.length, MAP_W * MAP_H);
        assert.equal(back.level.roomAt.length, MAP_W * MAP_H);
        assert.ok(Array.from(back.level.roomAt).every((v) => v === -1));
        play(back, 60);
    }
});

test("층 하나가 깨져도 판은 살고, 겹친 층은 창고 쪽을 버린다", () => {
    {
        let s = newGame(4322);
        s.heroes[0].x = s.level.stairs.x;
        s.heroes[0].y = s.level.stairs.y;
        s = perform(s, { t: "descend" });

        const o = JSON.parse(serialize(s));
        o.levels["1"].tiles = [1, 2, 3];
        const back = deserialize(JSON.stringify(o));
        assert.ok(back, "층 하나가 깨졌다고 굴리던 판을 통째로 버렸다");
        assert.equal(back!.level.depth, 2, "딛고 선 층까지 잃었다");
        assert.equal(back!.levels[1], undefined, "반쯤 맞는 층을 받아들였다");
        play(back!);
    }

    {
        const s = newGame(4323);
        const o = JSON.parse(serialize(s));
        o.levels = { 1: JSON.parse(JSON.stringify(o.level)) };
        const back = deserialize(JSON.stringify(o))!;
        assert.equal(back.levels[1], undefined);
        play(back);
    }
});

test("배낭 자리는 되읽을 때 고친다 — 없는 것도 겹친 것도 이상한 것도", () => {
    {
        const s = newGame(1);
        const o = JSON.parse(serialize(s));
        for (const p of o.heroes[0].pack) delete p.letter;

        const back = deserialize(JSON.stringify(o))!;
        assert.ok(back, "되읽지 못했다");
        for (const p of back.heroes[0].pack) {
            assert.ok(p.letter, `${p.kind}:${p.type} 의 자리를 안 메웠다`);
        }
        const letters = back.heroes[0].pack.map((p) => p.letter);
        assert.equal(new Set(letters).size, letters.length, `자리가 겹친다: ${letters.join(", ")}`);
        play(back);
    }

    {
        const s = newGame(2);
        const o = JSON.parse(serialize(s));
        for (const p of o.heroes[0].pack) p.letter = "a";
        const back = deserialize(JSON.stringify(o))!;
        const letters = back.heroes[0].pack.map((p) => p.letter);
        assert.equal(new Set(letters).size, letters.length, `겹침이 안 고쳐졌다: ${letters.join(", ")}`);
        for (const p of back.heroes[0].pack) {
            assert.equal(packItem(back.heroes[0], p.letter!)!.id, p.id, `${p.letter} 로 집으니 딴 물건이 온다`);
        }
        play(back);
    }

    {
        const s = newGame(3);
        const before = s.heroes[0].pack.map((p) => `${p.id}:${p.letter}`);
        const back = deserialize(serialize(s))!;
        assert.deepEqual(back.heroes[0].pack.map((p) => `${p.id}:${p.letter}`), before);
    }

    {
        const s = newGame(4);
        const o = JSON.parse(serialize(s));
        o.heroes[0].pack[0].letter = "";
        o.heroes[0].pack[1].letter = "zz";
        if (o.heroes[0].pack[2]) o.heroes[0].pack[2].letter = 7;
        const back = deserialize(JSON.stringify(o))!;
        for (const p of back.heroes[0].pack) {
            assert.ok(p.letter && /^[a-z]$/.test(p.letter), `이상한 자리가 남았다: ${JSON.stringify(p.letter)}`);
        }
        play(back);
    }
});

test("마이너스 손질을 저장에서 보존하고 범위 밖 값만 자른다", () => {
    {
        const s = newGame(21);
        const o = JSON.parse(serialize(s));
        o.heroes[0].pack[0].plusHit = -2;
        o.heroes[0].pack[0].plusDam = -2;
        o.heroes[0].pack[1].plusArmor = -1;
        o.level.items.push({ id: 9001, kind: "ring", type: "protection", count: 1, x: 1, y: 1, plusRing: -3 });
        const back = deserialize(JSON.stringify(o))!;
        assert.equal(back.heroes[0].pack[0].plusHit, -2);
        assert.equal(back.heroes[0].pack[0].plusDam, -2);
        assert.equal(back.heroes[0].pack[1].plusArmor, -1);
        assert.equal(back.level.items.at(-1)?.plusRing, -3);
        play(back);
    }

    {
        const s = newGame(22);
        const o = JSON.parse(serialize(s));
        o.heroes[0].pack[0].plusHit = -2;
        o.heroes[0].pack[0].cursed = true;
        o.heroes[0].pack[0].curseKnown = true;
        const back = deserialize(JSON.stringify(o))!;
        assert.equal(back.heroes[0].pack[0].plusHit, -2, "저주받은 무기의 마이너스 손질이 사라졌다");
        assert.equal(back.heroes[0].pack[0].cursed, true, "저주까지 풀렸다 — 못 벗는 것이 저주의 값이다");
    }

    {
        const s = newGame(23);
        const o = JSON.parse(serialize(s));
        o.heroes[0].pack[0].plusHit = 12;
        o.heroes[0].pack[0].plusDam = 12;
        o.heroes[0].pack[1].plusArmor = 40;
        o.level.items.push({ id: 9003, kind: "armor", type: o.heroes[0].pack[1].type, count: 1, x: 2, y: 2, plusArmor: -99 });
        o.level.items.push({ id: 9002, kind: "weapon", type: "long sword", count: 1, x: 1, y: 1, plusHit: 99, plusDam: 99 });
        const back = deserialize(JSON.stringify(o))!;
        for (const it of [...back.heroes[0].pack, ...back.level.items]) {
            for (const n of [it.plusHit, it.plusDam, it.plusArmor]) {
                assert.ok((n ?? 0) <= ENCHANT_MAX, `상한을 넘긴 것이 남았다: ${it.type} +${n}`);
                assert.ok((n ?? 0) >= ENCHANT_MIN, `하한을 넘긴 것이 남았다: ${it.type} ${n}`);
            }
        }
        assert.equal(back.heroes[0].pack[0].plusHit, ENCHANT_MAX);
        play(back);
    }
});


test("갑옷 강화는 안 바뀌고, 없는 방을 가리키는 칸은 −1 이다", () => {
    {
        const s = newGame(6);
        const o = JSON.parse(serialize(s));
        o.heroes[0].pack.push({ id: 900, kind: "scroll", type: "enchant armor", count: 2, x: -1, y: -1, letter: "z" });
        o.level.items.push({ id: 901, kind: "scroll", type: "enchant armor", count: 1, x: 1, y: 1 });

        const back = deserialize(JSON.stringify(o))!;
        const inPack = packItem(back.heroes[0], "z")!;
        assert.equal(inPack.type, "enchant armor", "배낭의 것이 바뀌었다");
        assert.equal(inPack.count, 2, "장수가 달라졌다");
        assert.equal(
            back.level.items.find((i) => i.id === 901)!.type,
            "enchant armor",
            "바닥에 떨어진 것이 바뀌었다",
        );
    }

    {
        const s = newGame(7);
        const o = JSON.parse(serialize(s));
        o.level.rooms = [];
        const back = deserialize(JSON.stringify(o))!;
        assert.ok(back, "되읽지 못했다");
        for (const n of back.level.roomAt) {
            assert.equal(n, -1, "없는 방을 아직 가리킨다");
        }
        play(back, 300);
    }
});

test("옛 저장의 종류 감정은 물건 감정으로 옮겨진다", async () => {
    const { makeItem } = await import("@/lib/rogue/items");
    const { describe } = await import("@/lib/rogue/items");
    const { addToPack } = await import("@/lib/rogue/hero");

    const s = newGame(9300);
    const hero = s.heroes[0];
    const mk = (id: number, plus: number) => {
        const it = makeItem("weapon", "long sword", id, -1, -1);
        it.plusHit = plus;
        it.plusDam = plus;
        return addToPack(hero, it)!;
    };
    const sword = mk(9301, 3);
    const mace = (() => {
        const it = makeItem("weapon", "two-handed sword", 9302, -1, -1);
        it.plusHit = 2;
        it.plusDam = 2;
        return addToPack(hero, it)!;
    })();

    s.known["weapon:long sword"] = true;
    for (const p of hero.pack) delete p.plusKnown;
    const old = JSON.parse(serialize(s));
    old.v = 7;

    const back = deserialize(JSON.stringify(old));
    assert.ok(back, "v7 저장이 안 읽혔다");
    const pack = back!.heroes[0].pack;
    const gotSword = pack.find((p) => p.id === sword.id)!;
    const gotOther = pack.find((p) => p.id === mace.id)!;

    assert.equal(
        describe(gotSword, back!.known, back!.appearance),
        "장검 +3",
        "알던 종류인데 되읽으니 손질이 사라졌다 — 강화가 날아간 것처럼 보인다",
    );
    assert.ok(
        !gotOther.plusKnown,
        "모르던 종류까지 열렸다 — 되읽기가 없던 지식을 만들어 냈다",
    );
});
