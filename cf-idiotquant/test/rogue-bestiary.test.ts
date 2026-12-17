
import { test } from "node:test";
import assert from "node:assert/strict";

import { bestiaryProgress, bestiaryRows, bestiarySlots, newGame, perform, survey } from "@/lib/rogue/game";
import { itemWeight, makeItem } from "@/lib/rogue/items";
import { addToPack, encumbrance, makeHero, packWeight } from "@/lib/rogue/hero";
import { MONSTERS, depthRange, randomMonsterChar, spawnMonster } from "@/lib/rogue/monsters";
import { defenseOf } from "@/lib/rogue/items";
import { Rng } from "@/lib/rogue/rng";
import { deserialize, serialize } from "@/lib/rogue/storage";
import { idx, type GameState } from "@/lib/rogue/types";

function placeNextTo(s: GameState, ch: string, hp = 1) {
    const x = s.heroes[0].x + 1;
    const y = s.heroes[0].y;
    s.level.tiles[idx(x, y)] = 1;
    s.level.monsters = s.level.monsters.filter((m) => !(m.x === x && m.y === y));
    const m = spawnMonster(ch, x, y, new Rng(7));
    m.hp = hp;
    m.maxHp = Math.max(hp, m.maxHp);
    s.level.monsters.push(m);
    return m;
}

test("잡기 전에는 속을 안 보이고, 한 마리 잡으면 알게 된다", () => {
    {
        const s = newGame(301);
        placeNextTo(s, "S", 30);

        const seen = survey(s).find((x) => x.ch === "S");
        assert.ok(seen, "옆에 세운 놈이 조사에 안 보인다");
        assert.equal(seen!.known, false);
        assert.equal(seen!.kills, 0);
        assert.equal(seen!.level, undefined);
        assert.equal(seen!.defense, undefined);
        assert.equal(seen!.damage, undefined);
        assert.equal(seen!.exp, undefined);
        assert.equal(seen!.hp, undefined);
        assert.equal(seen!.mean, undefined);
        assert.ok(seen!.condition);
        assert.equal(seen!.distance, 1);
    }

    {
        let s = newGame(302);
        placeNextTo(s, "S", 1);

        for (let i = 0; i < 40 && (s.bestiary.S ?? 0) === 0; i++) {
            s = perform(s, { t: "move", dx: 1, dy: 0 });
            if (s.level.monsters.every((m) => m.def.ch !== "S")) break;
        }
        assert.equal(s.bestiary.S, 1, "옆의 뱀을 못 잡았다");
        assert.ok(
            s.messages.some((m) => m.includes("처음 잡았다")),
            "처음 잡은 것을 화면이 말하지 않았다",
        );

        placeNextTo(s, "S", 5);
        const seen = survey(s).find((x) => x.ch === "S")!;
        assert.equal(seen.known, true);
        assert.equal(seen.level, MONSTERS.S.level);
        assert.equal(seen.defense, defenseOf(MONSTERS.S.armor));
        assert.equal(seen.exp, MONSTERS.S.exp);
        assert.equal(seen.hp, MONSTERS.S.hp);
        assert.deepEqual(seen.damage, MONSTERS.S.damage);
    }
});

