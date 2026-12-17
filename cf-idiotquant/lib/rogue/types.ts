
export const MAP_W = 80;
export const MAP_H = 22;

export const AMULET_LEVEL = 26;

export type Tile =
    | 0
    | 1
    | 2
    | 3
    | 4
    | 5
    | 6
    | 7
    | 8
    | 9;

export const T = {
    ROCK: 0 as Tile,
    FLOOR: 1 as Tile,
    WALL_H: 2 as Tile,
    WALL_V: 3 as Tile,
    DOOR: 4 as Tile,
    CORRIDOR: 5 as Tile,
    STAIRS: 6 as Tile,
    PASSAGE: 7 as Tile,
    SECRET: 8 as Tile,
    POOL: 9 as Tile,
} as const;

export function walkable(t: Tile): boolean {
    return t === T.FLOOR || t === T.DOOR || t === T.CORRIDOR || t === T.STAIRS || t === T.PASSAGE || t === T.POOL;
}

export interface Pos {
    x: number;
    y: number;
}

export interface Room {
    x: number;
    y: number;
    w: number;
    h: number;
    dark: boolean;
    gone: boolean;
    maze: boolean;
    /**
     * **금고** — 문도 복도도 없이 바위에 둘러싸인 방. 굴착 지팡이로 뚫어야만 들어간다.
     *
     * 이 표가 있어야 「층은 반드시 다 이어져야 한다」를 **느슨하게 만들지 않고** 예외를
     * 둘 수 있다. 연결성 자물쇠는 금고만 콕 집어 빼고 나머지에는 그대로 걸린다
     * (`test/rogue-mapshape.test.ts`). 계단·모루·증표는 여기 **절대** 안 놓는다.
     */
    vault?: boolean;
}

export interface MonsterDef {
    ch: string;
    name: string;
    exp: number;
    level: number;
    armor: number;
    hp: number;
    corpseWeight?: number;
    corpseSize?: "tiny" | "small" | "medium" | "large";
    generationFrequency?: number;
    damage: string[];
    mean: boolean;
    traits?: MonsterTrait[];
    invisible?: boolean;
    still?: boolean;
    special?: string;
}

export type MonsterTrait = "M" | "F" | "R" | "G" | "I" | "S" | "D";

export type ChampionPrefix = "blazing" | "shadow" | "gilded" | "swift" | "vampiric";

export interface Monster {
    def: MonsterDef;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    awake: boolean;
    id: number;
    speed: number;
    cancelled: boolean;
    champion?: ChampionPrefix;
    rewardExp?: number;
    splitNewborn?: boolean;
    altarGuardian?: boolean;
    burnTurns?: number;
    burnBy?: number;
    frozenTurns?: number;
    fleeTurns?: number;
    target?: number;
    shk?: boolean;
    spirit?: SpiritBond;
}

export type SpiritElement = "fire" | "water" | "air" | "earth";

export interface SpiritBond {
    owner: number;
    turns: number;
    element: SpiritElement;
    level: number;
    advanced: boolean;
}

export type ItemKind =
    | "gold"
    | "food"
    | "potion"
    | "scroll"
    | "spellbook"
    | "weapon"
    | "armor"
    | "ring"
    | "wand"
    | "amulet"
    | "relic"
    | "gem"
    | "tool";

export interface Item {
    id: number;
    kind: ItemKind;
    type: string;
    count: number;
    studyCount?: number;
    stingGlowing?: boolean;
    corpseOf?: string;
    corpseTurn?: number;
    corpseValue?: number;
    corpseWeight?: number;
    corpseTinned?: boolean;
    x: number;
    y: number;
    letter?: string;
    plusHit?: number;
    plusDam?: number;
    plusArmor?: number;
    plusRing?: number;
    diluted?: boolean;
    erosionProof?: boolean;
    charges?: number;
    cursed?: boolean;
    curseKnown?: boolean;
    bond?: number;
    plusKnown?: boolean;
    blessed?: boolean;
    socketGem?: "ruby" | "sapphire" | "emerald" | "topaz";
    relicCooldown?: number;
    unpaid?: boolean;
    noCharge?: boolean;
}

