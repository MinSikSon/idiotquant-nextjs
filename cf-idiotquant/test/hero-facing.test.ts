import assert from "node:assert/strict";
import test from "node:test";
import { facingAlong, gearedPicture, turnsOnMap, type Facing, type HeroGear } from "@/app/(screener)/screener/land/heroes";
import type { HeroForm } from "@/app/(screener)/screener/land/skills";

const FORMS: readonly HeroForm[] = ["rookie", "warrior", "mage", "guardian"];
const FACINGS: readonly Facing[] = ["S", "SE", "E", "NE", "N", "NW", "W", "SW"];
const look = (form: HeroForm, gear: HeroGear, facing: Facing) => {
    const shown = new Map(gearedPicture(form, gear, facing).pixels.map(({ x, y, color }) => [`${x},${y}`, String(color)]));
    return JSON.stringify([...shown].sort());
};

test("영웅은 여덟 방향의 모습이 모두 다르고 어떤 모자나 투구를 써도 그렇다", () => {
    for (const form of FORMS) for (const gear of [{}, ...Array.from({ length: 10 }, (_, pbr) => ({ pbr }))] as HeroGear[]) {
        assert.equal(new Set(FACINGS.map(facing => look(form, gear, facing))).size, FACINGS.length, form);
        for (const facing of FACINGS) assert.ok(gearedPicture(form, gear, facing).pixels.every(({ x, y }) => x >= 0 && x < 34 && y >= 0 && y < 40), `${form} ${facing}`);
    }
});

test("걷는 쪽을 바라본다", () => {
    const steps: [number, number, Facing][] = [[1, 0, "E"], [1, 1, "SE"], [0, 1, "S"], [-1, 1, "SW"], [-1, 0, "W"], [-1, -1, "NW"], [0, -1, "N"], [1, -1, "NE"]];
    for (const [x, y, facing] of steps) assert.equal(facingAlong(x, y), facing);
});

test("지도에서는 모자나 투구만 쓴다", () => {
    assert.deepEqual(turnsOnMap({ pbr: 9, per: 3 }), { pbr: 9 });
    assert.deepEqual(turnsOnMap({ pbr: 4, clean: 2 }), { pbr: 4 });
    assert.deepEqual(turnsOnMap({}), {});
});

test("술사의 긴 머리는 갑옷을 입어도 맨몸과 같은 자리에 보인다", () => {
    const colors = ["230,225,251", "181,175,211"];
    for (const facing of ["S", "SE"] as const) {
        const shown = (gear: HeroGear) => new Map(gearedPicture("mage", gear, facing).pixels.map(({ x, y, color }) => [`${x},${y}`, String(color)]));
        const hair = [...shown({})].filter(([spot, color]) => colors.includes(color) && Number(spot.split(",")[1]) >= 22);
        assert.ok(hair.length > 20, facing);
        for (const [spot, color] of hair) assert.equal(shown({ per: 9, liquid: 9 }).get(spot), color, `${facing} ${spot}`);
    }
});

test("비스듬히 서면 모자 끝과 깃털이 바라보는 반대쪽으로 향한다", () => {
    for (const plus of [2, 4] as const) {
        const tip = (facing: Facing) => {
            const { pixels } = gearedPicture("rookie", { pbr: plus }, facing), top = Math.min(...pixels.map(({ y }) => y));
            const middle = (row: number[]) => (Math.min(...row) + Math.max(...row)) / 2;
            return middle(pixels.filter(({ y }) => y === top).map(({ x }) => x)) - middle(pixels.filter(({ y }) => y === 16).map(({ x }) => x));
        };
        assert.ok(tip("S") > 0, `+${plus} S`);
        assert.ok(tip("SE") < 0, `+${plus} SE`);
        assert.ok(tip("SW") > 0, `+${plus} SW`);
    }
});

test("술사의 긴 머리가 견갑과 팔찌, 시계를 가리지 않는다", () => {
    for (const facing of ["S", "SE"] as const) for (const id of ["mktcap", "roe", "w52"] as const) {
        const changed = (form: HeroForm) => {
            const spots = (gear: HeroGear) => new Map(gearedPicture(form, gear, facing).pixels.map(({ x, y, color }) => [`${x},${y}`, String(color)]));
            const bare = spots({ per: 9 });
            return [...spots({ per: 9, [id]: 6 })].filter(([spot, color]) => bare.get(spot) !== color).length;
        };
        assert.ok(changed("mage") >= changed("rookie") * .8, `${facing} ${id} ${changed("mage")}/${changed("rookie")}`);
    }
});
