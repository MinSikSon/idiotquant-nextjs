import assert from "node:assert/strict";
import { SCENE_HEIGHT, SCENE_WIDTH, drawTown } from '@/app/(screener)/screener/land/town';
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { applyDiscoveryLevel, KEYSTONE_IDS, PROGRESSION_RECIPE, progressionRecords, progressionRewards, recipeNodes, withStar, type DiscoveryRecipe } from "../app/(screener)/screener/discovery.ts";
import { STAR_NODES, starNode, type StarNodeId } from "../app/(screener)/screener/starBuild.ts";
import { CASTLE_CELLS, LAND_CELLS, LAND_HEIGHT, LAND_IDS, LAND_LINKS, LAND_RISE, LAND_WIDTH, CELL_HEIGHT, CELL_WIDTH, cellCenter, keystoneLand, landCenter, neighborCells, type LandId } from "../app/(screener)/screener/land/grid.ts";
import { drawLand } from "../app/(screener)/screener/land/scene.ts";
import { boxAround, isSpecial, landCells, paintLands, paintSoil, sproutDistance, type Sprouting } from "../app/(screener)/screener/land/soil.ts";
import { trailTo } from "../app/(screener)/screener/land/world.ts";
import { landArt, LANDMARKS, roadKey } from "../app/(screener)/screener/land/terrain.ts";
import { biomeOf, terrainOf } from "../app/(screener)/screener/land/biomes.ts";
import { buildingSprite } from "../app/(screener)/screener/land/buildings.ts";
import { MAX_LEVEL } from "../lib/attendance.ts";
import { castleBuildings } from "../app/(screener)/screener/land/castle.ts";
import { relicPicture } from "../app/(screener)/screener/land/relics.ts";
import { HERO_SKILLS, heroStance, heroSword, landSkill, SWORD_LEVELS, SWORD_POWERS, TIERS, swordRank, gearRank, type HeroForm } from "../app/(screener)/screener/land/skills.ts";
import { gearPicture, gearedPicture, heroPicture, type HeroGear } from "../app/(screener)/screener/land/heroes.ts";
import { GEAR_MARKS, gearGlowPicture } from "../app/(screener)/screener/land/gears.ts";
import { swordPicture } from "../app/(screener)/screener/land/swords.ts";
import { MAX_PLUS, type Plus } from "../app/(screener)/screener/land/forge.ts";
import { previewArea, previewScene } from "../app/(screener)/screener/land/preview.ts";
import { spoilsOf } from "../app/(screener)/screener/land/spoils.ts";
import { inFrame, PIXEL, reveal } from "../app/(screener)/screener/land/view.ts";
import ko from "../messages/ko.json" with { type: "json" };
import en from "../messages/en.json" with { type: "json" };
import ja from "../messages/ja.json" with { type: "json" };

const cellsOf = (id: LandId) => id === "root" ? CASTLE_CELLS : [LAND_CELLS[id]];
const recipeWith = (...ids: string[]): DiscoveryRecipe => withStar(PROGRESSION_RECIPE, new Set(ids as StarNodeId[]));

test("모든 조건과 키스톤이 지도에서 서로 다른 땅을 하나씩 차지한다", () => {
    const ids: LandId[] = [...STAR_NODES.map(node => node.id), ...KEYSTONE_IDS.map(keystoneLand)];
    const cells = [...ids.map(id => LAND_CELLS[id as Exclude<LandId, "root">]), ...CASTLE_CELLS];
    assert.equal(new Set(cells).size, cells.length);
    assert.equal(Object.keys(LAND_CELLS).length, ids.length);
});

test("빌드에서 이어진 조건은 지도에서도 맞닿아 있다", () => {
    for (const [from, to] of LAND_LINKS) {
        const targets = new Set(cellsOf(to));
        assert.ok(cellsOf(from).some(cell => neighborCells(cell).some(next => targets.has(next))), `${from} - ${to}`);
    }
});

