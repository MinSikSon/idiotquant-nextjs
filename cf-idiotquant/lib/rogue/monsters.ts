
import { tr } from "@/lib/rogue/i18n";
import {
    Rng,
} from "./rng";
import { SHOPKEEPER } from "./shop";
import {
    type Monster,
    type MonsterDef,
    type SpiritBond,
    type SpiritElement,
} from "./types";

export const MONSTERS: Record<string, MonsterDef> = {
    A: { ch: "A", get name() { return tr("rogueMonsters.MONSTERS.A.name"); }, exp: 20, level: 5, armor: 2, hp: 22, corpseWeight: 1000, damage: ["0d0", "0d0"], mean: true, traits: ["M"], get special() { return tr("rogueMonsters.MONSTERS.A.special"); } },
    B: { ch: "B", get name() { return tr("rogueMonsters.MONSTERS.B.name"); }, exp: 1, level: 1, armor: 3, hp: 4, corpseSize: "tiny", corpseWeight: 30, damage: ["1d2"], mean: false, traits: ["F"] },
    C: { ch: "C", get name() { return tr("rogueMonsters.MONSTERS.C.name"); }, exp: 17, level: 4, armor: 4, hp: 18, corpseSize: "large", corpseWeight: 2500, damage: ["1d2", "1d5", "1d5"], mean: false },
    D: { ch: "D", get name() { return tr("rogueMonsters.MONSTERS.D.name"); }, exp: 5000, level: 10, armor: -1, hp: 45, corpseSize: "large", corpseWeight: 4500, damage: ["1d8", "1d8", "3d10"], mean: true, traits: ["M"] },
    E: { ch: "E", get name() { return tr("rogueMonsters.MONSTERS.E.name"); }, exp: 2, level: 1, armor: 7, hp: 4, corpseWeight: 1800, damage: ["1d2"], mean: true },
    F: { ch: "F", get name() { return tr("rogueMonsters.MONSTERS.F.name"); }, exp: 80, level: 8, armor: 3, hp: 36, corpseSize: "large", corpseWeight: 1000, damage: ["1d6", "0d0"], mean: true, traits: ["M"], still: true, get special() { return tr("rogueMonsters.MONSTERS.F.special"); } },
    G: { ch: "G", get name() { return tr("rogueMonsters.MONSTERS.G.name"); }, exp: 2000, level: 13, armor: 2, hp: 58, corpseSize: "large", corpseWeight: 1500, damage: ["4d3", "3d5"], mean: true, traits: ["M", "F", "R"] },
    H: { ch: "H", get name() { return tr("rogueMonsters.MONSTERS.H.name"); }, exp: 3, level: 1, armor: 5, hp: 4, corpseWeight: 1000, damage: ["1d8"], mean: true },
    I: { ch: "I", get name() { return tr("rogueMonsters.MONSTERS.I.name"); }, exp: 15, level: 1, armor: 9, hp: 4, corpseWeight: 0, damage: ["0d0"], mean: false, get special() { return tr("rogueMonsters.MONSTERS.I.special"); } },
    J: { ch: "J", get name() { return tr("rogueMonsters.MONSTERS.J.name"); }, exp: 3000, level: 15, armor: 6, hp: 68, corpseSize: "large", corpseWeight: 1300, damage: ["2d12", "2d4"], mean: false },
    K: { ch: "K", get name() { return tr("rogueMonsters.MONSTERS.K.name"); }, exp: 1, level: 1, armor: 7, hp: 4, corpseSize: "tiny", corpseWeight: 30, damage: ["1d4"], mean: true, traits: ["M", "F"] },
    L: { ch: "L", get name() { return tr("rogueMonsters.MONSTERS.L.name"); }, exp: 10, level: 3, armor: 8, hp: 14, corpseWeight: 60, damage: ["0d0"], mean: false, get special() { return tr("rogueMonsters.MONSTERS.L.special"); } },
    M: { ch: "M", get name() { return tr("rogueMonsters.MONSTERS.M.name"); }, exp: 200, level: 8, armor: 2, hp: 36, generationFrequency: 1, corpseWeight: 1450, damage: ["3d4", "3d4", "2d5"], mean: true, traits: ["M"] },
    N: { ch: "N", get name() { return tr("rogueMonsters.MONSTERS.N.name"); }, exp: 37, level: 3, armor: 9, hp: 14, corpseWeight: 600, damage: ["0d0"], mean: false, get special() { return tr("rogueMonsters.MONSTERS.N.special"); } },
    O: { ch: "O", get name() { return tr("rogueMonsters.MONSTERS.O.name"); }, exp: 5, level: 1, armor: 6, hp: 4, corpseWeight: 850, damage: ["1d8"], mean: false, traits: ["G"] },
    P: { ch: "P", get name() { return tr("rogueMonsters.MONSTERS.P.name"); }, exp: 120, level: 8, armor: 3, hp: 36, corpseWeight: 0, damage: ["4d4"], mean: false, traits: ["I", "S"], invisible: true },
    Q: { ch: "Q", get name() { return tr("rogueMonsters.MONSTERS.Q.name"); }, exp: 15, level: 3, armor: 3, hp: 14, corpseWeight: 1800, damage: ["1d5", "1d5"], mean: true, traits: ["M"] },
    R: { ch: "R", get name() { return tr("rogueMonsters.MONSTERS.R.name"); }, exp: 9, level: 2, armor: 3, hp: 9, corpseWeight: 100, damage: ["1d6"], mean: true, traits: ["M"] },
    S: { ch: "S", get name() { return tr("rogueMonsters.MONSTERS.S.name"); }, exp: 2, level: 1, armor: 5, hp: 4, corpseWeight: 100, damage: ["1d3"], mean: true, traits: ["M"] },
    T: { ch: "T", get name() { return tr("rogueMonsters.MONSTERS.T.name"); }, exp: 120, level: 6, armor: 4, hp: 27, corpseSize: "large", corpseWeight: 800, damage: ["1d8", "1d8", "2d6"], mean: true, traits: ["R", "M"] },
    U: { ch: "U", get name() { return tr("rogueMonsters.MONSTERS.U.name"); }, exp: 190, level: 7, armor: -2, hp: 32, corpseWeight: 1450, damage: ["1d9", "1d9", "2d9"], mean: true, traits: ["M"] },
    V: { ch: "V", get name() { return tr("rogueMonsters.MONSTERS.V.name"); }, exp: 350, level: 8, armor: 1, hp: 36, corpseWeight: 1450, damage: ["1d10"], mean: true, traits: ["R", "M", "S"] },
    W: { ch: "W", get name() { return tr("rogueMonsters.MONSTERS.W.name"); }, exp: 55, level: 5, armor: 4, hp: 22, generationFrequency: 1, corpseWeight: 0, damage: ["1d6", "0d0"], mean: false, traits: ["S"], get special() { return tr("rogueMonsters.MONSTERS.W.special"); } },
    X: { ch: "X", get name() { return tr("rogueMonsters.MONSTERS.X.name"); }, exp: 100, level: 7, armor: 7, hp: 32, corpseWeight: 600, damage: ["4d4"], mean: false },
    Y: { ch: "Y", get name() { return tr("rogueMonsters.MONSTERS.Y.name"); }, exp: 50, level: 4, armor: 6, hp: 18, corpseSize: "large", corpseWeight: 1600, damage: ["1d6", "1d6"], mean: false },
    Z: { ch: "Z", get name() { return tr("rogueMonsters.MONSTERS.Z.name"); }, exp: 6, level: 2, armor: 8, hp: 9, corpseWeight: 1450, damage: ["1d8"], mean: true, traits: ["M", "S"] },
    p: { ch: "p", get name() { return tr("rogueMonsters.MONSTERS.p.name"); }, exp: 180, level: 10, armor: 6, hp: 45, corpseWeight: 900, damage: ["3d8"], mean: false, traits: ["D"] },
};

