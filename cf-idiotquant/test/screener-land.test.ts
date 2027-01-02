import assert from "node:assert/strict";
import { SCENE_HEIGHT, SCENE_WIDTH, drawTown } from '@/app/(screener)/screener/land/town';
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { applyDiscoveryLevel, KEYSTONE_IDS, PROGRESSION_RECIPE, canReachRecipe, foundRelics, LANE_REWARD, VEIN_REWARD, progressionRecords, progressionRewards, recipeNodes, withStar, type DiscoveryRecipe } from "../app/(screener)/screener/discovery.ts";
import { EMPTY_STAR, STAR_NODES, allocateStar, starNode, type StarNodeId } from "../app/(screener)/screener/starBuild.ts";
import { CASTLE_CELLS, ISLE_CELL, LAND_CELLS, LAND_HEIGHT, LAND_IDS, LAND_LINKS, LAND_WIDTH, CELL_HEIGHT, CELL_WIDTH, cellCenter, keystoneLand, landCenter, neighborCells, type LandId } from "../app/(screener)/screener/land/grid.ts";
import { cartsOn, crossingsFor, trailsFor } from "../app/(screener)/screener/land/links.ts";
import { relicSpots } from "../app/(screener)/screener/land/relicSpots.ts";
import { drawLand } from "../app/(screener)/screener/land/scene.ts";
import { MAP_SPRITES } from "../app/(screener)/screener/land/mapSprites.ts";
import { GROWING, HEX_RADIUS, HEX_WIDTH, VEINS, buildingOn, castleSteps, conditionOf, gloomAt, grownBetween, growthStage, isIsland, isSea, isSpecial, landCells, landMiddle, landOn, laneCourse, mapCell, pathBetween, seaLane, tileTextShift, veinLands, type VeinKind } from "../app/(screener)/screener/land/realm.ts";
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