test("같은 조건의 건물은 레벨이 오르면 세 단계로 자라고 키스톤마다 건물이 다르다", () => {
    const pictures = (condition: string) => new Set(STAR_NODES.filter(node => node.condition === condition).map(node => buildingSprite(node.id)));
    for (const condition of ["pbr", "per", "ncav", "roe", "mktcap", "liquid", "w52"]) assert.equal(pictures(condition).size, 3, condition);
    assert.equal(pictures("china").size, 2);
    assert.equal(new Set(KEYSTONE_IDS.map(id => buildingSprite(keystoneLand(id)))).size, KEYSTONE_IDS.length);
});

test("어떤 건물도 내 성보다 크지 않다", () => {
    const size = (id: LandId) => {
        const xs = buildingSprite(id).map(pixel => pixel.x), ys = buildingSprite(id).map(pixel => pixel.y);
        return { width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
    };
    const castle = size("root");
    for (const id of LAND_IDS) assert.ok(size(id).width <= castle.width && size(id).height <= castle.height, id);
});

test("모든 땅은 장비 하나에 속해 재료를 준다", () => {
    for (const node of STAR_NODES) assert.ok(landSkill(node.id), node.id);
});

test("검은 계정 레벨에 따라 스무 가지로 바뀌고 다음 검의 레벨을 안다", () => {
    assert.deepEqual(heroSword(1), { level: 1, next: 3 });
    SWORD_LEVELS.forEach((accountLevel, index) => {
        assert.equal(heroSword(accountLevel).level, index + 1);
        assert.equal(heroSword(accountLevel - 1).level, index);
    });
    assert.deepEqual(heroSword(MAX_LEVEL), { level: SWORD_LEVELS.length, next: null });
});

test("검마다 공격력이 있고 다음 검이 늘 더 강하다", () => {
    assert.equal(SWORD_POWERS.length, SWORD_LEVELS.length);
    SWORD_POWERS.slice(1).forEach((power, index) => assert.ok(power > SWORD_POWERS[index]));
});

test("검은 네 자루마다 등급이 오르고 등급이 오를수록 빛이 넓어진다", () => {
    assert.deepEqual([1, 4, 5, 20].map(level => [swordRank(level).id, swordRank(level).step]), [["common", 1], ["common", 4], ["fine", 1], ["legend", 4]]);
    const glow = SWORD_LEVELS.map((_, index) => swordPicture(index + 1).pixels.filter(pixel => pixel.alpha !== undefined).length);
    assert.deepEqual(glow.slice(0, 4), [0, 0, 0, 0]);
    const ranks = [4, 8, 12, 16, 20].map(level => glow[level - 1]);
    ranks.slice(1).forEach((count, index) => assert.ok(count > ranks[index]));
    for (const { hero } of [ko, en, ja].map(messages => messages.discovery)) assert.deepEqual(Object.keys(hero.tiers), TIERS.map(tier => tier.id));
});

const PLUSES = Array.from({ length: MAX_PLUS + 1 }, (_, plus) => plus as Plus);

test("장비는 두 단계마다 등급이 오르고 등급이 오를수록 빛이 넓어진다", () => {
    assert.deepEqual(PLUSES.map(plus => gearRank(plus).id), ["common", "common", "fine", "fine", "rare", "rare", "epic", "epic", "legend", "legend"]);
    assert.deepEqual(Object.keys(GEAR_MARKS).sort(), HERO_SKILLS.map(skill => skill.id).sort());
    for (const { id } of HERO_SKILLS) {
        const glow = [1, 3, 5, 7, 9].map(plus => gearGlowPicture(id, plus as Plus).pixels.filter(pixel => pixel.alpha !== undefined).length);
        assert.equal(glow[0], 0, id);
        glow.slice(1).forEach((count, index) => assert.ok(count > glow[index], id));
    }
    for (const { id } of HERO_SKILLS) for (const plus of PLUSES) {
        const picture = gearGlowPicture(id, plus), { detail = 1 } = picture;
        assert.deepEqual([picture.width / detail, picture.height / detail], [32, 32], `${id} +${plus}`);
        assert.ok(picture.pixels.every(({ x, y, color }) => x >= 0 && y >= 0 && x < picture.width && y < picture.height && color?.every(Number.isFinite)), `${id} +${plus}`);
    }
});

test("장비와 검은 그림이 모두 다르고 세 언어 이름이 있으며 입으면 모습이 달라진다", () => {
    const skills = HERO_SKILLS;
    const icons = [...skills.flatMap(({ id }) => PLUSES.map(plus => gearPicture(id, plus))), ...SWORD_LEVELS.map((_, index) => swordPicture(index + 1))];
    assert.equal(new Set(icons.map(icon => JSON.stringify(icon.pixels))).size, icons.length);
    for (const { hero } of [ko, en, ja].map(messages => messages.discovery)) {
        assert.deepEqual(Object.keys(hero.gear).sort(), skills.map(skill => skill.id).sort());
        assert.equal(new Set(Object.values(hero.swords)).size, SWORD_LEVELS.length);
    }
    for (const form of ["rookie", "warrior", "mage", "guardian"] as const) {
        const looks = [{}, ...skills.flatMap(({ id }) => PLUSES.map((plus): HeroGear => ({ [id]: plus }))), ...PLUSES.map(plus => Object.fromEntries(skills.map(({ id }) => [id, plus])) as HeroGear)].map(gear => gearedPicture(form, gear));
        assert.equal(new Set(looks.map(look => JSON.stringify(look.pixels))).size, looks.length, form);
        for (const { width, height, pixels } of looks) assert.ok(pixels.every(({ x, y, color }) => x >= 0 && y >= 0 && x < width && y < height && color.every(Number.isFinite)), form);
    }
});

test("모자나 투구를 써도 팔찌와 반지가 보이고, 얼굴과 옆머리는 맨몸과 같은 자리에 그대로 보인다", () => {
    const seen = (form: HeroForm, gear: HeroGear) => new Map(gearedPicture(form, gear).pixels.map(({ x, y, color }) => [`${x},${y}`, String(color)]));
    for (const plus of PLUSES) for (const id of ["roe", "ncav"] as const) assert.notDeepEqual(seen("rookie", { pbr: plus, [id]: plus }), seen("rookie", { pbr: plus }), `${id} +${plus}`);
    const face = Array.from({ length: 6 * 8 }, (_, index) => `${8 + index % 8},${19 + Math.floor(index / 8)}`);
    for (const form of ["rookie", "warrior", "mage", "guardian"] as const) {
        const bare = seen(form, {});
        for (const plus of PLUSES) {
            const worn = seen(form, { pbr: plus });
            for (const spot of face) assert.equal(worn.get(spot), bare.get(spot), `${form} +${plus} ${spot}`);
        }
    }
});

test("땅 3곳부터 공격·방어 한쪽이 4분의 3 이상이면 무사나 파수꾼, 아니면 술사가 된다", () => {
    const form = (...ids: string[]) => heroStance(new Set(ids as LandId[])).form;
    assert.equal(form(), "rookie");
    assert.equal(form("pbr.1", "pbr.2"), "rookie");
    assert.equal(form("pbr.1", "pbr.2", "per.1"), "warrior");
    assert.equal(form("pbr.1", "pbr.2", "per.1", "mktcap.1"), "warrior");
    assert.equal(form("pbr.1", "per.1", "mktcap.1", "roe.1"), "mage");
    assert.equal(form("mktcap.1", "mktcap.2", "roe.1", "pbr.1"), "guardian");
    assert.equal(form("pbr.1", "pbr.2", "key.smallCap"), "rookie");
    const { attack, defence } = heroStance(new Set(STAR_NODES.map(node => node.id)));
    assert.equal(attack + defence, STAR_NODES.length);
});

test("모습이 바뀔 때만 변신을 알리고 새내기로 돌아갈 때는 알리지 않는다", () => {
    const two = recipeWith("pbr.1", "pbr.2"), three = recipeWith("pbr.1", "pbr.2", "per.1");
    assert.deepEqual(spoilsOf(two, three).transform, { from: "rookie", form: "warrior", attack: 3, defence: 0 });
    assert.equal(spoilsOf(three, recipeWith("pbr.1", "pbr.2", "pbr.3", "per.1")).transform, undefined);
    assert.equal(spoilsOf(three, PROGRESSION_RECIPE).transform, undefined);
});

test("네 캐릭터는 크기가 같고 그림이 서로 다르다", () => {
    const pictures = (["rookie", "warrior", "mage", "guardian"] as const).map(heroPicture);
    assert.equal(new Set(pictures.map(({ width, height }) => `${width}x${height}`)).size, 1);
    assert.equal(new Set(pictures.map(({ pixels }) => JSON.stringify(pixels))).size, pictures.length);
    for (const { width, height, pixels } of pictures) assert.ok(pixels.every(({ x, y, color }) => x < width && y < height && color.every(Number.isFinite)));
});

test("전략마다 유물 그림과 세 언어 이름이 있다", () => {
    const names = [ko, en, ja].map(messages => messages.discovery.relics as Record<string, { name: string; reason: string }>);
    for (const { id } of progressionRecords(PROGRESSION_RECIPE)) {
        for (const relics of names) assert.ok(relics[id]?.name && relics[id]?.reason, id);
    }
    const pictures = progressionRecords(PROGRESSION_RECIPE).map(({ id }) => relicPicture(id));
    assert.equal(new Set(pictures.map(({ pixels }) => JSON.stringify(pixels))).size, pictures.length);
    for (const { width, height, pixels } of pictures) assert.ok(pixels.length > 0 && pixels.every(({ x, y, color }) => x >= 0 && y >= 0 && x < width && y < height && color.every(Number.isFinite)));
    for (const relics of names) assert.equal(new Set(Object.values(relics).map(relic => relic.name)).size, progressionRecords(PROGRESSION_RECIPE).length);
});

test("점령으로 찾은 유물의 보너스 합은 늘어난 보상 포인트와 같다", () => {
    let owned: string[] = [];
    let found = 0;
    for (const { requirements } of progressionRecords(PROGRESSION_RECIPE)) {
        const before = recipeWith(...owned);
        owned = [...new Set([...owned, ...requirements.flatMap(({ id, level }) => STAR_NODES.filter(item => item.condition === id && item.level <= level).map(item => item.id))])];
        const after = recipeWith(...owned);
        const { relics } = spoilsOf(before, after);
        if (!relics.length) continue;
        found += relics.length;
        assert.equal(relics.reduce((sum, relic) => sum + relic.bonus, 0), progressionRewards(after).earned - progressionRewards(before).earned);
        assert.deepEqual(spoilsOf(after, after), { relics: [], transform: undefined });
    }
    assert.ok(found > 0);
    assert.deepEqual(spoilsOf(recipeWith(...owned), PROGRESSION_RECIPE).relics, []);
});

test("내 성은 점령한 조건마다 건물 하나를 세우고 끈 조건도 남겨 둔다", () => {
    const recipe = recipeWith("pbr.1", "pbr.2", "per.1");
    const states = (target: DiscoveryRecipe) => castleBuildings("KR", target).map(({ land, level, applied }) => [land, level, applied]).sort();
    assert.deepEqual(states(recipe), [["pbr.2", 2, 2], ["per.1", 1, 1]]);
    assert.deepEqual(states(applyDiscoveryLevel(recipe, "pbr", 1)), [["pbr.2", 2, 1], ["per.1", 1, 1]]);
    assert.deepEqual(states(applyDiscoveryLevel(recipe, "pbr", 0)), [["pbr.2", 2, 0], ["per.1", 1, 1]]);
    assert.deepEqual(castleBuildings("KR", PROGRESSION_RECIPE), []);
});

test("메뉴 지도는 고른 땅과 키스톤만 점령한 땅으로 그리고 모두 화면 안에 담는다", () => {
    const recipe = { ...recipeWith("pbr.1", "mktcap.1", "mktcap.2"), keystone: "smallCap" as const };
    const { owned, reachable } = previewScene("KR", recipe);
    assert.deepEqual([...owned].sort(), ["key.smallCap", "mktcap.1", "mktcap.2", "pbr.1"]);
    assert.equal(reachable.size, 0);
    const area = previewArea(owned);
    for (const id of ["root" as const, ...owned]) {
        const { x, y } = landCenter(id);
        assert.ok(x > area.x && x < area.x + area.width && y > area.y && y < area.y + area.height, id);
    }
});

test("메뉴 지도는 국내 빌드에서 미국 전용 땅을 숨긴다", () => {
    assert.ok(previewScene("KR", recipeWith("pbr.1")).hidden.has("adr.1"));
    assert.equal(previewScene("US", recipeWith("pbr.1")).hidden.size, 0);
});

test("빌드 그림에서 통과한 조건의 땅만 색이 있고 나머지는 회색이다", () => {
    const data = new Uint8ClampedArray(LAND_WIDTH * LAND_HEIGHT * 4), none = new Set<LandId>();
    const owned = new Set<LandId>(["root", "pbr.1"]), failed = new Set<LandId>(["per.1"]);
    drawLand({ data }, landArt(), { owned, reachable: failed, hidden: none, hero: null });
    const colored = (id: LandId) => {
        const { x, y } = landCenter(id);
        return Array.from({ length: 100 }, (_, index) => ((y - 5 + Math.floor(index / 10)) * LAND_WIDTH + x - 5 + index % 10) * 4)
            .some(at => Math.max(data[at], data[at + 1], data[at + 2]) - Math.min(data[at], data[at + 1], data[at + 2]) > 20);
    };
    assert.deepEqual(LAND_IDS.filter(colored).sort(), ["pbr.1", "root"]);
});

const soilOf = (owned: LandId[], sprouting?: Sprouting) => {
    const data = new Uint8ClampedArray(LAND_WIDTH * LAND_HEIGHT * 4);
    paintSoil({ data }, new Set(owned), sprouting);
    return data;
};
const isPainted = (data: Uint8ClampedArray, { x, y }: { x: number; y: number }) => data[(Math.floor(y) * LAND_WIDTH + Math.floor(x)) * 4 + 3] === 255;

test("길은 점령한 땅끼리만 놓이고, 고른 땅까지는 점선으로 미리 보인다", () => {
    const art = landArt();
    const paved = (data: Uint8ClampedArray, from: LandId, to: LandId) => [...art.roads.get(roadKey(from, to))!.paving]
        .filter(([index, color]) => color.every((value, channel) => data[index * 4 + channel] === new Uint8ClampedArray([value])[0])).length;
    const bare = soilOf([]);
    for (const [from, to] of LAND_LINKS) assert.ok(paved(bare, from, to) < 5, `${from} - ${to}`);
    assert.ok(paved(soilOf(["pbr.1"]), "root", "pbr.1") > 40);
    assert.equal(trailTo({ owned: new Set(["pbr.1"]), path: new Set() }).length, 0);
    const line = art.roads.get(roadKey("root", "pbr.1"))!.line, trail = trailTo({ owned: new Set(), path: new Set<LandId>(["pbr.1"]) });
    assert.ok(trail.length > 0 && trail.every(point => line.includes(point)));
});

test("도트 땅은 점령한 칸과 그 옆면에만 칠해지고 맞닿은 칸 사이에는 테두리가 없다", () => {
    const data = soilOf(["pbr.1", "pbr.2"]), rim = "255,196,40";
    assert.deepEqual(LAND_IDS.filter(id => isPainted(data, landCenter(id))).sort(), ["pbr.1", "pbr.2", "root"]);
    const [from, to] = [landCenter("pbr.1"), landCenter("pbr.2")];
    for (let step = 0; step <= 20; step++) {
        const x = Math.round(from.x + (to.x - from.x) * step / 20), y = Math.round(from.y + (to.y - from.y) * step / 20), at = (y * LAND_WIDTH + x) * 4;
        assert.equal(data[at + 3], 255);
        assert.notEqual(String(data.slice(at, at + 3)), rim);
    }
});

test("점령한 땅은 어디서나 같은 높이로 솟는다", () => {
    const wallUnder = (id: LandId) => {
        const data = soilOf([id]), { x, y } = landCenter(id);
        let rows = 0;
        while (isPainted(data, { x, y: y + rows })) rows++;
        return rows;
    };
    const castle = landCenter("root"), isAboveCastle = (id: LandId) => landCenter(id).y < castle.y && Math.abs(landCenter(id).x - castle.x) < CELL_WIDTH * 1.5;
    const heights = LAND_IDS.filter(id => landCells(id).length === 1 && !isAboveCastle(id)).map(wallUnder);
    assert.ok(Math.min(...heights) >= CELL_HEIGHT / 2 + LAND_RISE);
    assert.ok(Math.max(...heights) - Math.min(...heights) <= 1, String([...new Set(heights)]));
});

test("땅 카드에 쓰는 그림에는 고른 땅만 담긴다", () => {
    const data = new Uint8ClampedArray(LAND_WIDTH * LAND_HEIGHT * 4);
    paintLands({ data }, new Set(["pbr.1"]), undefined, boxAround(["pbr.1"]));
    assert.deepEqual(LAND_IDS.filter(id => isPainted(data, landCenter(id))), ["pbr.1"]);
});

test("새 땅은 내 땅과 맞닿은 쪽부터 번지고 끝나면 처음부터 칠한 것과 같다", () => {
    const owned: LandId[] = ["pbr.1", "pbr.2"], lands = new Set<LandId>(["pbr.2"]);
    const { distance, farthest } = sproutDistance(new Set(owned), lands);
    const [from, to] = [landCenter("pbr.1"), landCenter("pbr.2")], along = (share: number) => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
    const half = soilOf(owned, { lands, distance, reach: farthest / 2, progress: .3 });
    assert.ok(isPainted(half, along(.6)));
    assert.ok(!isPainted(half, along(1.35)));
    assert.deepEqual(soilOf(owned, { lands, distance, reach: farthest + 2, progress: 1 }), soilOf(owned));
    const patched = soilOf(owned, { lands, distance, reach: -Infinity, progress: 0 });
    paintSoil({ data: patched }, new Set(owned), { lands, distance, reach: farthest + 2, progress: 1 }, boxAround(lands));
    const { x, y } = landCenter("pbr.2"), at = (y * LAND_WIDTH + x) * 4;
    assert.deepEqual(patched.slice(at, at + 4), soilOf(owned).slice(at, at + 4));
});

test("키스톤 네 곳과 화산·호수만 점령하기 전부터 특별한 색으로 보인다", () => {
    assert.deepEqual(LAND_IDS.filter(isSpecial).sort(), [...KEYSTONE_IDS.map(keystoneLand), ...LANDMARKS.map(mark => mark.land)].sort());
});

test("같은 조건의 땅은 레벨이 오르면 바닥이 세 번 바뀌고 다른 조건과 겹치지 않는다", () => {
    const grounds = ["pbr", "per", "ncav", "roe", "mktcap", "liquid", "w52"].map(condition => STAR_NODES.filter(node => node.condition === condition)
        .sort((a, b) => a.level - b.level).map(node => biomeOf(node.id)).filter((biome, index, all) => biome !== all[index - 1]));
    for (const biomes of grounds) assert.equal(biomes.length, 3);
    assert.equal(new Set(grounds.flat()).size, 21);
});

test("화산과 호수는 빈 칸에 있고 옆 땅을 점령해야만 색이 켜진다", () => {
    const used = new Set<number>([...CASTLE_CELLS, ...Object.values(LAND_CELLS)]), none = new Set<LandId>();
    for (const { land, cells } of LANDMARKS) {
        const beside = new Set(cellsOf(land).flatMap(neighborCells));
        assert.ok(cells.every(cell => !used.has(cell)) && cells.some(cell => beside.has(cell)), land);
        const colored = (owned: LandId[]) => {
            const data = new Uint8ClampedArray(LAND_WIDTH * LAND_HEIGHT * 4);
            drawLand({ data }, landArt(), { owned: new Set(owned), reachable: none, hidden: none, hero: null });
            return cells.map(cellCenter).some(({ x, y }) => {
                const [red, green, blue] = data.subarray((y * LAND_WIDTH + x) * 4);
                return Math.max(red, green, blue) - Math.min(red, green, blue) > 12;
            });
        };
        assert.equal(colored(LAND_IDS.filter(id => id !== land)), false, land);
        assert.equal(colored([land]), true, land);
    }
});

test("누른 땅이 이미 보이면 지도는 움직이지 않는다", () => {
    const size = { width: 390, height: 724 };
    const castle = landCenter("root");
    const view = { x: castle.x + 20, y: castle.y + 40, zoom: 1 };
    assert.deepEqual(reveal(view, castle, size, 280), view);
});

test("창에 가려질 땅을 누르면 배율은 두고 창 위로 보일 만큼만 옮긴다", () => {
    const size = { width: 390, height: 724 };
    const castle = landCenter("root");
    const view = { x: castle.x, y: castle.y - 140, zoom: 1 };
    const next = reveal(view, castle, size, 280);
    const onScreen = (castle.y - next.y) * next.zoom * PIXEL + size.height / 2;
    assert.equal(next.x, view.x);
    assert.equal(next.zoom, view.zoom);
    assert.ok(onScreen < size.height - 280 && onScreen > size.height / 2, String(onScreen));
});

test("넓은 화면에서 옮긴 지도는 땅 끝을 넘지 않는다", () => {
    const size = { width: 798, height: 736 };
    for (const id of LAND_IDS) {
        const next = reveal(inFrame({ x: LAND_WIDTH / 2, y: LAND_HEIGHT / 2, zoom: 1 }, size), landCenter(id), size, 0);
        assert.deepEqual(inFrame(next, size), next, id);
    }
});

test("영웅이 설 수 있는 모든 땅에 캐릭터창 배경 그림이 있다", () => {
    const folder = new URL("../app/(screener)/screener/", import.meta.url), css = readFileSync(new URL("components/land.module.css", folder), "utf8");
    for (const terrain of new Set(LAND_IDS.map(terrainOf))) {
        assert.ok(css.includes(`[data-terrain="${terrain}"]::after { background-image: url("../land/scenes/${terrain}.png")`), terrain);
        assert.ok(existsSync(new URL(`land/scenes/${terrain}.png`, folder)), terrain);
    }
});

test('성 마을은 배경 그림 위에 건물만 그려 빈 자리는 비워 둔다', () => {
    const folder = new URL("../app/(screener)/screener/", import.meta.url), css = readFileSync(new URL("components/land.module.css", folder), "utf8");
    const image = { data: new Uint8ClampedArray(SCENE_WIDTH * SCENE_HEIGHT * 4) };
    const alpha = (x: number, y: number) => image.data[(y * SCENE_WIDTH + x) * 4 + 3];
    drawTown(image, ['pbr.1'], () => 1);
    assert.equal(alpha(0, 0), 0);
    assert.equal(alpha(59, 85), 255);
    drawTown(image, [], () => 1);
    assert.equal(alpha(59, 85), 0);
    assert.ok(css.includes('url("../land/scenes/town.png")'));
    assert.ok(existsSync(new URL('land/scenes/town.png', folder)));
});
