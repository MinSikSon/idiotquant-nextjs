
import { test } from "node:test";
import assert from "node:assert/strict";

import { newGame, perform } from "@/lib/rogue/game";
import { describe, makeItem, WEAPONS } from "@/lib/rogue/items";
import { T, idx } from "@/lib/rogue/types";

test("축복받은 아이템 생성 및 설명 표시 (식별 시 '축복받은 ' 접두사)", () => {
    const item = makeItem("weapon", "dagger", 1, 0, 0);
    item.blessed = true;
    item.plusHit = 1;
    item.plusDam = 1;

    const known: Record<string, boolean> = {};
    assert.equal(describe(item, known, {}), "단검");

    known["weapon:dagger"] = true;
    item.plusKnown = true;
    const desc = describe(item, known, {});
    assert.ok(desc.startsWith("축복받은 단검 +1"), `예상: 축복받은 단검 +1..., 실제: ${desc}`);
});

test("축복 주문서를 가진 채 같은 일반 주문서를 주워도 축복이 전파되지 않는다", () => {
    const s = newGame(41);
    const blessed = makeItem("scroll", "teleport", 9001, -1, -1);
    blessed.blessed = true;
    blessed.letter = "a";
    const plain = makeItem("scroll", "teleport", 9002, s.heroes[0].x, s.heroes[0].y);
    s.heroes[0].pack = [blessed];
    s.level.items.push(plain);

    perform(s, { t: "pickup" });

    const teleports = s.heroes[0].pack.filter((it) => it.kind === "scroll" && it.type === "teleport");
    assert.equal(teleports.length, 2, "축복·일반 주문서가 한 묶음으로 합쳐졌다");
    assert.deepEqual(teleports.map((it) => it.blessed).sort(), [false, true], "일반 주문서에 축복이 전파됐다");
});

test("축복받은 순간이동 주문서 (축순): 계단 주변으로 안전 텔레포트", () => {
    const s = newGame(42);
    const scroll = makeItem("scroll", "teleport", 101, -1, -1);
    scroll.letter = "a";
    scroll.blessed = true;
    s.heroes[0].pack = [scroll];

    const stairs = s.level.stairs;
    perform(s, { t: "read", letter: "a" });

    const dist = Math.abs(s.heroes[0].x - stairs.x) + Math.abs(s.heroes[0].y - stairs.y);
    assert.ok(dist <= 4, `축복받은 순간이동은 계단 주변으로 이동해야 합니다 (현재 거리: ${dist})`);
});

test("축복받은 지도 제작 주문서 (축지도): 전체 맵 공개 + 함정 탐지 + 30턴 몬스터 감지", () => {
    const s = newGame(77);
    const scroll = makeItem("scroll", "magic mapping", 101, -1, -1);
    scroll.letter = "a";
    scroll.blessed = true;
    s.heroes[0].pack = [scroll];

    perform(s, { t: "read", letter: "a" });

    assert.ok(s.heroes[0].detect >= 29, `몬스터 감지 버프는 29 이상이어야 합니다 (현재: ${s.heroes[0].detect})`);
    for (const trap of s.level.traps) {
        assert.equal(trap.found, true);
    }
});

test("축복받은 감정 주문서 (축감정): 배낭 전체 식별 + 비밀문 개방", () => {
    const s = newGame(88);
    s.level.tiles[idx(5, 5)] = T.SECRET;

    const unidenPot = makeItem("potion", "healing", 100, -1, -1);
    unidenPot.letter = "b";
    delete s.known["potion:healing"];

    const scroll = makeItem("scroll", "identify", 101, -1, -1);
    scroll.letter = "a";
    scroll.blessed = true;
    s.heroes[0].pack = [scroll, unidenPot];

    perform(s, { t: "read", letter: "a" });

    assert.equal(s.known["potion:healing"], true);
    assert.equal(s.level.tiles[idx(5, 5)], T.DOOR);
});

test("축복받은 저주 해제 주문서 (축축저): 배낭 전체 저주 해제 + 착용 무기/방어구 축복 부여", () => {
    const s = newGame(99);
    const cursedWep = makeItem("weapon", "mace", 100, -1, -1);
    cursedWep.letter = "a";
    cursedWep.cursed = true;
    const cursedArmor = makeItem("armor", "chain", 101, -1, -1);
    cursedArmor.letter = "b";
    cursedArmor.cursed = true;
    const cursedRing = makeItem("ring", "protection", 102, -1, -1);
    cursedRing.letter = "c";
    cursedRing.cursed = true;

    s.heroes[0].pack = [cursedWep, cursedArmor, cursedRing];
    s.heroes[0].weaponId = cursedWep.id;
    s.heroes[0].armorId = cursedArmor.id;

    const scroll = makeItem("scroll", "remove curse", 103, -1, -1);
    scroll.letter = "d";
    scroll.blessed = true;
    s.heroes[0].pack = [cursedWep, cursedArmor, cursedRing, scroll];

    perform(s, { t: "read", letter: "d" });

    assert.equal(cursedWep.cursed, false);
    assert.equal(cursedArmor.cursed, false);
    assert.equal(cursedRing.cursed, false);

    assert.equal(cursedWep.blessed, true);
    assert.equal(cursedArmor.blessed, true);
});

test("축복받은 재련 주문서 (축재련): 상위 티어 변환 + 확정 +1 보너스", () => {
    const s = newGame(123);
    const mace = makeItem("weapon", "mace", 100, -1, -1);
    mace.letter = "a";
    mace.plusHit = 0;
    mace.plusDam = 0;
    s.heroes[0].pack = [mace];
    s.heroes[0].weaponId = mace.id;

    const scroll = makeItem("scroll", "transmutation", 101, -1, -1);
    scroll.letter = "b";
    scroll.blessed = true;
    s.heroes[0].pack = [mace, scroll];

    perform(s, { t: "read", letter: "b", target: "a" });

    const wep = s.heroes[0].pack.find((it) => it.id === s.heroes[0].weaponId);
    assert.ok(wep);
    assert.ok((WEAPONS[wep.type]?.depth ?? 1) >= (WEAPONS["mace"].depth ?? 1));
    const bonus = WEAPONS[wep.type]?.stack ? 0 : 1;
    assert.equal(wep.plusHit, bonus, `${wep.type} 로 재련됐는데 명중 보정이 맞지 않는다`);
    assert.equal(wep.plusDam, bonus, `${wep.type} 로 재련됐는데 피해 보정이 맞지 않는다`);
    assert.equal(wep.blessed, true);
});