test("점령으로 찾은 유물의 보너스 합은 길 보너스를 뺀 늘어난 보상 포인트와 같다", () => {
    let owned: string[] = [];
    let found = 0;
    for (const { requirements } of progressionRecords(PROGRESSION_RECIPE)) {
        const before = recipeWith(...owned);
        owned = [...new Set([...owned, ...requirements.flatMap(({ id, level }) => STAR_NODES.filter(item => item.condition === id && item.level <= level).map(item => item.id))])];
        const after = recipeWith(...owned);
        const { relics } = spoilsOf(before, after);
        if (!relics.length) continue;
        found += relics.length;
        const now = progressionRewards(after), then = progressionRewards(before);
        assert.equal(relics.reduce((sum, relic) => sum + relic.bonus, 0), now.earned - then.earned - (now.routePoints - then.routePoints));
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

test("메뉴 지도는 다른 나라 전용 땅을 숨긴다", () => {
    const korea = previewScene("KR", recipeWith("pbr.1")).hidden, america = previewScene("US", recipeWith("pbr.1")).hidden;
    assert.deepEqual([korea.has("adr.1"), korea.has("revenue.1")], [true, false]);
    assert.deepEqual([america.has("adr.1"), america.has("revenue.1")], [false, true]);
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

const ownedLands = (...ids: LandId[]) => new Set<LandId>(ids);

test("고른 땅까지 가는 길은 점선으로 미리 보이고 칸 이름을 가리지 않는다", () => {
    assert.equal(trailTo({ owned: ownedLands("pbr.1"), path: ownedLands() }).length, 0);
    const trail = trailTo({ owned: ownedLands("pbr.1"), path: ownedLands("pbr.2", "pbr.4") });
    assert.ok(trail.length > 0);
    for (const id of ["pbr.1", "pbr.2", "pbr.4"] as const) {
        const { x, y } = landCenter(id);
        assert.ok(trail.every(point => Math.hypot(point.x - x, point.y - y) > 14), id);
    }
});

test("모든 땅에 지도 그림이 있고 쓰는 그림은 모두 그림표에 있다", () => {
    const drawn = new Set(["contrarian", "deepValue", "quality", "smallCap", "volcano", "explorer"]);
    for (const id of LAND_IDS) {
        const puts = buildingOn(id);
        assert.ok(puts.length > 0, id);
        for (const { name } of puts) assert.ok(drawn.has(name) || name in MAP_SPRITES, `${id}: ${name}`);
    }
    for (const file of ["land", "grown", "ground", "ships"]) assert.ok(existsSync(new URL(`../public/images/map/${file}.webp`, import.meta.url)), file);
});

test("같은 조건의 땅을 3곳, 6곳 점령하면 대표 건물이 한 단계씩 커진다", () => {
    const capture = (condition: string, count: number) => ownedLands(...STAR_NODES.filter(node => node.condition === condition).slice(0, count).map(node => node.id));
    assert.deepEqual([1, 2, 3, 5, 6].map(count => growthStage(capture("pbr", count), "pbr.1")), [0, 0, 1, 1, 2]);
    assert.equal(growthStage(capture("pbr", 6), "pbr.2"), 0);
    assert.equal(growthStage(capture("pbr", 6), "per.1"), 0);
    assert.deepEqual(grownBetween(capture("roe", 2), capture("roe", 3)), ["roe.1"]);
    assert.deepEqual(grownBetween(capture("roe", 3), capture("roe", 4)), []);
    assert.deepEqual(grownBetween(capture("roe", 3), capture("roe", 2)), []);
    assert.deepEqual(grownBetween(capture("liquid", 5), capture("liquid", 6)), ["liquid.1"]);
    for (const id of Object.keys(GROWING) as LandId[]) {
        assert.ok(buildingOn(id).some(put => put.name === GROWING[id]!.name), id);
        for (const stage of [1, 2] as const) assert.ok(buildingOn(id, stage).every(({ name }) => name in MAP_SPRITES), id);
    }
});

test("찾은 유물만 점령한 땅에 겹치지 않게 전시한다", () => {
    const all = progressionRecords(PROGRESSION_RECIPE).map(({ id }) => id);
    assert.deepEqual(foundRelics(PROGRESSION_RECIPE), []);
    assert.deepEqual(relicSpots([], LAND_IDS), []);
    const everywhere = relicSpots(all, LAND_IDS);
    assert.deepEqual(everywhere.map(({ id }) => id), all);
    assert.equal(new Set(everywhere.map(({ x, y }) => `${x},${y}`)).size, all.length);
    const isInside = (land: LandId, x: number, y: number) => landCells(land).some(cell => {
        const middle = mapCell(cell), across = Math.abs(x - middle.x);
        return across <= HEX_WIDTH / 2 && Math.abs(y - middle.y) <= HEX_RADIUS - across / Math.sqrt(3);
    });
    for (const { id, land, x, y } of everywhere) assert.ok(isInside(land, x - 16, y) && isInside(land, x + 16, y), id);
    const few: LandId[] = ["liquid.1", "per.2", "pbr.1"];
    assert.deepEqual(relicSpots(["graham_number", "low_pbr"], few).map(({ id, land }) => [id, land]), [["graham_number", "per.2"], ["low_pbr", "pbr.1"]]);
    assert.deepEqual(relicSpots(["graham_number"], ["liquid.1"]), []);
});

test("뱃길이 열리면 보너스를 한 번 준다", () => {
    const lane = ["liquid.1", "liquid.2", "mktcap.6", "mktcap.5"] as const;
    const open = withStar(PROGRESSION_RECIPE, new Set(lane)), shut = withStar(PROGRESSION_RECIPE, new Set(lane.slice(0, 3)));
    assert.equal(progressionRewards(shut).isLaneOpen, false);
    assert.equal(progressionRewards(open).earned - progressionRewards(shut).earned, LANE_REWARD);
    assert.ok(canReachRecipe(open, lane.length));
    assert.ok(!canReachRecipe(open, lane.length - 1));
    const further = withStar(PROGRESSION_RECIPE, new Set([...lane, "pbr.1", "per.1"]));
    assert.ok(canReachRecipe(further, lane.length));
    assert.ok(spoilsOf(shut, open).relics.every(relic => relic.bonus < LANE_REWARD));
});

test("같은 지표의 첫 땅과 마지막 땅을 이으면 길마다 보너스를 한 번 준다", () => {
    for (const kind of Object.keys(VEINS) as VeinKind[]) {
        const { from, to } = VEINS[kind], route = veinLands(kind, new Set(STAR_NODES.filter(node => node.condition === conditionOf(from)).map(node => node.id))) as StarNodeId[];
        assert.deepEqual([route[0], route.at(-1)], [from, to], kind);
        const start = allocateStar(EMPTY_STAR, route[0], 99), open = withStar(PROGRESSION_RECIPE, new Set([...start, ...route]));
        const shut = withStar(PROGRESSION_RECIPE, new Set([...start, ...route.slice(0, -1)]));
        assert.deepEqual([progressionRewards(shut).veins, progressionRewards(open).veins], [[], [kind]], kind);
        assert.equal(progressionRewards(open).routePoints - progressionRewards(shut).routePoints, VEIN_REWARD, kind);
        const found = spoilsOf(shut, open).relics.reduce((sum, relic) => sum + relic.bonus, 0);
        assert.equal(progressionRewards(open).earned - progressionRewards(shut).earned, found + VEIN_REWARD, kind);
        assert.ok(canReachRecipe(open, recipeNodes(open).size), kind);
    }
});

test("길을 먼저 이어 받은 보너스로 더 먼 땅까지 간 빌드도 열린다", () => {
    const route = ["pbr.1", "pbr.2", "pbr.4", "pbr.6", "pbr.9"] as const, further = withStar(PROGRESSION_RECIPE, new Set([...route, "per.1", "clean.1"]));
    assert.ok(canReachRecipe(further, route.length));
    assert.ok(!canReachRecipe(further, 1));
});

test("떨어진 첫 땅과 마지막 땅은 길이 아니다", () => {
    assert.deepEqual(veinLands("lava", new Set<LandId>(["pbr.1", "pbr.9"])), []);
});

test("코스피 섬은 어느 땅도 쓰지 않는 바깥 칸에 있다", () => {
    assert.equal(landOn(ISLE_CELL), undefined);
    assert.ok(neighborCells(ISLE_CELL).every(cell => landOn(cell) === undefined));
});

test("성에서 먼 땅일수록 어두워지고 성 옆은 밝다", () => {
    for (const id of LAND_IDS.filter(id => castleSteps(id) <= 1)) assert.ok(gloomAt(landMiddle(id)) < .1, id);
    for (const id of LAND_IDS.filter(id => castleSteps(id) >= 5)) assert.ok(gloomAt(landMiddle(id)) > .6, id);
});

test("거래대금 땅은 모두 바다이고 섬은 바다를 건너야 닿는 시총 땅이다", () => {
    for (const node of STAR_NODES.filter(node => node.condition === "liquid")) assert.ok(isSea(node.id), node.id);
    const islands = STAR_NODES.filter(node => isIsland(node.id));
    assert.equal(islands.length, 6);
    const isDry = (id: LandId) => !isSea(id);
    for (const { id, condition } of islands) {
        assert.equal(condition, "mktcap");
        assert.equal(pathBetween("root", id, isDry).length, 0, id);
    }
});

test("교역 부두와 해상 원정 관문을 점령한 바다로 이어야만 뱃길이 열린다", () => {
    const west: LandId[] = ["liquid.1", "liquid.2", "liquid.3", "liquid.4", "liquid.6", "liquid.8"];
    assert.deepEqual(seaLane(ownedLands(...west)), west);
    assert.deepEqual(seaLane(ownedLands(...west.filter(id => id !== "liquid.6"))), []);
    assert.deepEqual(seaLane(ownedLands(...west.slice(1))), []);
    const course = laneCourse(west);
    assert.ok(course.length > 50);
    for (const [index, point] of course.slice(1).entries()) assert.ok(Math.hypot(point.x - course[index].x, point.y - course[index].y) < 6);
    const byCaps = seaLane(ownedLands("liquid.1", "liquid.2", "mktcap.6", "mktcap.5"));
    assert.equal(byCaps[0], "liquid.1");
    assert.equal(byCaps.at(-1), "mktcap.5");
});

test("맞닿은 점령지는 모두 길로 이어지고 바다 건너 먼 땅에는 돌다리가 놓인다", () => {
    const coast: LandId[] = ["root", "w52.1", "mktcap.1", "mktcap.2", "mktcap.3", "liquid.1", "liquid.2"];
    const noRoads = new Map();
    assert.ok(trailsFor(coast, noRoads).some(({ from, to }) => from === "mktcap.1" && to === "mktcap.2"));
    assert.ok(trailsFor(coast, noRoads).every(({ from, to }) => !isSea(from) && !isSea(to)));
    const [bridge, ...others] = crossingsFor(coast);
    assert.deepEqual([bridge.from, bridge.to, bridge.over, others.length], ["w52.1", "mktcap.3", "liquid.2", 0]);
    assert.deepEqual(crossingsFor(coast.filter(id => id !== "liquid.2")), []);
    const everywhere = crossingsFor(LAND_IDS);
    for (const { over } of everywhere) assert.ok(buildingOn(over).every(({ name }) => ["fisher", "explorer", "buoy"].includes(name)), over);
});

test("수레는 다섯 대까지만 다니고 길이 없으면 없다", () => {
    const trails = trailsFor(LAND_IDS, new Map());
    assert.equal(cartsOn(trails).length, 5);
    assert.equal(cartsOn(trails.slice(0, 1)).length, 1);
    assert.deepEqual(cartsOn([]), []);
});

test("벽에 윗부분이 가리는 칸은 이름을 아래로 내린다", () => {
    assert.equal(tileTextShift("pbr.4", ownedLands()), 0);
    assert.equal(tileTextShift("clean.1", ownedLands()), 4.5);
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