test("시체 운반 무게는 원래의 10%이며 모든 직업이 시작 장비와 함께 옮길 수 있다", () => {
    assert.equal(MONSTERS.J.corpseWeight, 1300, "종별 원래 무게는 보존한다");
    assert.equal(MONSTERS.T.corpseWeight, 800, "종별 원래 무게는 보존한다");

    for (const [raw, expected] of [[0, 0], [1, 1], [30, 3], [850, 85], [1300, 130], [1800, 180], [4500, 450]]) {
        const corpse = makeItem("food", "food", 999, -1, -1);
        corpse.corpseOf = "검증용 시체";
        corpse.corpseWeight = raw;
        assert.equal(itemWeight(corpse), expected, `원래 무게 ${raw}의 운반 무게`);
        corpse.count = 3;
        assert.equal(itemWeight(corpse), expected * 3, "시체 더미는 한 구의 무게 × 개수");
        corpse.corpseTinned = true;
        assert.equal(itemWeight(corpse), 30, "통조림은 여전히 한 개당 10");
    }
    assert.equal(itemWeight(makeItem("food", "food", 998, -1, -1)), 20, "일반 식량 무게는 유지한다");

    const origins = ["knight", "rogue", "alchemist", "scholar", "ranger", "archeologist", "elementalist"] as const;
    for (const origin of origins) {
        for (const def of Object.values(MONSTERS)) {
            if (!def.corpseWeight) continue;
            const hero = makeHero(new Rng(1), (() => { let id = 1; return () => id++; })(), origin);
            const before = packWeight(hero);
            const corpse = makeItem("food", "food", 999, -1, -1);
            corpse.corpseOf = def.name;
            corpse.corpseWeight = def.corpseWeight;
            assert.ok(addToPack(hero, corpse), `${origin}: ${def.name} 시체를 시작 장비와 함께 운반한다`);
            assert.equal(packWeight(hero), before + Math.ceil(def.corpseWeight / 10), "배낭에도 줄인 무게를 한 번만 적용한다");
            if (def.ch === "E") assert.equal(encumbrance(hero), 0, `${origin}: 에뮤 한 구에 과적되지 않는다`);
        }
    }

    let pickupState = newGame(302);
    const picker = pickupState.heroes[0];
    const beforePickup = packWeight(picker);
    const emu = makeItem("food", "food", pickupState.nextItemId++, picker.x, picker.y);
    emu.corpseOf = "에뮤";
    emu.corpseWeight = 1800;
    emu.corpseTurn = pickupState.turn;
    emu.corpseValue = 1;
    pickupState.level.items = [emu];
    pickupState.level.monsters = [];
    pickupState = perform(pickupState, { t: "pickup" });
    assert.ok(pickupState.heroes[0].pack.some((it) => it.id === emu.id), "줍기 명령으로 시체를 배낭에 담는다");
    assert.equal(packWeight(pickupState.heroes[0]), beforePickup + 180, "실제 줍기도 줄인 무게를 적용한다");
    assert.equal(encumbrance(pickupState.heroes[0]), 0, "실제 줍기 뒤에도 과적되지 않는다");

    const state = newGame(301);
    const corpse = makeItem("food", "food", state.nextItemId++, -1, -1);
    corpse.corpseOf = "용";
    corpse.corpseWeight = 4500;
    corpse.corpseValue = 10;
    corpse.corpseTurn = state.turn;
    state.heroes[0].pack = [corpse];
    let restored: GameState | null = deserialize(serialize(state));
    assert.ok(restored, "시체를 든 기존 저장을 읽는다");
    for (let i = 0; i < 2; i++) {
        const hero: GameState["heroes"][number] = restored!.heroes[0];
        assert.equal(hero.pack[0].corpseWeight, 4500, "저장에는 원래 무게를 보존한다");
        assert.equal(packWeight(hero), 450, "저장 재개 시 운반 무게는 10%를 한 번만 적용한다");
        restored = deserialize(serialize(restored!));
        assert.ok(restored, "다시 저장한 판도 읽는다");
    }
    delete corpse.corpseWeight;
    const legacy = deserialize(serialize(state));
    assert.ok(legacy, "시체 무게 필드가 없던 저장도 읽는다");
    assert.equal(legacy.heroes[0].pack[0].corpseWeight, 4500, "옛 저장은 종별 원래 무게를 채운다");
    assert.equal(packWeight(legacy.heroes[0]), 450, "옛 저장에서 복원한 무게도 10%만 센다");
});