export type TrapKind =
    | "trapdoor"
    | "arrow"
    | "sleep"
    | "beartrap"
    | "teleport"
    | "dart";

export interface Trap {
    x: number;
    y: number;
    kind: TrapKind;
    found: boolean;
}

export type FloorMutator = "fog" | "frenzy" | "vault" | "armory_floor";

export interface Level {
    depth: number;
    tiles: Uint8Array;
    flags: Uint8Array;
    rooms: Room[];
    roomAt: Int8Array;
    monsters: Monster[];
    items: Item[];
    traps: Trap[];
    stairs: Pos;
    upStairs: Pos | null;
    anvil: Pos | null;
    maze: boolean;
    bigRoom?: boolean;
    /**
     * 특수 방 — **새로 만들지 않고 이미 생긴 방 중에서 고른다.**
     *
     * 고르는 조건의 핵심은 **문이 하나**라는 것이다. 들어가면 나오는 길이 하나라
     * 위험과 보상이 같은 자리에 선다. 층에 하나까지고, 옛 저장에는 없다(`null`).
     */
    special: { room: number; kind: SpecialKind } | null;
    altarUsed?: boolean;
    mutator?: FloorMutator | null;
    shop?: ShopState | null;
    transmuteAltar?: TransmuteAltar | null;
    fountain?: Fountain | null;
    fountains?: Fountain[];
}

export function fountainsOf(level: Pick<Level, "fountain" | "fountains">): Fountain[] {
    return level.fountains?.length ? level.fountains : level.fountain ? [level.fountain] : (level.fountains ?? []);
}

export function fountainAt(level: Pick<Level, "fountain" | "fountains">, x: number, y: number): Fountain | undefined {
    return fountainsOf(level).find((fountain) => fountain.x === x && fountain.y === y);
}

export interface TransmuteAltar extends Pos {
    uses: number;
    alignment: ReligionAlignment;
}

export interface Fountain extends Pos {
    magic: boolean;
    magicUsed: boolean;
    drinks: number;
    looted?: boolean;
}

export interface ShopState {
    room: number;
    door: Pos;
    home: Pos;
    rest: Pos;
    angry: boolean;
    debt: number;
    till: number;
}

export type SpecialKind = "treasure" | "armory" | "store" | "altar" | "shop" | "fountain";

export type HeroOrigin = "knight" | "rogue" | "alchemist" | "scholar" | "ranger" | "archeologist" | "elementalist";
export type HeroRace = "human" | "orc" | "gnome" | "elf" | "dwarf" | "hobbit";
export type ReligionAlignment = "lawful" | "neutral" | "chaotic";

export interface Hero {
    origin?: HeroOrigin;
    race?: HeroRace;
    alignment: ReligionAlignment;
    deityAnger: number;
    /**
     * 온라인에서 지도에 적는 **이름 넉 자.** 없으면 `@` 그대로다.
     *
     * 규칙이 아니라 **보이는 값**이다 — 판에 두는 까닭은 하나, 상대에게 건너가야 하기
     * 때문이다(판을 통째로 보낸다). 길이와 글자는 `cleanNick` 한 자리에서 다듬는다.
     */
    nick?: string;
    guestKey?: string;
    guarded?: boolean;
    guardTurns?: number;
    x: number;
    y: number;
    hp: number;
    downedLogged?: boolean;
    maxHp: number;
    exp: number;
    level: number;
    turns: number;
    str: number;
    maxStr: number;
    dexterity: number;
    constitution: number;
    charisma: number;
    intelligence: number;
    power: number;
    maxPower: number;
    spells: Record<string, number>;
    baseIntelligence: number;
    baseWisdom: number;
    wisdomMax: number;
    gold: number;
    pack: Item[];
    chest: Item[];
    weaponId: number | null;
    ammoId: number | null;
    wandId: number | null;
    offWeaponId: number | null;
    armorId: number | null;
    leftRingId: number | null;
    rightRingId: number | null;
    wornAmuletId: number | null;
    food: number;
    hasAmulet: boolean;
    blind: number;
    confused: number;
    asleep: number;
    stuck: number;
    detect: number;
    seeInvisible?: number;
    burnTurns?: number;
    timeStop?: number;
    bonusDefense: number;
    luck: number;
    poisonResistant?: boolean;
    fireResistant?: boolean;
    coldResistant?: boolean;
    prayerTimeout: number;
    autoPickup: boolean;
    wisdom: number;
    /** 저장 이전 호환 전용. normalize에서 Wisdom으로 옮기며 게임 규칙은 읽지 않는다. */
    itemLuck?: number;
    weaponSkills?: Record<string, number>;
    weaponTraining?: Record<string, number>;
    armorSkills?: Record<string, number>;
    armorTraining?: Record<string, number>;
    classSkillDepth?: number;
    spiritTurn?: number;
    dig?: { x: number; y: number; depth: number; effort: number };
}

