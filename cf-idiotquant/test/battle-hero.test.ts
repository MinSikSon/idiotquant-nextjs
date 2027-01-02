import assert from "node:assert/strict";
import test from "node:test";
import { battlePicture } from "@/app/(screener)/screener/land/battleHero";
import type { Plus } from "@/app/(screener)/screener/land/forge";
import type { HeroGear } from "@/app/(screener)/screener/land/heroes";
import { pixelsOf } from "@/app/(screener)/screener/land/drawing";
import { WORN_GEAR } from "@/app/(screener)/screener/land/gearDrawings";
import { HERO_SKILLS, type HeroForm } from "@/app/(screener)/screener/land/skills";

const FORMS: readonly HeroForm[] = ["rookie", "warrior", "mage", "guardian"];
const PLUSES: readonly Plus[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const SWORDS = Array.from({ length: 20 }, (_, index) => index + 1);
const EYES = ["20,24", "21,24", "24,24", "25,24", "20,25", "21,25", "24,25", "25,25"];
const BROW = 23;

const seen = (form: HeroForm, gear: HeroGear, sword = 1) =>
    new Map(battlePicture(form, gear, sword).pixels.map(({ x, y, color }) => [`${x},${y}`, String(color)]));

test("전투 캐릭터는 장비 하나하나와 검 단계마다 모습이 다르고 칸 밖으로 나가지 않는다", () => {
    for (const form of FORMS) {
        const gears: HeroGear[] = [{}, ...HERO_SKILLS.flatMap(({ id }) => PLUSES.map(plus => ({ [id]: plus })))];
        const pictures = [...gears.map(gear => battlePicture(form, gear, 1)), ...SWORDS.slice(1).map(sword => battlePicture(form, {}, sword))];
        for (const { width, height, pixels } of pictures) {
            assert.ok(pixels.every(({ x, y, color }) => x >= 0 && x < width && y >= 0 && y < height && color.every(Number.isFinite)), form);
        }
        assert.equal(new Set(pictures.map(({ pixels }) => JSON.stringify(pixels))).size, pictures.length, form);
    }
});

test("모자나 투구를 써도 두 눈은 맨머리와 같은 자리에 보인다", () => {
    for (const form of FORMS) {
        const bare = seen(form, {});
        for (const plus of PLUSES) {
            const worn = seen(form, { pbr: plus });
            for (const eye of EYES) assert.equal(worn.get(eye), bare.get(eye), `${form} +${plus} ${eye}`);
        }
    }
});

test("모자와 투구 밖으로 이마 위 머리카락이 튀어나오지 않는다", () => {
    const columns = (gear: HeroGear, row: number) => [...seen("rookie", gear).keys()].map(spot => spot.split(",").map(Number)).filter(([x, y]) => y === row && x < 30).map(([x]) => x);
    for (const plus of PLUSES) {
        const brim = columns({ pbr: plus }, BROW - 1), below = columns({ pbr: plus }, BROW);
        assert.ok(Math.min(...brim) <= Math.min(...below) && Math.max(...brim) >= Math.max(...below), `+${plus} ${Math.min(...brim)}-${Math.max(...brim)} ${Math.min(...below)}-${Math.max(...below)}`);
    }
});

test("모자와 투구의 몸통은 원래 그림 그대로 얹는다", () => {
    for (const plus of PLUSES) {
        const hat = pixelsOf(WORN_GEAR.pbr[plus]), worn = seen("rookie", { pbr: plus });
        for (const { x, y, color } of hat.filter(pixel => pixel.y < 16)) assert.equal(worn.get(`${x + 10},${y + 5}`), String(color), `+${plus} ${x},${y}`);
    }
});
