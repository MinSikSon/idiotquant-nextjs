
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
    benched?: Hero[];
    messages: string[];
    turn: number;
    pendingSteps?: number;
    monsterRound?: number;
    phase: Phase;
    epitaph: string;
    achievements: RunAchievement[];
    deepest: number;
    appearance: Record<string, string>;
    known: Record<string, boolean>;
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