export type Phase = "playing" | "dead" | "won";

/** 한 판 안에서 얻은 결산 업적. 획득 순서대로 저장한다. */
export interface RunAchievement {
    id: string;
    title: string;
    depth: number;
    turn: number;
}

export interface GameState {
    seed: number;
    rngState: number;
    level: Level;
    levels: Record<number, Level>;
    heroes: Hero[];
    /**
     * 보낸 동료들 — **그 판 안에서는** 직업·배낭·레벨을 그대로 들고 기다린다. 다시 부르면
     * 그 사람이 돌아온다(`joinGame`). 새 판(`newGame`)에는 없다 — 판이 끝나면 비워진다.
     *
     * **배열인 까닭은 손님이 여럿이라서다.** 하나뿐이면 「보낸 동료」가 곧 「돌아올 그
     * 사람」이라 안 가려도 됐는데, 이제는 A 가 나가고 B 가 들어오면 A 의 몫과 B 의 몫이
     * 뒤섞이면 안 된다 — `Hero.guestKey` 로 고른다(온라인). 핫시트 동료는 그 값이 없어
     * `guestKey: undefined` 인 자리끼리 짝짓는다.
     */
    benched?: Hero[];
    messages: string[];
    turn: number;
    pendingSteps?: number;
    monsterRound?: number;
    phase: Phase;
    epitaph: string;
    /** 이 판에서 달성한 기록 — 결산에 획득 순서대로 남긴다. */
    achievements: RunAchievement[];
    deepest: number;
    appearance: Record<string, string>;
    known: Record<string, boolean>;
    /**
     * 여태 잡아 본 몬스터와 그 수 — **판을 넘어 남는다.**
     *
     * 물약의 색과는 다른 것이다. 색은 **그 판의 물건**이라 판마다 섞이지만, 오크가
     * 얼마나 단단한지는 **세상의 사실**이라 죽는다고 잊히지 않는다. 그래서 죽어도
     * 남는 유일한 것이 되고, 그것이 다시 하는 이유다.
     */
    bestiary: Record<string, number>;
    specials: Record<string, number>;
    enchantDrought: number;
    foodDrought: number;
    seenItems: Record<string, boolean>;
    itemCodex: Record<string, boolean>;
    itemUsage: Record<string, number>;
    nextItemId: number;
    projectile?: { id: string; cells: { x: number; y: number; ch: string }[]; fx?: string; from?: { x: number; y: number }; dug?: { x: number; y: number }[] };
}

export type Dir = { dx: number; dy: number };

export const DIRS: Record<string, Dir> = {
    h: { dx: -1, dy: 0 },
    j: { dx: 0, dy: 1 },
    k: { dx: 0, dy: -1 },
    l: { dx: 1, dy: 0 },
    y: { dx: -1, dy: -1 },
    u: { dx: 1, dy: -1 },
    b: { dx: -1, dy: 1 },
    n: { dx: 1, dy: 1 },
};

export const ALL_DIRS: Dir[] = Object.values(DIRS);

export function idx(x: number, y: number): number {
    return y * MAP_W + x;
}

export function inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
}