test("무엇으로 잡았든 도감에 오른다 — 도망친 놈은 아니다", () => {
    {
        const s = newGame(303);
        const m = placeNextTo(s, "O", 1);
        const wand = makeItem("wand", "magic missile", 990, -1, -1);
        wand.charges = 3;
        wand.letter = "z";
        s.heroes[0].pack.push(wand);

        const after = perform(s, { t: "zap", letter: "z", dx: 1, dy: 0 });
        assert.ok(after.level.monsters.every((x) => x.id !== m.id), "지팡이에 안 죽었다");
        assert.equal(after.bestiary.O, 1, "지팡이로 잡은 것이 도감에 안 들어갔다");
    }

    {
        const s = newGame(304);
        const dagger = makeItem("weapon", "dagger", 991, -1, -1);
        dagger.count = 20;
        dagger.plusHit = 10;
        dagger.plusDam = 20;
        dagger.letter = "z";
        s.heroes[0].pack.push(dagger);

        let cur: GameState = s;
        for (let i = 0; i < 20 && !(cur.bestiary.H > 0); i++) {
            placeNextTo(cur, "H", 1);
            cur = perform(cur, { t: "throw", letter: "z", dx: 1, dy: 0 });
        }
        assert.ok((cur.bestiary.H ?? 0) > 0, "던져서 잡은 것이 도감에 안 들어갔다");
    }

    {
        const s = newGame(305);
        const m = placeNextTo(s, "L", 40);
        m.awake = true;
        s.heroes[0].gold = 500;

        let cur: GameState = s;
        for (let i = 0; i < 60 && cur.level.monsters.some((x) => x.id === m.id); i++) {
            cur = perform(cur, { t: "rest" });
        }
        if (cur.level.monsters.some((x) => x.id === m.id)) return;
        assert.equal(cur.bestiary.L ?? 0, 0, "도망친 레프러콘이 도감에 들어갔다");
    }
});

test("도감은 새 판으로 이어지고, 약한 것부터 선다", () => {
    {
        const kept = { S: 3, O: 1 };
        const s = newGame(308, kept);
        assert.deepEqual(s.bestiary, kept);
        assert.equal(bestiaryProgress(s.bestiary).found, 2);
        assert.equal(bestiaryProgress(s.bestiary).total, 27);

        placeNextTo(s, "S", 1);
        for (let i = 0; i < 40; i++) perform(s, { t: "move", dx: 1, dy: 0 });
        assert.equal(kept.S, 3, "넘긴 도감이 게임 안에서 바뀌었다");
    }

    {
        const rows = bestiaryRows({ D: 1, S: 2, T: 1 });
        assert.deepEqual(rows.map((r) => r.ch), ["S", "T", "D"]);
        assert.equal(rows[0].kills, 2);
        assert.equal(rows[0].name, MONSTERS.S.name);
        assert.equal(bestiaryRows({}).length, 0);
    }

    {
        assert.equal(MONSTERS.X.traits?.includes("D") ?? false, false, "제록에 분열 특성이 남았다");
        assert.equal(MONSTERS.p.name, "검은 푸딩");
        assert.equal(spawnMonster("p", 1, 1, new Rng(1)).speed, -1, "푸딩이 느리게 움직이지 않는다");
        assert.deepEqual(depthRange("p"), { min: 14, max: 26 });
        const rng = new Rng(310);
        assert.ok(Array.from({ length: 500 }, () => randomMonsterChar(13, rng)).every((ch) => ch !== "p"), "얕은 층에 푸딩이 나왔다");
        assert.ok(Array.from({ length: 500 }, () => randomMonsterChar(14, rng)).some((ch) => ch === "p"), "깊은 층에서도 푸딩이 나오지 않는다");
        assert.equal(bestiaryRows({ p: 1 })[0]?.name, "검은 푸딩", "새 몬스터가 도감에 없다");
    }
});


function suffer(s: GameState, ch: string, tries = 400): GameState | null {
    const before = s.specials[ch] ?? 0;
    for (let i = 0; i < tries; i++) {
        s = perform(s, { t: "rest" });
        if ((s.specials[ch] ?? 0) > before) return s;
        if (s.phase !== "playing") return null;
        if (!s.level.monsters.some((m) => m.def.ch === ch)) return null;
    }
    return null;
}