/**
 * Rogue 몬스터 난이도 순서 — 1부터 26까지의 자리에 글자가 하나씩 있다.
 *
 * 원작의 `lvl_mons` 와 같은 장치다. 층수가 이 표의 자리를 고르므로 **깊이가 곧 난이도**가
 * 되고, 표를 고치는 것만으로 곡선이 움직인다.
 */
const LVL_MONS = "KEBHISORZLNQCYAWTUXFMPVDGJ".split("");

export function randomMonsterChar(depth: number, rng: Rng): string {
    if (depth >= 14 && rng.rnd(100) < 6) return "p";
    let d = depth + (rng.rnd(10) - 6);
    if (d < 1) d = rng.rnd(5) + 1;
    if (d > 26) d = rng.rnd(5) + 22;
    return LVL_MONS[Math.min(25, Math.max(0, d - 1))];
}

export function shouldDropCorpse(def: MonsterDef, rng: Rng): boolean {
    if (def.corpseSize === "large") return true;

    const tiny = def.corpseSize === "tiny";
    const rare = (def.generationFrequency ?? 2) < 2;
    const denominator = 2 + Number(tiny) + Number(rare);
    return rng.rnd(denominator) === 0;
}

function ranksAt(depth: number): Set<number> {
    const out = new Set<number>();
    for (let roll = 0; roll < 10; roll++) {
        let d = depth + (roll - 6);
        if (d < 1) {
            for (let r = 1; r <= 5; r++) out.add(Math.min(25, Math.max(0, r - 1)));
            continue;
        }
        if (d > 26) {
            for (let r = 22; r <= 26; r++) out.add(Math.min(25, Math.max(0, r - 1)));
            continue;
        }
        out.add(Math.min(25, Math.max(0, d - 1)));
    }
    return out;
}

export function depthRange(ch: string): { min: number; max: number } | null {
    if (ch === "p") return { min: 14, max: 26 };
    const rank = LVL_MONS.indexOf(ch);
    if (rank < 0) return null;
    let min = Infinity;
    let max = -Infinity;
    for (let depth = 1; depth <= 26; depth++) {
        if (!ranksAt(depth).has(rank)) continue;
        min = Math.min(min, depth);
        max = Math.max(max, depth);
    }
    return Number.isFinite(min) ? { min, max } : null;
}

let nextId = 1;

export function monsterName(m: Monster): string {
    if (m.champion) {
        const prefixMap: Record<string, string> = {
            blazing: tr("rogueMonsters.monsterName.m1"),
            shadow: tr("rogueMonsters.monsterName.m2"),
            gilded: tr("rogueMonsters.monsterName.m3"),
            swift: tr("rogueMonsters.monsterName.m4"),
            vampiric: tr("rogueMonsters.monsterName.m5"),
        };
        const p = prefixMap[m.champion] ?? "";
        return p ? `${p} ${m.def.name}` : m.def.name;
    }
    return m.def.name;
}

export const SPIRIT_CH = "E";

export const SPIRIT_NAMES: Record<SpiritElement, string> = {
    get fire() { return tr("rogueMonsters.SPIRIT_NAMES.fire"); },
    get water() { return tr("rogueMonsters.SPIRIT_NAMES.water"); },
    get air() { return tr("rogueMonsters.SPIRIT_NAMES.air"); },
    get earth() { return tr("rogueMonsters.SPIRIT_NAMES.earth"); },
};

export const SPIRIT_GLYPHS: Record<SpiritElement, string> = {
    fire: "△",
    water: "▽",
    air: "≈",
    earth: "■",
};

export const SPIRIT_VERBS: Record<SpiritElement, string> = {
    get fire() { return tr("rogueMonsters.SPIRIT_VERBS.fire"); },
    get water() { return tr("rogueMonsters.SPIRIT_VERBS.water"); },
    get air() { return tr("rogueMonsters.SPIRIT_VERBS.air"); },
    get earth() { return tr("rogueMonsters.SPIRIT_VERBS.earth"); },
};

export function spiritDef(bond: SpiritBond): MonsterDef {
    const level = Math.max(1, bond.level);
    const element = SPIRIT_NAMES[bond.element] ? bond.element : "fire";
    const dice = { fire: "2d6", water: "1d8", air: "1d6", earth: "1d6" }[element];
    const base = { fire: 6 + 3 * level, water: 6 + 3 * level, air: 4 + 2 * level, earth: 10 + 4 * level }[element];
    const hp = bond.advanced && element === "earth" ? Math.floor(base * 1.5) : base;
    return {
        ch: SPIRIT_CH,
        name: SPIRIT_NAMES[element],
        exp: 0,
        level: level + 2,
        armor: element === "earth" ? 2 : 5,
        hp,
        damage: bond.advanced && element === "fire" ? [dice, dice] : [dice],
        mean: true,
    };
}

export function summonSpiritAt(bond: SpiritBond, x: number, y: number): Monster {
    const def = spiritDef(bond);
    return { def, x, y, hp: def.hp, maxHp: def.hp, awake: true, id: nextId++, speed: 0, cancelled: false, spirit: bond };
}

export function spawnMonster(ch: string, x: number, y: number, rng: Rng, champion?: Monster["champion"]): Monster {
    const def = ch === SHOPKEEPER.ch ? SHOPKEEPER : MONSTERS[ch] ?? MONSTERS.B;
    let hp = Math.max(1, def.hp);
    if (champion) {
        hp = Math.round(hp * 1.5);
    }
    void rng;
    return {
        def,
        x,
        y,
        hp,
        maxHp: hp,
        awake: champion ? true : def.mean,
        id: nextId++,
        speed: champion === "swift" ? 1 : ch === "p" ? -1 : 0,
        fleeTurns: 0,
        cancelled: false,
        champion,
    };
}

export function resetMonsterIds(): void {
    nextId = 1;
}