test("님프는 겹쳐 쌓인 물건을 절반만 채 간다 — 한 개짜리는 통째로", () => {
    const robbed = (seed: number, count: number) => {
        const s = newGame(seed, {}, {}, {}, {}, "knight");
        const hero = s.heroes[0];
        hero.pack = hero.pack.filter((i) => i.id === hero.weaponId || i.id === hero.armorId);
        const arrows = makeItem("weapon", "arrow", 990, -1, -1, count);
        arrows.letter = "z";
        hero.pack.push(arrows);
        placeNextTo(s, "N", 999).awake = true;
        const after = suffer(s, "N");
        assert.ok(after, "님프에게 한 번도 안 털렸다 — 이 주장이 아무것도 안 잰다");
        return { left: after!.heroes[0].pack.find((i) => i.type === "arrow")?.count ?? 0, lines: after!.messages };
    };

    const even = robbed(3500, 40);
    assert.equal(even.left, 20, `화살 40대 중 ${40 - even.left}대를 채 갔다 — 절반이 아니다`);
    assert.ok(even.lines.some((l) => l.includes("님프가") && l.includes("(20개 남음)")), "남은 개수가 기록에 없다");

    assert.equal(robbed(3501, 5).left, 3, "5대에서 절반(내림 2대)이 아니라 다른 수를 채 갔다");
    assert.equal(robbed(3502, 1).left, 0, "한 대짜리는 통째로 가져가야 한다");
});

test("아쿠에이터는 갑옷을 0 아래로 못 녹인다", async () => {
    const { equippedArmor } = await import("@/lib/rogue/hero");

    {
        let melted = false;
        for (let n = 0; n < 20 && !melted; n++) {
            const s = newGame(3300 + n);
            const armor = equippedArmor(s.heroes[0]);
            if (!armor) continue;
            armor.plusArmor = 2;
            const m = placeNextTo(s, "A", 500);
            m.awake = true;
            const after = suffer(s, "A");
            if (!after) continue;
            melted = (equippedArmor(after.heroes[0])?.plusArmor ?? 2) < 2;
        }
        assert.ok(melted, "스무 판을 붙였는데 아쿠에이터가 한 번도 안 녹였다 — 수법이 죽었다");
    }

    {
        const s = newGame(3401);
        const armor = equippedArmor(s.heroes[0]);
        assert.ok(armor, "처음 판에 갑옷이 없다");
        armor!.plusArmor = 0;
        const m = placeNextTo(s, "A", 9999);
        m.awake = true;
        let now = s;
        for (let i = 0; i < 300; i++) {
            now = perform(now, { t: "rest" });
            if (now.phase !== "playing") break;
            assert.ok(
                (equippedArmor(now.heroes[0])?.plusArmor ?? 0) >= 0,
                `${i}턴째에 갑옷이 0 아래로 녹았다 (${equippedArmor(now.heroes[0])?.plusArmor})`,
            );
        }
        assert.ok(
            now.messages.some((t) => t.includes("더 녹을 것이 없다")),
            "삼백 턴을 붙어 있었는데 「더 녹을 것이 없다」가 한 번도 안 떴다 — 이 주장이 아무것도 안 가린다",
        );
    }
});

test("수법은 표와 방아쇠가 한 짝이다", () => {
    for (const [ch, d] of Object.entries(MONSTERS)) {
        assert.equal(
            d.damage.includes("0d0"),
            d.special !== undefined,
            `${ch} ${d.name}: 방아쇠(0d0)와 수법 이름이 짝이 안 맞는다`,
        );
    }
    const withSpecial = Object.keys(MONSTERS).filter((ch) => MONSTERS[ch].special);
    assert.deepEqual(withSpecial, ["A", "F", "I", "L", "N", "W"]);
});

test("잡아서 아는 것과 당해서 아는 것은 따로다", () => {
    {
        const slots = bestiarySlots({}, { N: 3 });
        assert.equal(slots.length, Object.keys(MONSTERS).length, "미발견 몬스터 칸이 빠졌다");
        for (const slot of slots) {
            assert.deepEqual(Object.keys(slot).sort(), ["ch", "kills", "known", "name"], "빈 칸에 숨은 제원이 섞였다");
            assert.equal(slot.name, "???", "미발견 몬스터의 참 이름이 샜다");
        }
        const known = bestiarySlots({ A: 1 }, { A: 2 }).find((row) => row.ch === "A")!;
        assert.equal(known.known, true, "잡아 본 몬스터 칸이 열리지 않는다");
        assert.equal(known.name, MONSTERS.A.name);
        assert.ok(known.known && known.special === MONSTERS.A.special, "기존 수법 해금이 깨졌다");
    }
    {
        const rows = bestiaryRows({ A: 5 }, {});
        assert.equal(rows.length, 1);
        assert.equal(rows[0].hasSpecial, true, "아쿠에이터는 수법이 있는 종이다");
        assert.equal(rows[0].special, null, "안 당해 봤는데 수법이 적혔다");
        assert.equal(rows[0].suffered, 0);
    }

    {
        const rows = bestiaryRows({ A: 5 }, { A: 2 });
        assert.equal(rows[0].special, MONSTERS.A.special);
        assert.equal(rows[0].suffered, 2);
    }

    {
        const rows = bestiaryRows({ S: 1 }, { S: 9 });
        assert.equal(rows[0].hasSpecial, false);
        assert.equal(rows[0].special, null);
    }

    assert.equal(bestiaryRows({}, { N: 3 }).length, 0);
});

test("수법은 당한 순간 적히고, 처음 한 번만 말한다", () => {
    const s0 = newGame(321);
    const m = placeNextTo(s0, "A", 200);
    m.awake = true;
    assert.ok(s0.heroes[0].armorId, "처음 판에 갑옷이 없다");

    const s = suffer(s0, "A");
    assert.ok(s, "아쿠에이터가 400턴 동안 한 번도 안 녹였다");
    assert.ok((s!.specials.A ?? 0) >= 1);
    const learned = s!.messages.filter((t) => t.includes("수법을 알았다"));
    assert.equal(learned.length, 1, "처음 당한 것을 한 번만 말해야 한다");
    assert.ok(learned[0].includes(MONSTERS.A.name));

    assert.equal(s!.bestiary.A ?? 0, 0);
    assert.equal(bestiaryRows(s!.bestiary, s!.specials).length, 0);
    assert.equal(bestiaryRows({ A: 1 }, s!.specials)[0].special, MONSTERS.A.special);

    const before = s!.messages.length;
    const again = suffer(s!, "A");
    assert.ok(again, "두 번째를 못 당했다");
    assert.ok(again!.specials.A >= 2);
    assert.equal(
        again!.messages.slice(before).filter((t) => t.includes("수법을 알았다")).length,
        0,
        "이미 아는 수법을 또 알았다고 말한다",
    );
});

test("무력화된 놈에게서는 배울 것이 없다", () => {
    const s = newGame(322);
    const m = placeNextTo(s, "A", 200);
    m.awake = true;
    m.cancelled = true;

    let cur: GameState = s;
    for (let i = 0; i < 200; i++) cur = perform(cur, { t: "rest" });
    assert.ok(
        cur.messages.some((t) => t.includes("헛되이 달려든다")),
        "무력화된 놈이 달려들지도 않았다 — 이 판으로는 못 잰다",
    );
    assert.equal(cur.specials.A ?? 0, 0, "무력화된 놈에게서 수법을 배웠다");
});

test("수법도 판을 넘어 남는다", () => {
    const kept = { A: 2, N: 1 };
    const s = newGame(323, {}, kept);
    assert.deepEqual(s.specials, kept);

    const m = placeNextTo(s, "A", 200);
    m.awake = true;
    suffer(s, "A");
    assert.equal(kept.A, 2, "넘긴 수법 기록이 게임 안에서 바뀌었다");

    assert.deepEqual(newGame(324).specials, {});
});

test("묶는 수법은 빠져나올 수 있어야 한다", () => {
    for (const ch of ["I", "F"]) {
        let worst = 0;
        for (let seed = 1; seed <= 40; seed++) {
            const s0 = newGame(seed * 13);
            const m = placeNextTo(s0, ch, 9999);
            m.awake = true;
            let s: GameState = s0;
            let streak = 0;
            for (let t = 0; t < 200; t++) {
                s.heroes[0].hp = s.heroes[0].maxHp;
                const before = s.heroes[0].asleep;
                s = perform(s, { t: "move", dx: -1, dy: 0 });
                if (before > 0) streak++;
                else {
                    worst = Math.max(worst, streak);
                    streak = 0;
                }
            }
            worst = Math.max(worst, streak);
        }
        assert.ok(
            worst <= 20,
            `${MONSTERS[ch].name} 옆에서 ${worst} 턴을 내리 묶였다 — 빠져나올 수 없으면 수법이 아니라 사형 선고다`,
        );
    }
});
