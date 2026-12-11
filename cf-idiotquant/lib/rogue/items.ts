/**
 * 물건 — 그리고 **정체를 모른 채 줍는다**는 Rogue 의 규칙.
 *
 * 물약의 색, 주문서의 이름, 반지의 보석, 지팡이의 재질은 **판마다 섞인다.** 그래서
 * 「파란 물약」이 회복인지 독인지는 마셔 봐야 알고, 그 한 모금이 이 게임의 도박이다.
 * 알아낸 것은 `GameState.known` 에 쌓이고 **판이 끝나면 사라진다.**
 *
 * 이름을 부르는 자리는 `describe()` **하나뿐이다.** 화면이 따로 이름을 지어내면
 * 알아낸 것과 안 알아낸 것이 화면마다 달라 보인다.
 *
 * **화면에 로마자를 안 내보낸다.** 표에 없는 `type` 이 오면 예전에는 그 키(`banded mail`
 * 같은 영문)를 그대로 찍었다. 표에서 한 줄을 지우는 순간 **그걸 들고 있던 옛 저장이
 * 영어로 뜬다** — 실제로 그렇게 됐었다. 지금은 「이름 없는 갑옷」으로 물러선다.
 * (표에서 줄을 지우는 것 자체를 되도록 하지 말 것. 옛 저장은 그 키를 계속 들고 있다.)
 *
 * **저주는 겉모습으로 못 가른다.** 쥐거나 입은 순간에만 드러나고, 드러나면 벗을 수
 * 없다. 그것이 「좋아 보이는 것을 집는 일」에 값을 매기는 유일한 장치다.
 */

import { corpseName, rogueLocale, tr } from "./i18n";
import {
    Rng,
} from "./rng";
import {
    type HeroOrigin,
    type Item,
    type ItemKind,
} from "./types";

/**
 * ── 물건의 **등급은 층이다** ────────────────────────────────────────────────
 *
 * 모든 표에 `depth` 가 있다. **그 층보다 얕은 데서는 안 나온다.** 예전에는 빈도표
 * 하나로만 뽑아서 지하 1층에서 판금 갑옷이 나오고 25층에서 단검이 나왔다 — 그러면
 * 내려갈 이유가 금화뿐이고, **줍는 일이 판단거리가 아니라 그냥 운**이 된다.
 *
 * 장비(무기·갑옷)에는 **위쪽 경계도** 있다(`GEAR_BAND`). 아래로 여덟 층을 지나면
 * 그 장비는 더 이상 안 떨어진다. 하한만 두면 깊은 층의 바닥이 단검과 가죽 갑옷으로
 * 덮여서, 고쳐도 고친 것 같지가 않다.
 *
 * **소모품(물약·주문서)과 반지·지팡이는 안 낡는다** — 하한만 본다. 26층에서도 체력
 * 회복 물약은 나와야 하고, 무력화 지팡이는 어느 층에서나 쓸모가 있다.
 *
 * ── 이름은 **리니지1** 을 참고했다 ──────────────────────────────────────────
 *
 * 사다리의 이름값이 곧 「지금 몇 층짜리 물건을 들고 있는가」다. 진은검·목마른 자의 검·
 * 기사의 검·바포메트의 검은 그 게임에서 순서가 몸에 밴 이름들이라, 처음 보는 사람도
 * 어느 쪽이 위인지 안다. **`type` 키(영문)는 안 바꿨다** — 저장과 테스트가 그 키를
 * 들고 있어서, 이름만 바꾸면 예전 저장도 그대로 열린다.
 */

/** 장비가 낡아 사라지기까지 — 제 층에서 이만큼 내려가면 더 안 떨어진다. */
const GEAR_BAND = 8;

export interface WeaponDef {
    name: string;
    damage: string;
    /** 나올 만한 정도 — 클수록 흔하다. */
    freq: number;
    /** **이 층부터** 나온다. 그보다 얕은 층에는 없다. */
    depth: number;
    /** 던질 수 있는가. 던지면 그 자리에 떨어진다. */
    throwable?: boolean;
    /** 뭉쳐 다니는가 (화살·다트). */
    stack?: boolean;
    /** NetHack의 weapon skill 계열. 같은 계열은 같은 숙련을 공유한다. */
    skill?: string;
    /** 한 손/양손 무기. 양손 무기는 보조손에 들 수 없다. */
    hands?: 1 | 2;
    /** 무기 소재. 향후 부식·은 무기 상호작용의 기준이 된다. */
    material?: "iron" | "silver" | "wood" | "bone";
    /** NetHack 표의 소형/대형 대상 피해. 기존 damage는 하위 호환용 소형 피해다. */
    damageLarge?: string;
    /** 발사기 없이 던지는 탄약인지. */
    ammunition?: boolean;
    /**
     * 이 탄약을 **쏘는** 발사기의 계열(NetHack 의 launcher) — 발사기의 `skill` 과 맞춘다.
     * 화살은 `"bow"` 라 **어느 활로든** 쏜다. 없이 던지면 손으로 던진 것이 된다(명중 −4 · 피해 1d2).
     */
    launcher?: string;
    /**
     * **발사기만 가진다** — 쏠 때 탄약 주사위에 얹는 활의 주사위. 이것이 있으면 발사기다.
     * 휘두를 때의 `damage` 와 **다른 값**이다: 활로 때리는 것은 모든 활이 `1d1` 이고(숙련도
     * 안 쌓인다), 사다리를 타고 오르는 것은 이 값뿐이다.
     */
    fireDamage?: string;
    /**
     * **연사가 없는 발사기** — NetHack 의 석궁은 다시 걸기가 느려 multishot 이 막힌다.
     * 대신 한 발이 무겁다(`fireDamage`). 숙련·레인저 보너스가 있어도 늘 한 발이다(`volleyMax`).
     */
    slowReload?: boolean;
    /**
     * **바닥에 안 떨어진다** — 뽑기(`weightedAt`)도 재련(`transmute`)도 이 줄을 안 본다.
     * 곡괭이가 그렇다: 고고학자가 들고 들어오는 것뿐이다. 뽑기 표에서 **걸러 내는** 것이라
     * 이 줄이 있어도 다른 무기가 떨어지는 난수 흐름은 한 글자도 안 바뀐다.
     */
    noDrop?: boolean;
    /**
     * **그 직업만 쥔다** — 곡괭이는 고고학자 전용이다. 배낭에 넣어 두거나 건네는 것은 되지만
     * 다른 직업은 쥘 수 없고, 쥐어야 파므로 팔 수도 없다. 판단은 `canWieldWeapon` 하나다.
     */
    origin?: HeroOrigin;
}

export interface ArmorDef {
    name: string;
    /** 방어 등급 — **낮을수록 단단하다.** */
    armor: number;
    freq: number;
    /** **이 층부터** 나온다. */
    depth: number;
}

/**
 * 무기 사다리 — 피해의 기댓값이 층을 따라 오른다.
 *
 * `3d4`(7.5) → `4d4`(10) → `4d5`(12) → `4d6`(14) → `5d5`(15) → `5d6`(17.5) → `6d5`(18).
 * 한 칸이 두 배씩 뛰지 않는다 — 한 자루 주웠다고 판이 끝나면 그 뒤로 주울 이유가 없다.
 */
export const WEAPONS: Record<string, WeaponDef> = {
    // 1층부터 — 처음 쥐는 것들
    anduril: { get name() { return tr("rogueItems.WEAPONS.anduril.name"); }, damage: "3d4", damageLarge: "1d8", freq: 0, depth: 1, skill: "long sword", hands: 1, material: "iron", noDrop: true },
    "legolas bow": { get name() { return tr("rogueItems.WEAPONS.legolas_bow.name"); }, damage: "1d1", damageLarge: "1d1", fireDamage: "1d3", freq: 0, depth: 1, skill: "bow", hands: 1, material: "wood", noDrop: true },
    "gimli axe": { get name() { return tr("rogueItems.WEAPONS.gimli_axe.name"); }, damage: "2d4", damageLarge: "1d8", freq: 0, depth: 1, skill: "axe", hands: 1, material: "iron", noDrop: true },
    sting: { get name() { return tr("rogueItems.WEAPONS.sting.name"); }, damage: "2d4", damageLarge: "1d6", freq: 0, depth: 1, skill: "dagger", hands: 1, material: "iron", noDrop: true },
    dagger: { get name() { return tr("rogueItems.WEAPONS.dagger.name"); }, damage: "1d6", damageLarge: "1d4", freq: 10, depth: 1, throwable: true, skill: "dagger", hands: 1, material: "iron" },
    // 리니지풍 단검 사다리 — 단검 숙련을 공유하며, 표준 단검만 던질 수 있다.
    "magic dagger": { get name() { return tr("rogueItems.WEAPONS.magic_dagger.name"); }, damage: "2d4", damageLarge: "1d6", freq: 7, depth: 5, skill: "dagger", hands: 1, material: "iron" },
    "crystal dagger": { get name() { return tr("rogueItems.WEAPONS.crystal_dagger.name"); }, damage: "2d5", damageLarge: "1d8", freq: 5, depth: 10, skill: "dagger", hands: 1, material: "silver" },
    "oriharukon dagger": { get name() { return tr("rogueItems.WEAPONS.oriharukon_dagger.name"); }, damage: "3d4", damageLarge: "2d5", freq: 4, depth: 16, skill: "dagger", hands: 1, material: "iron" },
    "damascus dagger": { get name() { return tr("rogueItems.WEAPONS.damascus_dagger.name"); }, damage: "3d5", damageLarge: "2d6", freq: 2, depth: 22, skill: "dagger", hands: 1, material: "iron" },
    // 활은 **쏘는 도구**다 — 휘두르면 1 뿐이고(`1d1`), 숙련은 쏜 화살로만 쌓인다.
    // 쏠 때는 `fireDamage` 가 화살에 얹힌다. 활의 사다리는 아래 「활 사다리」에 있다.
    "short bow": { get name() { return tr("rogueItems.WEAPONS.short_bow.name"); }, damage: "1d1", damageLarge: "1d1", fireDamage: "1d2", freq: 8, depth: 1, skill: "bow", hands: 1, material: "wood" },
    mace: { get name() { return tr("rogueItems.WEAPONS.mace.name"); }, damage: "2d4", damageLarge: "1d6", freq: 10, depth: 1, skill: "mace", hands: 1, material: "iron" },
    spear: { get name() { return tr("rogueItems.WEAPONS.spear.name"); }, damage: "2d3", damageLarge: "1d6", freq: 6, depth: 1, throwable: true, skill: "spear", hands: 1, material: "iron" },
    dart: { get name() { return tr("rogueItems.WEAPONS.dart.name"); }, damage: "1d3", damageLarge: "1d2", freq: 8, depth: 1, throwable: true, stack: true, skill: "dart", hands: 1, material: "iron", ammunition: true },
    // 화살의 주사위는 **활로 쏠 때** 굴린다(NetHack 화살 d6). 손으로 던지면 `HAND_THROWN_AMMO`.
    arrow: { get name() { return tr("rogueItems.WEAPONS.arrow.name"); }, damage: "1d6", damageLarge: "1d6", freq: 8, depth: 1, throwable: true, stack: true, skill: "bow", hands: 1, material: "iron", ammunition: true, launcher: "bow" },
    // 사다리
    "long sword": { get name() { return tr("rogueItems.WEAPONS.long_sword.name"); }, damage: "3d4", damageLarge: "1d8", freq: 9, depth: 4, skill: "long sword", hands: 1, material: "iron" },
    excalibur: { get name() { return tr("rogueItems.WEAPONS.excalibur.name"); }, damage: "5d5", damageLarge: "2d8", freq: 0, depth: 1, skill: "long sword", hands: 1, material: "iron", noDrop: true },
    "two-handed sword": { get name() { return tr("rogueItems.WEAPONS.two-handed_sword.name"); }, damage: "4d4", damageLarge: "2d6", freq: 7, depth: 8, skill: "two-handed sword", hands: 2, material: "iron" },
    "silver arrow": { get name() { return tr("rogueItems.WEAPONS.silver_arrow.name"); }, damage: "1d8", damageLarge: "1d8", freq: 6, depth: 9, throwable: true, stack: true, skill: "bow", hands: 1, material: "silver", ammunition: true, launcher: "bow" },
    // 화살 사다리 — 은화살(9) 뒤로 이어 붙인다. 장비 띠(`GEAR_BAND`)가 탄약에도 걸려서
    // 은화살 하나로 끝나면 23층부터 화살이 한 대도 안 나온다(사이하의 활은 20층부터다).
    "mithril arrow": { get name() { return tr("rogueItems.WEAPONS.mithril_arrow.name"); }, damage: "1d10", damageLarge: "1d10", freq: 2, depth: 15, throwable: true, stack: true, skill: "bow", hands: 1, material: "iron", ammunition: true, launcher: "bow" },
    "oriharukon arrow": { get name() { return tr("rogueItems.WEAPONS.oriharukon_arrow.name"); }, damage: "2d6", damageLarge: "2d6", freq: 2, depth: 21, throwable: true, stack: true, skill: "bow", hands: 1, material: "iron", ammunition: true, launcher: "bow" },
    "silver sword": { get name() { return tr("rogueItems.WEAPONS.silver_sword.name"); }, damage: "4d5", damageLarge: "2d6", freq: 6, depth: 12, skill: "long sword", hands: 1, material: "silver" },
    "thirsty sword": { get name() { return tr("rogueItems.WEAPONS.thirsty_sword.name"); }, damage: "4d6", damageLarge: "2d8", freq: 5, depth: 16, skill: "long sword", hands: 1, material: "iron" },
    "magic sword": { get name() { return tr("rogueItems.WEAPONS.magic_sword.name"); }, damage: "5d5", damageLarge: "2d7", freq: 4, depth: 19, skill: "long sword", hands: 1, material: "iron" },
    "knight sword": { get name() { return tr("rogueItems.WEAPONS.knight_sword.name"); }, damage: "5d6", damageLarge: "2d8", freq: 3, depth: 22, skill: "long sword", hands: 1, material: "iron" },
    "baphomet sword": { get name() { return tr("rogueItems.WEAPONS.baphomet_sword.name"); }, damage: "6d5", damageLarge: "3d6", freq: 2, depth: 25, skill: "long sword", hands: 1, material: "iron" },
    // 활 사다리 — 쏠 때 화살에 얹는 주사위(`fireDamage`)만 오른다. 연사가 발 수를 곱하므로
    // 칼의 사다리보다 한 칸이 훨씬 작다(칼은 한 번 휘두르고, 활은 한 턴에 여러 발이다).
    "long bow": { get name() { return tr("rogueItems.WEAPONS.long_bow.name"); }, damage: "1d1", damageLarge: "1d1", fireDamage: "1d3", freq: 7, depth: 6, skill: "bow", hands: 1, material: "wood" },
    "elven bow": { get name() { return tr("rogueItems.WEAPONS.elven_bow.name"); }, damage: "1d1", damageLarge: "1d1", fireDamage: "1d4", freq: 5, depth: 12, skill: "bow", hands: 1, material: "wood" },
    "sayha bow": { get name() { return tr("rogueItems.WEAPONS.sayha_bow.name"); }, damage: "1d1", damageLarge: "1d1", fireDamage: "1d6", freq: 2, depth: 20, skill: "bow", hands: 1, material: "wood" },
    // 석궁과 볼트 — 활과 계열이 다르다(볼트는 석궁으로만, 화살은 활로만 쏜다). 연사가 없는 대신
    // 한 발이 무겁다: 볼트 1d6 + 석궁 2d4 = 한 발 기댓값 8.5 — 같은 층 장궁 한 발(5.5)의 1.5배쯤.
    crossbow: { get name() { return tr("rogueItems.WEAPONS.crossbow.name"); }, damage: "1d1", damageLarge: "1d1", fireDamage: "2d4", slowReload: true, freq: 5, depth: 8, skill: "crossbow", hands: 1, material: "wood" },
    bolt: { get name() { return tr("rogueItems.WEAPONS.bolt.name"); }, damage: "1d6", damageLarge: "1d6", freq: 5, depth: 8, throwable: true, stack: true, skill: "crossbow", hands: 1, material: "iron", ammunition: true, launcher: "crossbow" },
    // 곡괭이 — NetHack 의 pick-axe(d6/d3). 휘두르면 단검만 하고, **쥐고 있으면 판다**
    // (`digStep`). 고고학자의 시작 장비로만 들어오고(`noDrop`) 고고학자만 쥔다(`origin`).
    "pick-axe": { get name() { return tr("rogueItems.WEAPONS.pick-axe.name"); }, damage: "1d6", damageLarge: "1d3", freq: 0, depth: 1, skill: "pick-axe", hands: 1, material: "iron", noDrop: true, origin: "archeologist" },
};

/** 갑옷 사다리 — 방어 등급이 내려가고(= 방어도가 올라가고) 층이 오른다. */
export const ARMORS: Record<string, ArmorDef> = {
    leather: { get name() { return tr("rogueItems.ARMORS.leather.name"); }, armor: 8, freq: 10, depth: 1 },
    "ring mail": { get name() { return tr("rogueItems.ARMORS.ring_mail.name"); }, armor: 7, freq: 9, depth: 1 },
    "scale mail": { get name() { return tr("rogueItems.ARMORS.scale_mail.name"); }, armor: 6, freq: 8, depth: 4 },
    "chain mail": { get name() { return tr("rogueItems.ARMORS.chain_mail.name"); }, armor: 5, freq: 8, depth: 7 },
    "banded mail": { get name() { return tr("rogueItems.ARMORS.banded_mail.name"); }, armor: 4, freq: 7, depth: 9 },
    "plate mail": { get name() { return tr("rogueItems.ARMORS.plate_mail.name"); }, armor: 3, freq: 6, depth: 11 },
    "mithril mail": { get name() { return tr("rogueItems.ARMORS.mithril_mail.name"); }, armor: 2, freq: 5, depth: 15 },
    "dragon mail": { get name() { return tr("rogueItems.ARMORS.dragon_mail.name"); }, armor: 1, freq: 3, depth: 19 },
    "baphomet mail": { get name() { return tr("rogueItems.ARMORS.baphomet_mail.name"); }, armor: 0, freq: 2, depth: 23 },
};

export const POTIONS: Record<string, { name: string; freq: number; depth: number; noDrop?: boolean }> = {
    water: { get name() { return tr("rogueItems.POTIONS.water.name"); }, freq: 0, depth: 1, noDrop: true },
    healing: { get name() { return tr("rogueItems.POTIONS.healing.name"); }, freq: 14, depth: 1 },
    "extra healing": { get name() { return tr("rogueItems.POTIONS.extra_healing.name"); }, freq: 6, depth: 6 },
    // 리니지의 「용기의 포션」이 근력을 올린다. 여기서도 그 일을 한다.
    strength: { get name() { return tr("rogueItems.POTIONS.strength.name"); }, freq: 8, depth: 3 },
    // 이 게임에서 힘을 깎는 것은 독이고, 이것이 그것을 되돌린다 — 곧 해독제다.
    "restore strength": { get name() { return tr("rogueItems.POTIONS.restore_strength.name"); }, freq: 10, depth: 3 },
    poison: { get name() { return tr("rogueItems.POTIONS.poison.name"); }, freq: 8, depth: 1 },
    blindness: { get name() { return tr("rogueItems.POTIONS.blindness.name"); }, freq: 5, depth: 2 },
    confusion: { get name() { return tr("rogueItems.POTIONS.confusion.name"); }, freq: 6, depth: 2 },
    "detect monsters": { get name() { return tr("rogueItems.POTIONS.detect_monsters.name"); }, freq: 6, depth: 4 },
    /**
     * **곁에 쓰러진 동료를 일으킨다.** 혼자일 때는 제 몸을 가득 채운다 — 그래야 단독
     * 플레이에서도 쓸모가 있다(협동에서만 듣는 물건은 혼자 하는 사람에게 빈 칸이다).
     */
    revival: { get name() { return tr("rogueItems.POTIONS.revival.name"); }, freq: 5, depth: 2 },
};

export const SCROLLS: Record<string, { name: string; freq: number; depth: number; noDrop?: boolean }> = {
    blank: { get name() { return tr("rogueItems.SCROLLS.blank.name"); }, freq: 0, depth: 1, noDrop: true },
    "magic mapping": { get name() { return tr("rogueItems.SCROLLS.magic_mapping.name"); }, freq: 8, depth: 3 },
    teleport: { get name() { return tr("rogueItems.SCROLLS.teleport.name"); }, freq: 8, depth: 1 },
    "enchant weapon": { get name() { return tr("rogueItems.SCROLLS.enchant_weapon.name"); }, freq: 12, depth: 1 },
    "enchant armor": { get name() { return tr("rogueItems.SCROLLS.enchant_armor.name"); }, freq: 12, depth: 1 },
    "blessed enchant": { get name() { return tr("rogueItems.SCROLLS.blessed_enchant.name"); }, freq: 4, depth: 1 },
    transmutation: { get name() { return tr("rogueItems.SCROLLS.transmutation.name"); }, freq: 7, depth: 3 },
    identify: { get name() { return tr("rogueItems.SCROLLS.identify.name"); }, freq: 14, depth: 1 },
    "remove curse": { get name() { return tr("rogueItems.SCROLLS.remove_curse.name"); }, freq: 8, depth: 3 },
    "aggravate monsters": { get name() { return tr("rogueItems.SCROLLS.aggravate_monsters.name"); }, freq: 3, depth: 2 },
    sleep: { get name() { return tr("rogueItems.SCROLLS.sleep.name"); }, freq: 5, depth: 2 },
    // 모루에서 지팡이를 녹여서만 만든다. 일반 주문서 통에 섞이면 충전이 무한히 쌓여
    // 지팡이를 바꾸는 선택의 값이 사라진다(`PLAIN_SCROLLS`에서 제외).
    "recharge wand": { get name() { return tr("rogueItems.SCROLLS.recharge_wand.name"); }, freq: 0, depth: 1 },
};

/** 현재 던전에서 시전할 수 있는 NetHack 주문의 작은 묶음. */
export const SPELLBOOKS: Record<string, { name: string; level: number; depth: number; cost: number }> = {
    blank: { get name() { return tr("rogueItems.SPELLBOOKS.blank.name"); }, level: 0, depth: 1, cost: 0 },
    healing: { get name() { return tr("rogueItems.SPELLBOOKS.healing.name"); }, level: 1, depth: 1, cost: 5 },
    "detect monsters": { get name() { return tr("rogueItems.SPELLBOOKS.detect_monsters.name"); }, level: 1, depth: 2, cost: 5 },
    "magic mapping": { get name() { return tr("rogueItems.SPELLBOOKS.magic_mapping.name"); }, level: 5, depth: 10, cost: 25 },
};

/** 충전 주문서 한 장이 지팡이에 되돌리는 사용 횟수. */
export const WAND_RECHARGE = 8;
/** 지팡이 한 자루가 보유할 수 있는 최대 사용 횟수. */
export const MAX_WAND_CHARGES = 15;

/** 원작 반지와 NetHack에서 가져온 착용 효과. */
export const RINGS: Record<string, { name: string; freq: number; depth: number }> = {
    protection: { get name() { return tr("rogueItems.RINGS.protection.name"); }, freq: 9, depth: 1 },
    "add strength": { get name() { return tr("rogueItems.RINGS.add_strength.name"); }, freq: 9, depth: 1 },
    "sustain strength": { get name() { return tr("rogueItems.RINGS.sustain_strength.name"); }, freq: 5, depth: 3 },
    searching: { get name() { return tr("rogueItems.RINGS.searching.name"); }, freq: 10, depth: 3 },
    "see invisible": { get name() { return tr("rogueItems.RINGS.see_invisible.name"); }, freq: 10, depth: 5 },
    adornment: { get name() { return tr("rogueItems.RINGS.adornment.name"); }, freq: 1, depth: 1 },
    "aggravate monsters": { get name() { return tr("rogueItems.RINGS.aggravate_monsters.name"); }, freq: 10, depth: 2 },
    dexterity: { get name() { return tr("rogueItems.RINGS.dexterity.name"); }, freq: 8, depth: 4 },
    "increase damage": { get name() { return tr("rogueItems.RINGS.increase_damage.name"); }, freq: 8, depth: 4 },
    regeneration: { get name() { return tr("rogueItems.RINGS.regeneration.name"); }, freq: 4, depth: 5 },
    "slow digestion": { get name() { return tr("rogueItems.RINGS.slow_digestion.name"); }, freq: 9, depth: 5 },
    teleportation: { get name() { return tr("rogueItems.SCROLLS.teleport.name"); }, freq: 5, depth: 7 },
    stealth: { get name() { return tr("rogueItems.RINGS.stealth.name"); }, freq: 7, depth: 4 },
    "maintain armor": { get name() { return tr("rogueItems.RINGS.maintain_armor.name"); }, freq: 5, depth: 6 },
    "increase accuracy": { get name() { return tr("rogueItems.RINGS.increase_accuracy.name"); }, freq: 7, depth: 4 },
    constitution: { get name() { return tr("rogueItems.RINGS.constitution.name"); }, freq: 6, depth: 4 },
    "fire resistance": { get name() { return tr("rogueItems.RINGS.fire_resistance.name"); }, freq: 5, depth: 7 },
    "cold resistance": { get name() { return tr("rogueItems.RINGS.cold_resistance.name"); }, freq: 5, depth: 7 },
    "poison resistance": { get name() { return tr("rogueItems.RINGS.poison_resistance.name"); }, freq: 5, depth: 5 },
    "shock resistance": { get name() { return tr("rogueItems.RINGS.shock_resistance.name"); }, freq: 4, depth: 8 },
    "free action": { get name() { return tr("rogueItems.RINGS.free_action.name"); }, freq: 5, depth: 6 },
    warning: { get name() { return tr("rogueItems.RINGS.warning.name"); }, freq: 6, depth: 5 },
    invisibility: { get name() { return tr("rogueItems.RINGS.invisibility.name"); }, freq: 4, depth: 8 },
    conflict: { get name() { return tr("rogueItems.RINGS.conflict.name"); }, freq: 3, depth: 8 },
    hunger: { get name() { return tr("rogueItems.RINGS.hunger.name"); }, freq: 4, depth: 4 },
    levitation: { get name() { return tr("rogueItems.RINGS.levitation.name"); }, freq: 3, depth: 8 },
};

/** 착용하는 목걸이. `amulet` 은 승리 조건인 옌더의 증표를 위해 예약한다. */
export const AMULETS: Record<string, { name: string; freq: number; depth: number }> = {
    "amulet of life saving": { get name() { return tr("rogueItems.AMULETS.amulet_of_life_saving.name"); }, freq: 8, depth: 8 },
    "amulet of ESP": { get name() { return tr("rogueItems.AMULETS.amulet_of_ESP.name"); }, freq: 12, depth: 3 },
    "amulet versus poison": { get name() { return tr("rogueItems.AMULETS.amulet_versus_poison.name"); }, freq: 11, depth: 4 },
    "amulet of guarding": { get name() { return tr("rogueItems.AMULETS.amulet_of_guarding.name"); }, freq: 8, depth: 6 },
    "amulet of reflection": { get name() { return tr("rogueItems.AMULETS.amulet_of_reflection.name"); }, freq: 8, depth: 8 },
    "amulet of strangulation": { get name() { return tr("rogueItems.AMULETS.amulet_of_strangulation.name"); }, freq: 11, depth: 3 },
    "amulet of restful sleep": { get name() { return tr("rogueItems.AMULETS.amulet_of_restful_sleep.name"); }, freq: 11, depth: 3 },
    "amulet of change": { get name() { return tr("rogueItems.AMULETS.amulet_of_change.name"); }, freq: 11, depth: 3 },
    "amulet of magical breathing": { get name() { return tr("rogueItems.AMULETS.amulet_of_magical_breathing.name"); }, freq: 7, depth: 7 },
    "amulet of flying": { get name() { return tr("rogueItems.AMULETS.amulet_of_flying.name"); }, freq: 6, depth: 8 },
    "amulet of unchanging": { get name() { return tr("rogueItems.AMULETS.amulet_of_unchanging.name"); }, freq: 6, depth: 8 },
};

/** 반지는 감정한 뒤 배낭과 도감에서 효과를 바로 읽을 수 있어야 한다. */
export const RING_EFFECTS: Record<string, string> = {
    get protection() { return tr("rogueItems.RING_EFFECTS.protection"); },
    get "add strength"() { return tr("rogueItems.RING_EFFECTS.add_strength"); },
    get regeneration() { return tr("rogueItems.RING_EFFECTS.regeneration"); },
    get searching() { return tr("rogueItems.RING_EFFECTS.searching"); },
    get "sustain strength"() { return tr("rogueItems.RING_EFFECTS.sustain_strength"); },
    get "slow digestion"() { return tr("rogueItems.RING_EFFECTS.slow_digestion"); },
    get teleportation() { return tr("rogueItems.RING_EFFECTS.teleportation"); },
    get "see invisible"() { return tr("rogueItems.RING_EFFECTS.see_invisible"); },
    get adornment() { return tr("rogueItems.RING_EFFECTS.adornment"); },
    get "aggravate monsters"() { return tr("rogueItems.RING_EFFECTS.aggravate_monsters"); },
    get dexterity() { return tr("rogueItems.RING_EFFECTS.dexterity"); },
    get "increase damage"() { return tr("rogueItems.RING_EFFECTS.increase_damage"); },
    get stealth() { return tr("rogueItems.RING_EFFECTS.stealth"); },
    get "maintain armor"() { return tr("rogueItems.RING_EFFECTS.maintain_armor"); },
    get "increase accuracy"() { return tr("rogueItems.RING_EFFECTS.dexterity"); },
    get constitution() { return tr("rogueItems.RING_EFFECTS.constitution"); },
    get "fire resistance"() { return tr("rogueItems.RING_EFFECTS.fire_resistance"); },
    get "cold resistance"() { return tr("rogueItems.RING_EFFECTS.cold_resistance"); },
    get "poison resistance"() { return tr("rogueItems.RING_EFFECTS.poison_resistance"); },
    get "shock resistance"() { return tr("rogueItems.RING_EFFECTS.shock_resistance"); },
    get "free action"() { return tr("rogueItems.RING_EFFECTS.free_action"); },
    get warning() { return tr("rogueItems.RING_EFFECTS.warning"); },
    get invisibility() { return tr("rogueItems.RING_EFFECTS.invisibility"); },
    get conflict() { return tr("rogueItems.RING_EFFECTS.conflict"); },
    get hunger() { return tr("rogueItems.RING_EFFECTS.hunger"); },
    get levitation() { return tr("rogueItems.RING_EFFECTS.levitation"); },
};

export const AMULET_EFFECTS: Record<string, string> = {
    get "amulet of life saving"() { return tr("rogueItems.AMULET_EFFECTS.amulet_of_life_saving"); },
    get "amulet of ESP"() { return tr("rogueItems.AMULET_EFFECTS.amulet_of_ESP"); },
    get "amulet versus poison"() { return tr("rogueItems.RING_EFFECTS.poison_resistance"); },
    get "amulet of guarding"() { return tr("rogueItems.AMULET_EFFECTS.amulet_of_guarding"); },
    get "amulet of reflection"() { return tr("rogueItems.AMULET_EFFECTS.amulet_of_reflection"); },
    get "amulet of strangulation"() { return tr("rogueItems.AMULET_EFFECTS.amulet_of_strangulation"); },
    get "amulet of restful sleep"() { return tr("rogueItems.AMULET_EFFECTS.amulet_of_restful_sleep"); },
    get "amulet of change"() { return tr("rogueItems.AMULET_EFFECTS.amulet_of_change"); },
    get "amulet of magical breathing"() { return tr("rogueItems.AMULET_EFFECTS.amulet_of_magical_breathing"); },
    get "amulet of flying"() { return tr("rogueItems.AMULET_EFFECTS.amulet_of_flying"); },
    get "amulet of unchanging"() { return tr("rogueItems.AMULET_EFFECTS.amulet_of_unchanging"); },
};

/** 지팡이 — 방향을 겨눠 쏜다. 횟수가 정해져 있다. */
export const WANDS: Record<string, { name: string; freq: number; damage?: string; depth: number; noDrop?: boolean; effect?: string }> = {
    "gandalf grey staff": { get name() { return tr("rogueItems.WANDS.gandalf_grey_staff.name"); }, freq: 0, damage: "3d4", depth: 1, noDrop: true, effect: "magic missile" },
    "saruman staff": { get name() { return tr("rogueItems.WANDS.saruman_staff.name"); }, freq: 0, damage: "3d4", depth: 1, noDrop: true, effect: "lightning" },
    "gandalf white staff": { get name() { return tr("rogueItems.WANDS.gandalf_white_staff.name"); }, freq: 0, damage: "3d4", depth: 1, noDrop: true, effect: "magic missile" },
    "magic missile": { get name() { return tr("rogueItems.WANDS.magic_missile.name"); }, freq: 10, damage: "2d4", depth: 1 },
    lightning: { get name() { return tr("rogueItems.WANDS.lightning.name"); }, freq: 5, damage: "6d6", depth: 10 },
    fire: { get name() { return tr("rogueItems.WANDS.fire.name"); }, freq: 5, damage: "6d6", depth: 10 },
    cold: { get name() { return tr("rogueItems.WANDS.cold.name"); }, freq: 5, damage: "6d6", depth: 10 },
    digging: { get name() { return tr("rogueItems.WANDS.digging.name"); }, freq: 6, depth: 3 },
    swapping: { get name() { return tr("rogueItems.WANDS.swapping.name"); }, freq: 6, depth: 2 },
    gust: { get name() { return tr("rogueItems.WANDS.gust.name"); }, freq: 6, depth: 2 },
    "slow monster": { get name() { return tr("rogueItems.WANDS.slow_monster.name"); }, freq: 7, depth: 3 },
    "haste monster": { get name() { return tr("rogueItems.WANDS.haste_monster.name"); }, freq: 4, depth: 5 },
    "teleport away": { get name() { return tr("rogueItems.WANDS.teleport_away.name"); }, freq: 5, depth: 5 },
    "cancel": { get name() { return tr("rogueItems.WANDS.cancel.name"); }, freq: 5, depth: 7 },
};

export const TOOLS: Record<string, { name: string; freq: number; depth: number; noDrop?: boolean }> = {
    "tinning kit": { get name() { return tr("rogueItems.TOOLS.tinning_kit.name"); }, freq: 1, depth: 3 },
    "magic marker": { get name() { return tr("rogueItems.TOOLS.magic_marker.name"); }, freq: 1, depth: 4 },
};

const MARKER_SCROLL_COST: Record<string, number> = {
    "magic mapping": 8, teleport: 20, "enchant weapon": 16, "enchant armor": 16,
    "blessed enchant": 16, transmutation: 10, identify: 14, "remove curse": 16,
    "aggravate monsters": 10, sleep: 8, "recharge wand": 16,
};

/** NetHack write.c의 실제 잉크 굴림 범위(기본 비용 절반부터 기본 비용 직전까지). */
export function markerInkRange(kind: "scroll" | "spellbook", type: string): [number, number] {
    const baseCost = kind === "spellbook" ? (SPELLBOOKS[type]?.level ?? 0) * 10 : MARKER_SCROLL_COST[type] ?? 10;
    return [Math.floor(baseCost / 2), baseCost - 1];
}

/** NetHack 물건 무게(au). 계열 안에서도 크기·재료가 다른 것은 종류별로 나눈다. */
const WEAPON_WEIGHT: Record<string, number> = {
    anduril: 40, "legolas bow": 30, "gimli axe": 40, sting: 10, dagger: 10, "magic dagger": 10, "crystal dagger": 10, "oriharukon dagger": 10, "damascus dagger": 10,
    "short bow": 30, "long bow": 30, "elven bow": 30, "sayha bow": 30, crossbow: 50,
    mace: 30, spear: 30, dart: 1, arrow: 1, "silver arrow": 5, "mithril arrow": 1, "oriharukon arrow": 1, bolt: 1,
    "long sword": 40, excalibur: 40, "two-handed sword": 150, "silver sword": 40, "thirsty sword": 40,
    "magic sword": 40, "knight sword": 40, "baphomet sword": 40, "pick-axe": 100,
};

const ARMOR_WEIGHT: Record<string, number> = {
    leather: 150, "ring mail": 250, "scale mail": 250, "chain mail": 300,
    "banded mail": 350, "plate mail": 450, "mithril mail": 150,
    "dragon mail": 40, "baphomet mail": 450,
};

const RELIC_WEIGHT: Record<string, number> = {
    daedalus_compass: 10, midas_gauntlet: 30, time_hourglass: 40, phoenix_feather: 1,
};

export function itemWeight(it: Item): number {
    // 원래 무게는 저장에 남기고 운반할 때만 10%로 센다. 기존 시체에도 같은 비율을 적용한다.
    const unit = it.kind === "weapon" ? (WEAPON_WEIGHT[it.type] ?? 40)
        : it.kind === "armor" ? (ARMOR_WEIGHT[it.type] ?? 200)
        : it.kind === "gold" ? Math.floor((it.count + 50) / 100)
        : it.kind === "food" ? it.corpseOf ? it.corpseTinned ? 10 : Math.ceil((it.corpseWeight ?? 0) / 10) : 20
        : it.kind === "potion" ? 20
        : it.kind === "scroll" ? 5
        : it.kind === "spellbook" ? 50
        : it.kind === "ring" ? 3
        : it.kind === "wand" ? 7
        : it.kind === "gem" ? 1
        : it.kind === "tool" ? it.type === "magic marker" ? 2 : 100
        : it.kind === "amulet" ? 20
        : it.kind === "relic" ? (RELIC_WEIGHT[it.type] ?? 40)
        : 0;
    return it.kind === "gold" ? unit : unit * Math.max(1, it.count);
}

/** 포션이 이 판에서 무슨 색으로 보이는가. */
const POTION_LOOKS = [
    "빨간", "파란", "초록", "노란", "검은", "갈색", "은빛", "보라", "주황", "하얀", // i18n-ignore
    "탁한", "반짝이는", "거품 이는", "짙은", "투명한", // i18n-ignore
];

/** 반지의 보석. */
const RING_LOOKS = [
    "루비", "사파이어", "에메랄드", "다이아몬드", "오팔", "호박", "흑요석", "진주", // i18n-ignore
    "자수정", "석류석", "터키석", "마노", // i18n-ignore
    "철", "강철", "구리", "놋쇠", "청동", "은", "금", "백금", "유리", "나무", "뼈", "산호", // i18n-ignore
    "수정", "흑진주", "월장석", "비취", "석영", "자철석", "황동", // i18n-ignore
];
const AMULET_LOOKS = ["원형", "구형", "타원형", "삼각형", "피라미드형", "사각형", "오목한", "육각형", "팔각형", "오각형", "정육면체", "마름모형"]; // i18n-ignore

/** 지팡이의 재질. */
const WAND_LOOKS = [
    "떡갈나무", "주목", "은", "구리", "놋쇠", "상아", "수정", "흑단", "대나무", "주석", // i18n-ignore
    "백금", "뼈", // i18n-ignore
];

/** NetHack 마법책의 표지 묘사 — 주문 종류는 공부하거나 감정하기 전까지 가린다. */
const BOOK_LOOKS = ["양피지 표지", "벨럼 표지", "천 표지", "가죽 표지", "흰 표지", "붉은 표지"]; // i18n-ignore

/** 주문서의 이름 — 뜻 없는 음절을 이어 붙인다. Rogue 가 그렇게 한다. */
const SYLLABLES = [
    "아", "나", "리", "무", "카", "젠", "토", "바", "시", "루", // i18n-ignore
    "네", "포", "구", "라", "미", "델", "하", "온", "즈", "윽", // i18n-ignore
];

function randomTitle(rng: Rng): string {
    const n = rng.between(2, 4);
    let s = "";
    for (let i = 0; i < n; i++) s += rng.pick(SYLLABLES);
    return s;
}

/**
 * 이 판의 겉모습을 정한다. **한 판에 한 번만** 부른다 — 층을 내려갈 때마다 부르면
 * 같은 물약이 층마다 다른 색이 되어 알아낸 것이 소용없어진다.
 */
export function rollAppearances(rng: Rng): Record<string, string> {
    const out: Record<string, string> = {};

    const looks = rng.shuffle([...POTION_LOOKS]);
    Object.keys(POTIONS).filter((k) => !POTIONS[k].noDrop).forEach((k, i) => {
        out[`potion:${k}`] = `${looks[i % looks.length]} 포션`; // i18n-ignore
    });

    const gems = rng.shuffle([...RING_LOOKS]);
    Object.keys(RINGS).forEach((k, i) => {
        out[`ring:${k}`] = `${gems[i % gems.length]} 반지`; // i18n-ignore
    });

    // 목걸이 겉모습은 새 아이템 표의 난수만 쓴다. 주사위 흐름을 공유하면
    // 장신구를 추가할 때마다 같은 시드의 지도·분수·전투까지 달라진다.
    const amuletRng = new Rng(rng.state ^ 0x6a09e667);
    const amulets = amuletRng.shuffle([...AMULET_LOOKS]);
    Object.keys(AMULETS).forEach((k, i) => {
        out[`amulet:${k}`] = `${amulets[i % amulets.length]} 목걸이`; // i18n-ignore
    });

    const woods = rng.shuffle([...WAND_LOOKS]);
    Object.keys(WANDS).filter((k) => !WANDS[k].noDrop).forEach((k, i) => {
        out[`wand:${k}`] = `${woods[i % woods.length]} 지팡이`; // i18n-ignore
    });

    const covers = rng.shuffle([...BOOK_LOOKS]);
    Object.keys(SPELLBOOKS).filter((k) => k !== "blank").forEach((k, i) => {
        out[`spellbook:${k}`] = `${covers[i % covers.length]} 마법책`; // i18n-ignore
    });

    const used = new Set<string>();
    for (const k of Object.keys(SCROLLS).filter((key) => !SCROLLS[key].noDrop)) {
        let t = randomTitle(rng);
        while (used.has(t)) t = randomTitle(rng);
        used.add(t);
        out[`scroll:${k}`] = `「${t}」이라 적힌 주문서`; // i18n-ignore
    }
    return out;
}

/**
 * 저장된 겉모습(한국어)을 지금 언어로 읽는다.
 *
 * 겉모습은 판과 함께 저장되므로 **한국어 그대로 둔다** — 언어를 바꿔도 같은 물약이 같은 색이어야
 * 한다. 화면에 낼 때만 낱말 표의 자리를 찾아 바꾼다. 모르는 모양이면 원문을 그대로 낸다.
 */
export function appearanceText(raw: string | undefined): string | undefined {
    if (raw === undefined || rogueLocale() === "ko") return raw;
    const looks: [RegExp, string[], string][] = [
        [/^(.+) 포션$/, POTION_LOOKS, "potion"], // i18n-ignore
        [/^(.+) 반지$/, RING_LOOKS, "ring"], // i18n-ignore
        [/^(.+) 목걸이$/, AMULET_LOOKS, "amulet"], // i18n-ignore
        [/^(.+) 지팡이$/, WAND_LOOKS, "wand"], // i18n-ignore
        [/^(.+) 마법책$/, BOOK_LOOKS, "spellbook"], // i18n-ignore
    ];
    for (const [pattern, words, kind] of looks) {
        const word = raw.match(pattern)?.[1];
        const at = word === undefined ? -1 : words.indexOf(word);
        if (at >= 0) return tr(`rogueItems.appearance.${kind}`, { look: tr(`rogueItems.looks.${kind}.${at}`) });
    }
    const title = raw.match(/^「(.+)」이라 적힌 주문서$/)?.[1]; // i18n-ignore
    if (title !== undefined && Array.from(title).every((ch) => SYLLABLES.includes(ch))) {
        return tr("rogueItems.appearance.scroll", { title: Array.from(title).map((ch) => tr(`rogueItems.syllables.${SYLLABLES.indexOf(ch)}`)).join("") });
    }
    return raw;
}

/**
 * 옛 저장의 겉모습을 **메운다** — 있는 것은 그대로 두고 **빠진 것만** 채운다.
 *
 * 표에 물건을 더하면 이미 저장된 판에는 그 한 종의 겉모습이 없다. 그러면 `describe` 가
 * 「주문서」로 물러서는데 나머지는 다 제 이름이 있어서, **그 하나만 맨숭맨숭해 보인다**
 * — 못 알아보기는커녕 오히려 그것만 알아보게 된다. 축복받은 강화를 더하며 실제로 그랬다.
 *
 * 두 가지를 지킨다. **있는 이름은 안 건드린다**(알아낸 것이 소용없어지면 안 된다), 그리고
 * 같은 저장을 다시 열면 **같은 이름이 나와야** 한다 — 그래서 살아 있는 난수가 아니라
 * **시드**에서 굴린다. 부르는 쪽이 `rng` 를 넘기게 두면 열 때마다 이름이 달라진다.
 */
export function fillAppearances(saved: Record<string, string>, seed: number): Record<string, string> {
    return { ...rollAppearances(new Rng(seed)), ...saved };
}

/**
 * 이 층에서 뽑을 **물건의 등급.**
 *
 * `randomMonsterChar` 와 **같은 식**이다 — 지금 층에서 여섯 위, 셋 아래까지 샌다.
 * 그래서 가끔 한 수 위의 물건이 일찍 나오고(그 한 번이 판을 바꾼다), 가끔 한 수
 * 아래의 것이 늦게 나온다. 층과 딱 맞아떨어지면 주울 때마다 놀랄 일이 없다.
 *
 * NetHack의 자연 Luck은 일반 아이템 등급을 다시 굴리지 않는다. 이 게임에서도 아이템 등급은
 * 층에만 따르고, Luck은 원작처럼 명중과 Luck 판정에 적용한다.
 */
export function itemTier(depth: number, rng: Rng, _luck = 0): number {
    return Math.min(26, Math.max(1, depth + rng.rnd(10) - 6));
}

/**
 * 빈도표에서 **그 등급에 맞는 것** 하나 뽑기.
 *
 * `band` 를 주면 위쪽도 자른다 — 장비는 낡으면 안 떨어진다. 안 주면 하한만 본다.
 * 띠가 비면(사다리에 구멍이 있으면) 하한까지만 물러선다. 그마저 비는 일은 1층짜리
 * 물건이 있는 한 없고, 테스트가 스물여섯 층을 다 훑어 확인한다.
 *
 * **띠를 줄 때는 그 안에서 위쪽에 무게를 싣는다**(`GEAR_TILT`). 20층 장비 띠는
 * `[6, 23]` 이라 단검이 그대로 들어 있는데, 띠를 좁혀서 빼면 「낡은 것이 아예 안 나와
 * 등급이 튄다」가 된다. 띠는 그대로 두고 **기울기만** 준다 — 띠의 맨 위가 맨 아래보다
 * 1.8배 자주 나온다.
 */
const GEAR_TILT = 0.8;

function weightedAt<T extends { freq: number; depth: number; noDrop?: boolean }>(
    table: Record<string, T>,
    tier: number,
    rng: Rng,
    band = Infinity,
): string {
    const all = Object.keys(table).filter((k) => !table[k].noDrop);
    const fits = all.filter((k) => table[k].depth <= tier);
    const keys = fits.filter((k) => table[k].depth > tier - band);
    // 조건을 만족하는 등급이 아직 없으면 가장 낮은 등급만 나온다. 전체 표로
    // 되돌아가면 높은 층 전용 목걸이도 1층에서 떨어진다.
    const shallowest = Math.min(...all.map((k) => table[k].depth));
    const pool = keys.length ? keys : fits.length ? fits : all.filter((k) => table[k].depth === shallowest);

    // 기울기는 **띠를 줄 때만**(장비). 물약·주문서까지 기울이면 깊은 층에서 감정과
    // 체력 회복이 밀려나는데, 그건 「등급이 오른다」가 아니라 그냥 소모품이 마르는 것이다.
    const lo = Math.min(...pool.map((k) => table[k].depth));
    const hi = Math.max(...pool.map((k) => table[k].depth));
    const span = Math.max(1, hi - lo);
    const tilt = (k: string) =>
        band === Infinity ? 1 : 1 + GEAR_TILT * ((table[k].depth - lo) / span);
    // 정수 굴림이라 백 배로 키운다 — 안 키우면 기울기가 반올림에 다 먹힌다.
    const w = pool.map((k) => Math.max(1, Math.round(table[k].freq * tilt(k) * 100)));

    const total = w.reduce((s, n) => s + n, 0);
    let r = rng.rnd(total);
    for (let i = 0; i < pool.length; i++) {
        r -= w[i];
        if (r < 0) return pool[i];
    }
    return pool[pool.length - 1];
}

export function makeItem(kind: ItemKind, type: string, id: number, x: number, y: number, count = 1): Item {
    const it: Item = { id, kind, type, count, x, y, blessed: false };
    if (kind === "weapon") {
        it.plusHit = 0;
        it.plusDam = 0;
    }
    if (kind === "armor") it.plusArmor = 0;
    if (kind === "ring") it.plusRing = 0;
    if (kind === "wand") it.charges = 0;
    if (kind === "tool") it.charges = type === "magic marker" ? 40 : 0;
    return it;
}

/**
 * 손질 정도를 굴린다. 열에 하나는 **저주받았다.**
 *
 * **깊을수록 크게 손질된 것이 나온다.** 리니지의 얼굴이 그 숫자다 — 같은 진은검이라도
 * `+0` 과 `+3` 은 다른 물건이다. 다만 한 칸은 작게 둔다(26층에서도 최대 `+3`): 이
 * 숫자는 「무기 강화 주문서」로도 오르는 값이라, 떨어지는 것부터 크면 주문서가 쓸모를
 * 잃는다.
 *
 * ── **마이너스 손질은 없다** ───────────────────────────────────────────────
 * 예전에는 저주받은 물건이 `−2` 로 나왔다. 그러면 저주의 대가가 **두 벌**이 된다 —
 * 못 벗는다는 것과 숫자가 깎인다는 것. 지금은 하나다: **못 벗는다.** 깊은 층에서 더
 * 좋은 것을 주워도 못 바꾸는 것이 그 값이고, 사다리가 층을 타는 지금은 그 값이 예전보다
 * 오히려 크다 — 20층에서 4층짜리 장검에 손이 묶이는 것이 `−2` 보다 아프다.
 *
 * 그래서 저주 자체로 `−` 가 붙은 물건은 안 나온다. 다만 철 무기 부식이나 저주받은
 * 분수는 강화 수치를 낮출 수 있다 — 그 값은 `−6` 까지 저장하고 유지한다.
 */
function rollEnchant(depth: number, rng: Rng): { plus: number; cursed: boolean } {
    const best = 1 + Math.floor(Math.min(26, Math.max(1, depth)) / 9); // 1 … 3
    if (rng.rnd(10) === 0) return { plus: 0, cursed: true };
    if (rng.rnd(5) === 0) return { plus: rng.rnd(best) + 1, cursed: false };
    return { plus: 0, cursed: false };
}

/**
 * ── **강화** — 이 게임에서 캐릭터를 키우는 자리 ─────────────────────────────
 *
 * 레벨업은 체력 +5 와 네 레벨마다 숙련 +1 뿐이다. 키우는 맛은 **손에 쥔 것의 숫자**가
 * 낸다 — 리니지가 그랬듯이 `+0 진은검` 과 `+7 진은검` 은 다른 물건이다.
 *
 * 규칙 넷:
 *
 *   1. **무기와 갑옷 모두 `+3` 까지 안전 강화다.** 그 뒤에는 강화 수치 3칸을 표준편차로
 *      둔 정규분포 곡선에 따라 성공률이 내려간다.
 *   2. **실패하면 부서진다.** 수치가 내려가는 대신 물건이 사라진다 — 마이너스를 없앤
 *      방향과 결이 같고(`rollEnchant` 머리말), 대가가 한눈에 읽힌다.
 *   3. **`+9` 가 끝이다.** 상한이 없으면 운 좋은 `+12 장검`(4층짜리)이
 *      `바포메트의 검`(25층짜리)을 이겨서 **내려갈 이유가 사라진다.** 사다리(층)가
 *      주이고 강화는 보조다.
 *   4. **축복받은 주문서는 안전 구간 안에서만 다르다** — 한 번에 `1~3` 칸을 올리되 그
 *      종류의 천장에서 잘린다. 천장 위에서는 굴림도 대가도 일반과 똑같다. 그래서 축복은
 *      **「안 부서지는 주문서」가 아니라 「주문서를 아끼는 주문서」**다.
 *
 * 성공률은 **여기 한 자리**에서만 낸다. 화면이 적는 확률과 실제로 굴리는 확률이 갈리면
 * 사람은 자기가 본 숫자를 믿고 걸었다가 영문을 모른 채 물건을 잃는다.
 */
export const ENCHANT_MAX = 9;
/** 부식과 저주받은 분수로 낮아지는 장비 강화의 최저값. */
export const ENCHANT_MIN = -6;

/**
 * 이 물건이 **강화를 가질 수 있나** — 겹쳐 쌓이는 무기(표창·화살·은화살)는 못 가진다.
 *
 * ── 왜 막나: **주문서가 복사됐다** ───────────────────────────────────────────
 *
 * 겹쳐 쌓이는 것은 **한 덩이가 한 물건**이다(`Item.count`). 그래서 강화 주문서 한 장이
 * 열 자루를 한꺼번에 올리는데, 모루는 **한 자루씩** 녹인다(그쪽이 옳다 — 뭉텅이째 태우면
 * 같은 주문서가 갑절로 쏟아지므로). 두 규칙이 맞물려 고리가 생겼다:
 *
 *   ① 1장으로 표창 10자루를 `+1` 로 → 한 자루씩 녹인다 → 평균 **6.8장** (200판)
 *   ② 바닥에서 주운 `+2` 표창 10자루를 그냥 녹인다 → 평균 **13.7장** (주문서 0장)
 *
 * ②가 더 크다 — 겹치는 것도 드랍부터 `+0~+3` 을 달고 나왔으므로(`rollEnchant`), 주우면
 * 곧 주문서였다. 나온 주문서로 또 표창을 올리면 끝이 없다.
 *
 * `meltYield` 가 겹치는 것에 **쇳물 몫을 안 주는 것**(`sure: 0`)으로 이미 한 번 막으려
 * 했는데, **걸린 강화(`risky`)가 자루마다 따로 굴려서** 그 자리로 샜다. 그 한 자리를
 * 또 손보는 대신 **「겹치는 것은 강화를 안 가진다」** 한 줄로 올렸다 — 뽑기·주문서·재련·
 * 녹이기 넷이 이 함수 하나를 보므로, 다음에 강화를 건드리는 사람이 한 곳만 지키면 된다.
 *
 * **단검·창은 그대로 강화된다.** 둘도 던질 수 있지만(`throwable`) 한 자루씩이라
 * (`stack` 이 없다) 1장으로 1자루만 올라간다 — 복사 고리가 안 돈다. 가르는 값은
 * 「던질 수 있나」가 아니라 **「한 덩이에 여럿인가」**이고, 도적의 이도류 단검이 그
 * 구분에 걸려 있다.
 */
export function canHoldEnchant(it: Item): boolean {
    if (it.kind !== "weapon") return true;
    return !WEAPONS[it.type]?.stack;
}

/**
 * 겹쳐 쌓이는 무기(화살·은화살·볼트·표창) **한 뭉치의 상한.** 넘치는 것은 배낭의 새 칸에
 * 새 뭉치로 담긴다(`addToPack`). 레인저가 들고 시작하는 화살 한 묶음이 이 수다.
 */
export const STACK_MAX = 40;

/** 캠프 상자의 칸 수. 화면도 엔진도 이 수 하나를 본다. */
export const CHEST_SLOTS = 3;

/**
 * 이 물건을 캠프 상자에 맡길 수 있나 — **종류만 본다**(몸에 걸쳤는지는 엔진이 따로 본다).
 *
 * 막는 둘에는 까닭이 있다:
 *
 * - **증표**(`amulet`)는 절대 안 된다. 맡겨 두고 다음 판에 꺼내면 26층을 안 내려가고
 *   이긴다 — 이 게임의 이기는 조건이 통째로 사라진다.
 * - **금화**(`gold`)는 배낭의 물건이 아니라 점수다. 맡길 자리가 아니다.
 */
export function isStashable(it: Item): boolean {
    return !(it.kind === "amulet" && it.type === "amulet") && it.kind !== "gold";
}

/** 강화 시도 시작 단계. +3까지는 안전 성공이며 +3에서 +4로 올릴 때부터 확률을 굴린다. */
export const ENCHANT_SAFE_MAX = 3;

/**
 * 성공률은 정규분포 종 모양 곡선을 따른다. 강화 수치 3칸을 표준편차 하나로 두며,
 * +3 시도의 확률은 평균(+2)에서 1/3 표준편차 떨어진 값이다. 무기와 방어구는 같은 곡선.
 */
function enchantGaussianOdds(plus: number): number {
    if (plus < ENCHANT_SAFE_MAX) return 1;
    const z = (plus - ENCHANT_SAFE_MAX + 1) / 3;
    return Math.exp(-0.5 * z * z);
}

/** `+plus` 에서 한 칸 더 올릴 때의 성공률(0~1). 상한에서는 0. */
export function enchantOdds(plus: number, kind: ItemKind): number {
    if (plus < 0) return 1;
    if (plus >= ENCHANT_MAX) return 0;
    return enchantGaussianOdds(plus);
}

/**
 * **안전 구간의 천장** — 무기와 방어구 모두 `+3`까지 확정 성공.
 */
export function enchantSafeMax(kind: ItemKind): number {
    void kind;
    return ENCHANT_SAFE_MAX;
}

/**
 * 그 물건에 걸린 **강화 수치** — 무기는 명중, 갑옷은 방어.
 *
 * **한 자리에서 읽는다.** 강화도 모루도 화면도 이 값을 보는데, `it.kind === "armor" ?
 * it.plusArmor : it.plusHit` 를 부르는 쪽마다 적으면 어느 날 한 군데가 빠진다 —
 * 실제로 갑옷 강화를 없앴다 되살리는 사이에 그 갈래가 세 군데로 흩어져 있었다.
 */
export function enchantOf(it: Item): number {
    return (it.kind === "armor" ? it.plusArmor : it.plusHit) ?? 0;
}

/**
 * 그 물건의 강화 수치를 **`n` 으로 놓는다** — `enchantOf` 의 반대쪽.
 *
 * 무기는 `plusHit` 과 `plusDam` **둘 다** 움직인다. 한쪽만 적으면 「명중은 `+3` 인데
 * 피해는 `+5`」 가 조용히 생기고, 상태 줄의 두 숫자가 갈린다. 한 칸씩 올릴 때는
 * 안 갈렸지만 축복이 **여러 칸을 한 번에** 올리면서 그 갈래가 드러났다.
 */
export function setEnchant(it: Item, n: number): void {
    if (it.kind === "armor") it.plusArmor = n;
    else {
        it.plusHit = n;
        it.plusDam = n;
    }
}

/** 녹일 때 **강화 한 칸이 주문서로 돌아올 확률.** 화면이 적는 값도 이것 하나다. */
export const MELT_RETURN = 0.7;

/**
 * 모루에 **하나** 올렸을 때 나올 수 있는 주문서 — 「반드시」와 「어쩌면」으로 나뉜다.
 *
 * **쇠붙이 하나에 한 장이 깔린다**(`sure`). 강화 안 된 것도 녹이면 한 장이 나온다 —
 * 안 그러면 층마다 떨어지는 칼이 그냥 쓰레기이고, 모루는 이미 키운 것을 갈아 끼울 때만
 * 쓰는 좁은 칸이 된다.
 *
 * **걸린 강화는 한 칸씩 따로 굴린다**(`risky`, 칸마다 `MELT_RETURN`). 예전에는 그대로
 * 다 돌려줬는데, 그러면 **옮겨 심기가 공짜**다 — 아무 때나 녹였다 다시 걸어도 잃는 것이
 * 없으니 「지금 이 칼에 넣을까」가 결정이 아니게 된다. 확률이 그 값을 매긴다.
 *
 * **화살·표창은 한 장도 안 나온다.** 겹쳐 쌓이는 것들이라 한 번에 대여섯 개씩 떨어지고
 * (`stack`), 낱개마다 한 장을 깔면 **한 판에 열여덟 장**이 나온다 — 재 봤다. 그러면
 * `+9` 가 그냥 걸어 들어오고 도박 구간이 사라진다. 화살 한 대는 벼려 만든 무기가
 * 아니라 **소모품**이라는 것이 이 구분의 근거다.
 *
 * 한때는 **걸린 강화만은 되뽑아 줬는데**(`sure: 0, risky: plus`), 거기가 주문서 복사
 * 구멍이었다 — 한 장으로 열 자루를 올리고 한 자루씩 녹이면 장수가 불어난다. 지금은
 * 겹치는 것이 **강화를 아예 안 가지므로**(`canHoldEnchant`) `risky` 도 늘 `0` 이다.
 * 그래도 여기서 한 번 더 `0` 을 박는다 — **자물쇠는 둘이다.**
 */
export function meltYield(it: Item): { sure: number; risky: number } {
    if (it.kind === "armor") return { sure: 1, risky: enchantOf(it) };
    if (it.kind !== "weapon") return { sure: 0, risky: 0 };
    if (!canHoldEnchant(it)) return { sure: 0, risky: 0 };
    return { sure: 1, risky: enchantOf(it) };
}

/** 그 물건에서 나올 수 있는 **가장 많은** 장수 — 화면이 단추에 적는 값. */
export function meltMax(it: Item): number {
    const { sure, risky } = meltYield(it);
    return sure + risky;
}

/** 실제로 나온 장수 — 강화 칸마다 한 번씩 굴린다. */
export function meltRoll(it: Item, rng: Rng): number {
    const { sure, risky } = meltYield(it);
    let got = sure;
    for (let i = 0; i < risky; i++) {
        if (rng.rnd(100) < Math.round(MELT_RETURN * 100)) got++;
    }
    return got;
}

/**
 * 물건의 **분류** — 뽑기의 첫 갈래.
 *
 * **강화 주문서가 「주문서」에서 떨어져 나와 여기 선다.** 강화는 이 게임의 캐릭터
 * 키우기 자리인데(`CLAUDE.md`), 주문서 안에 섞여 있으면 **층별로 조절할 손잡이가
 * 없다** — 여덟 종 중 둘이라 빈도표를 건드리면 감정·지도까지 같이 움직인다.
 */
export type Category = "gold" | "potion" | "scroll" | "spellbook" | "food" | "enchant" | "weapon" | "armor" | "ring" | "amulet" | "wand" | "tool";
export type ItemRollCategory = Category | "darts" | "arrows" | "bolts";

/**
 * 층 구간별 분류 가중치.
 *
 * 일반 아이템 표에서 식량은 원작의 20%로 유지하고, 무기·방어구를 합계 30%로 높였다.
 * 깊은 층으로 갈수록 강화 주문서도 늘린다. 층별 몫은 항상 100이다.
 */
const CATEGORIES: { upTo: number; w: Record<Category, number> }[] = [
    { upTo: 5, w: { gold: 9, potion: 14, scroll: 8, spellbook: 3, food: 15, enchant: 5, weapon: 18, armor: 17, ring: 4, amulet: 1, wand: 5, tool: 1 } },
    { upTo: 12, w: { gold: 7, potion: 14, scroll: 8, spellbook: 3, food: 15, enchant: 7, weapon: 18, armor: 17, ring: 4, amulet: 1, wand: 5, tool: 1 } },
    { upTo: 19, w: { gold: 6, potion: 13, scroll: 8, spellbook: 2, food: 15, enchant: 9, weapon: 18, armor: 18, ring: 4, amulet: 1, wand: 5, tool: 1 } },
    { upTo: 26, w: { gold: 4, potion: 13, scroll: 7, spellbook: 2, food: 15, enchant: 10, weapon: 19, armor: 18, ring: 4, amulet: 1, wand: 6, tool: 1 } },
];

export function categoryWeights(depth: number): Record<Category, number> {
    return (CATEGORIES.find((b) => depth <= b.upTo) ?? CATEGORIES[CATEGORIES.length - 1]).w;
}

/** 강화 주문서 셋. 최상위 분류로 섰으므로 **보통 주문서 통에서는 뺀다.** */
export const ENCHANT_SCROLLS = ["enchant weapon", "enchant armor", "blessed enchant"];

/**
 * 강화 분류에서 **축복이 차지하는 몫**(백분율).
 *
 * 축복은 천장을 안 올린다 — 안전 구간 안을 빨리 지날 뿐이라 **끝점이 같다.** 그래서
 * 흔해져도 `+9` 가 걸어 들어오지는 않는다. 그럼에도 낮게 두는 까닭은 **안전 구간을
 * 걸어 올라가는 일 자체가 강화의 절반**이기 때문이다. 축복이 흔하면 그 절반이 사라진다.
 */
const BLESSED_SHARE = 15;

/**
 * 강화를 뺀 주문서 통.
 *
 * 안 빼면 강화가 **두 통에 다 들어** 있어서, 최상위 가중치를 6 으로 낮춰도 주문서
 * 쪽으로 새어 나온다 — 손잡이를 달아 놓고 안 듣는 꼴이다.
 */
const PLAIN_SCROLLS = Object.fromEntries(
    Object.entries(SCROLLS).filter(([k]) => !ENCHANT_SCROLLS.includes(k) && k !== "recharge wand"),
) as typeof SCROLLS;

/**
 * 분류 하나 뽑기.
 *
 * `enchantScale` 은 **그 층의 사정**이다(가뭄 보정·모루·1층). 부르는 쪽이 층을 알고
 * 여기는 비율만 안다 — 층 규칙을 여기 넣으면 이 함수가 던전을 알게 된다.
 */
export function pickCategory(
    depth: number,
    rng: Rng,
    enchantScale = 1,
    /** 특수 방의 편향 — 분류마다 곱한다. 0 이면 그 방에서는 안 나온다. */
    bias: Partial<Record<Category, number>> = {},
): Category {
    const base = categoryWeights(depth);
    // `rng.rnd` 는 정수만 준다. 열 배로 키워 굴리면 0.7·2.5 같은 배율이 살아난다.
    const w = Object.entries(base).map(
        ([k, n]) =>
            [
                k as Category,
                Math.round(n * 10 * (k === "enchant" ? enchantScale : 1) * (bias[k as Category] ?? 1)),
            ] as const,
    );
    const total = w.reduce((s, [, n]) => s + n, 0);
    let r = rng.rnd(total);
    for (const [k, n] of w) {
        r -= n;
        if (r < 0) return k;
    }
    return "gold";
}

/**
 * 지팡이의 사용 횟수를 굴린다 — **지팡이를 놓는 자리는 전부 여기를 지난다.**
 *
 * `makeItem` 은 `charges = 0` 을 박아 두고 채우지 않으므로, 이 함수를 안 지나고 놓인
 * 지팡이는 **주워도 아무 반응이 없는 죽은 물건**이 된다. 금고 열쇠(굴착 지팡이)가 실제로
 * 그랬다 — 벽을 뚫을 유일한 열쇠가 언제나 0회라 금고가 영영 안 열렸다. 「길이 막힌 판은
 * 절대 없다」를 지도만 보고 세면 안 잡히는 자리다(지도에는 지팡이가 분명히 놓여 있다).
 */
export function rollCharges(rng: Rng): number {
    return rng.between(3, 7);
}

/**
 * 이 층에 떨어져 있을 물건 하나. 깊을수록 금화가 두둑하고 **물건의 등급이 높다.**
 *
 * 분류는 부르는 쪽이 골라서 넘긴다(`pickCategory`) — 한 층에 강화 주문서를 두 장까지만
 * 놓는 것 같은 **층 단위 규칙**은 물건 하나가 알 수 있는 것이 아니기 때문이다.
 *
 * NetHack의 자연 Luck은 일반 드롭의 종류나 등급을 바꾸지 않는다. `luck` 인수는 저장된
 * 옛 호출부와 외부 도구의 호환을 위해 남겨 두고 계산에는 사용하지 않는다.
 */
export function randomItem(depth: number, id: number, x: number, y: number, rng: Rng, cat?: ItemRollCategory, _luck = 0): Item {
    const c = cat ?? pickCategory(depth, rng);
    if (c === "gold") return makeItem("gold", "gold", id, x, y, rng.between(2, 50 + depth * 10));
    const tier = itemTier(depth, rng);
    const rollBlessed = () => rng.rnd(10) === 0;

    if (c === "potion") {
        return makeItem("potion", weightedAt(POTIONS, tier, rng), id, x, y);
    }
    if (c === "spellbook") {
        const available = Object.entries(SPELLBOOKS).filter(([type, def]) => type !== "blank" && def.depth <= depth);
        return makeItem("spellbook", available[rng.rnd(available.length)][0], id, x, y);
    }
    if (c === "scroll") {
        const it = makeItem("scroll", weightedAt(PLAIN_SCROLLS, tier, rng), id, x, y);
        it.blessed = rollBlessed();
        return it;
    }
    if (c === "food") return makeItem("food", "food ration", id, x, y);
    if (c === "tool") {
        const it = makeItem("tool", weightedAt(TOOLS, tier, rng), id, x, y);
        it.charges = it.type === "magic marker" ? rng.between(30, 50) : rollCharges(rng);
        return it;
    }
    if (c === "enchant") {
        // **축복은 얕은 층부터 나온다.** 한 번에 `1~3` 칸을 올리는 것이라 **수치가 낮을수록
        // 값어치가 크다** — 깊은 층에만 두면 주웠을 때는 이미 안전 구간을 채운 뒤라 쓸 데가
        // 없다. 값은 층이 아니라 **드문 것**으로만 매긴다.
        if (rng.rnd(100) < BLESSED_SHARE) return makeItem("scroll", "blessed enchant", id, x, y);
        // **무기 쪽을 살짝 높인다**(55:45). 갑옷 강화는 피해를 깎는 쪽이라 한 장의 체감이
        // 더 크고, 무기는 더 많이 부어야 티가 난다.
        const it = makeItem("scroll", rng.rnd(100) < 55 ? "enchant weapon" : "enchant armor", id, x, y);
        it.blessed = rollBlessed();
        return it;
    }

    if (c === "weapon" || c === "darts" || c === "arrows" || c === "bolts") {
        const weaponTable = c === "weapon"
            ? WEAPONS
            : Object.fromEntries(Object.entries(WEAPONS).filter(([type, def]) =>
                c === "darts" ? type === "dart" : c === "arrows" ? def.launcher === "bow" : def.launcher === "crossbow",
            )) as typeof WEAPONS;
        const type = weightedAt(weaponTable, tier, rng, GEAR_BAND);
        const def = WEAPONS[type];
        // 화살과 다트는 한 줌씩 나온다 — 하나씩 던져 봐야 아무 일도 안 난다.
        const count = def.stack ? rng.between(5, 14) : 1;
        const it = makeItem("weapon", type, id, x, y, count);
        const e = rollEnchant(depth, rng);
        // **겹치는 것에는 안 건다**(`canHoldEnchant`). 굴림은 그대로 지난다 — 여기서 건너뛰면
        // 난수 흐름이 무기 종류에 따라 갈려서 같은 시드가 다른 판이 된다.
        const plus = canHoldEnchant(it) ? e.plus : 0;
        it.plusHit = plus;
        it.plusDam = plus;
        it.cursed = e.cursed;
        return it;
    }

    if (c === "armor") {
        const it = makeItem("armor", weightedAt(ARMORS, tier, rng, GEAR_BAND), id, x, y);
        const e = rollEnchant(depth, rng);
        it.plusArmor = e.plus;
        it.cursed = e.cursed;
        return it;
    }

    if (c === "ring") {
        const type = weightedAt(RINGS, tier, rng);
        const it = makeItem("ring", type, id, x, y);
        const e = rollEnchant(depth, rng);
        // 세기가 있는 반지만 숫자를 쓴다. 나머지는 끼는 것만으로 듣는다.
        const chargeable = ["protection", "add strength", "dexterity", "increase damage", "increase accuracy", "constitution"].includes(type);
        const negative = chargeable && rng.rnd(10) === 0;
        it.plusRing = chargeable ? negative ? -(rng.rnd(3) + 1) : e.plus : 0;
        // **저주받은 반지도 숫자를 안 깎는다**(위 `rollEnchant` 참고). 대가는 「손가락
        // 하나를 잃는다」다 — 두 개뿐인 자리를 쓸모없는 반지가 차지하고, 뺄 수 없다.
        if (e.cursed || type === "aggravate monsters") it.cursed = true;
        return it;
    }

    if (c === "amulet") {
        const type = weightedAt(AMULETS, tier, rng);
        const it = makeItem("amulet", type, id, x, y);
        const malign = ["amulet of strangulation", "amulet of restful sleep", "amulet of change"].includes(type);
        it.cursed = rng.rnd(100) < (malign ? 90 : 10);
        return it;
    }

    const it = makeItem("wand", weightedAt(WANDS, tier, rng), id, x, y);
    it.charges = rollCharges(rng);
    return it;
}

/**
 * 그 물건이 **몇 층에서 떨어지는가.** 도감의 「지하 1–8층에 나온다」와 같은 자리다.
 *
 * `randomItem` 과 **같은 식**을 쓴다. 둘이 갈리면 화면이 적어 놓은 띠와 실제로 떨어지는
 * 층이 달라지는데, 그건 고장이 고장처럼 안 보이는 자리다 — 테스트가 실제 뽑기와 맞춰 본다.
 */
export function itemDepthRange(kind: ItemKind, type: string): { min: number; max: number } | null {
    const table =
        kind === "weapon" ? WEAPONS
        : kind === "armor" ? ARMORS
        : kind === "potion" ? POTIONS
        : kind === "scroll" ? SCROLLS
        : kind === "spellbook" ? SPELLBOOKS
        : kind === "ring" ? RINGS
        : kind === "amulet" ? AMULETS
        : kind === "wand" ? WANDS
        : kind === "tool" ? TOOLS
        : null;
    const def = table?.[type as keyof typeof table] as { depth: number; noDrop?: boolean } | undefined;
    if (!def || def.noDrop) return null;
    const band = kind === "weapon" || kind === "armor" ? GEAR_BAND : Infinity;
    let min = Infinity;
    let max = -Infinity;
    for (let depth = 1; depth <= 26; depth++) {
        // `itemTier` 가 낼 수 있는 값 전부 — 지금 층에서 여섯 위, 셋 아래.
        for (let roll = 0; roll < 10; roll++) {
            const tier = Math.min(26, Math.max(1, depth + roll - 6));
            if (def.depth > tier || def.depth <= tier - band) continue;
            min = Math.min(min, depth);
            max = Math.max(max, depth);
        }
    }
    return Number.isFinite(min) ? { min, max } : null;
}

/** 지도·배낭·도감이 함께 쓰는 한 칸짜리 아이템 글리프. 금화·보석은 NetHack 기호를 따른다. */
export function itemChar(kind: ItemKind): string {
    switch (kind) {
        case "gold":
            return "$";
        case "food":
            return "%";
        case "potion":
            return "!";
        case "scroll":
            return "?";
        case "spellbook":
            return "+";
        case "weapon":
            return ")";
        case "armor":
            return "[";
        case "ring":
            return "=";
        case "wand":
            return "/";
        case "amulet":
            return '"';
        case "relic":
            return "✦";
        case "gem":
            return "*";
        case "tool":
            return "(";
    }
}

/** NetHack처럼 알려지지 않은 물건은 종류가 아니라 이 판의 겉모습 색으로 그린다. */
export function itemInk(it: Pick<Item, "kind" | "type" | "stingGlowing">, appearance: Record<string, string>): string {
    if (it.kind === "weapon" && it.type === "sting" && it.stingGlowing) return "var(--rg-item-blue)";
    const shown = appearanceText(appearance[`${it.kind}:${it.type}`]) ?? "";
    const tones: Record<string, string> = {
        빨간: "red", 붉은: "red", 루비: "red", 석류석: "red", 주황: "orange", 마노: "orange", 노란: "yellow", 호박: "yellow", 토파즈: "yellow",
        초록: "green", 에메랄드: "green", 대나무: "green", 터키석: "cyan", 거품: "cyan", 은빛: "white", 사파이어: "blue", 파란: "blue",
        보라: "magenta", 자수정: "magenta", 분홍: "magenta", 하얀: "white", 다이아몬드: "white", 진주: "white", 검은: "dark", 흑요석: "dark", 짙은: "dark",
        갈색: "brown", 탁한: "brown", 떡갈나무: "brown", 주목: "brown", 뼈: "brown", 가죽: "brown", 양피지: "brown", 벨럼: "brown", 천: "blue",
        투명한: "cyan", 반짝이는: "yellow", 흑단: "dark", 수정: "cyan", 은: "white", 백금: "white", 상아: "white", 주석: "white", 놋쇠: "yellow", 구리: "orange",
    };
    const match = Object.entries(tones).find(([label]) => shown.includes(label));
    if (it.kind === "potion" || it.kind === "ring" || it.kind === "wand" || it.kind === "spellbook") {
        if (match) return `var(--rg-item-${match[1]})`;
    }
    if (it.kind === "scroll" || it.kind === "spellbook") return "var(--rg-nh-white)";
    if (it.kind === "tool") return it.type === "magic marker" ? "var(--rg-item-magenta)" : "var(--rg-item-brown)";
    if (it.kind === "gem") {
        const gemTone: Record<string, string> = { ruby: "red", sapphire: "blue", emerald: "green", topaz: "yellow" };
        return `var(--rg-item-${gemTone[it.type] ?? "white"})`;
    }
    if (it.kind === "weapon") {
        const material = WEAPONS[it.type]?.material;
        if (material === "silver") return "var(--rg-nh-gray)";
        if (material === "wood") return "var(--rg-item-brown)";
        if (material === "bone") return "var(--rg-nh-yellow)";
        return "var(--rg-nh-cyan)";
    }
    if (it.kind === "armor") {
        if (it.type.includes("dragon")) return "var(--rg-item-green)";
        if (it.type.includes("mithril")) return "var(--rg-nh-cyan)";
        if (it.type.includes("leather")) return "var(--rg-item-brown)";
        return "var(--rg-nh-cyan)";
    }
    const base: Partial<Record<ItemKind, string>> = {
        gold: "--rg-gold", food: "--rg-food", potion: "--rg-potion", scroll: "--rg-scroll", spellbook: "--rg-item-white",
        weapon: "--rg-weapon", armor: "--rg-armor", ring: "--rg-ring", wand: "--rg-wand", amulet: "--rg-amulet",
        relic: "--rg-gold", gem: "--rg-gem", tool: "--rg-item-brown",
    };
    return `var(${base[it.kind] ?? "--rg-wall"})`;
}

function plusText(n: number | undefined): string {
    if (!n) return "";
    return n > 0 ? ` +${n}` : ` ${n}`;
}

/** 저주가 드러났으면 그렇게 적는다. 드러나기 전에는 아무 표시도 없다. */
function curseText(it: Item): string {
    return it.curseKnown && it.cursed ? tr("rogueItems.curseText.m1") : "";
}

function socketText(it: Item): string {
    if (!it.socketGem) return "";
    const nameMap: Record<string, string> = {
        ruby: tr("rogueItems.socketText.m1"),
        sapphire: tr("rogueItems.socketText.m2"),
        emerald: tr("rogueItems.socketText.m3"),
        topaz: tr("rogueItems.socketText.m4"),
    };
    return ` [${nameMap[it.socketGem] ?? it.socketGem}]`;
}

function blessPrefix(it: Item, isKnown: boolean): string {
    return isKnown && it.blessed ? tr("rogueItems.blessPrefix.m1") : "";
}

/**
 * 이름을 부른다 — **알아낸 만큼만.**
 *
 * 물약·주문서·반지·지팡이는 정체를 알기 전까지 겉모습으로만 불린다. 무기와 갑옷은
 * 이름은 알되 손질 정도(`+1` · `−1`)는 **써 봐야** 안다.
 */
export function describe(
    it: Item,
    known: Record<string, boolean>,
    appearance: Record<string, string>,
): string {
    const key = `${it.kind}:${it.type}`;
    switch (it.kind) {
        case "gold":
            return tr("rogueItems.describe.m1", { count: it.count });
        case "food":
            if (it.corpseOf) return it.corpseTinned ? tr("rogueItems.describe.m2", { corpseName: corpseName(it.corpseOf) }) : tr("rogueItems.describe.m3", { corpseName: corpseName(it.corpseOf) });
            return it.count > 1 ? tr("rogueItems.describe.m4", { count: it.count }) : tr("rogueItems.describe.m5");
        case "amulet": {
            if (it.type === "amulet") return tr("rogueItems.describe.m6");
            const base = known[key] ? `${AMULETS[it.type]?.name ?? tr("rogueItems.describe.m7")}` : (appearanceText(appearance[key]) ?? tr("rogueItems.describe.m8"));
            return `${blessPrefix(it, !!known[key])}${base}${curseText(it)}`;
        }
        case "gem": {
            const gemNames: Record<string, string> = {
                ruby: tr("rogueItems.describe.m9"),
                sapphire: tr("rogueItems.describe.m10"),
                emerald: tr("rogueItems.describe.m11"),
                topaz: tr("rogueItems.describe.m12"),
            };
            return gemNames[it.type] ?? tr("rogueItems.describe.m13");
        }
        case "relic": {
            const relicNames: Record<string, string> = {
                daedalus_compass: tr("rogueItems.describe.m14"),
                midas_gauntlet: tr("rogueItems.describe.m15"),
                time_hourglass: tr("rogueItems.describe.m16"),
                phoenix_feather: tr("rogueItems.describe.m17"),
            };
            const cool = it.relicCooldown && it.relicCooldown > 0 ? tr("rogueItems.describe.m18", { relicCooldown: it.relicCooldown }) : "";
            return (relicNames[it.type] ?? tr("rogueItems.describe.m19")) + cool;
        }
        case "potion":
            if (it.type === "blessing") return tr("rogueItems.describe.m20");
            if (it.type === "water") return tr("rogueItems.describe.m21", { blessPrefix: blessPrefix(it, true) });
            return known[key] ? tr("rogueItems.describe.m24", { v: it.diluted ? tr("rogueItems.describe.m22") : "", blessPrefix: blessPrefix(it, true), v2: POTIONS[it.type]?.name ?? tr("rogueItems.describe.m23") }) : `${it.diluted ? tr("rogueItems.describe.m22") : ""}${appearanceText(appearance[key]) ?? tr("rogueItems.describe.m25")}`;
        case "scroll":
            if (it.type === "blank") return tr("rogueItems.SCROLLS.blank.name");
            return known[key] ? tr("rogueItems.describe.m26", { blessPrefix: blessPrefix(it, true), v: SCROLLS[it.type]?.name ?? tr("rogueItems.describe.m23") }) : (appearanceText(appearance[key]) ?? tr("rogueItems.describe.m27"));
        case "spellbook":
            if (it.type === "blank") return tr("rogueItems.describe.m28");
            return known[key] ? tr("rogueItems.describe.m29", { v: SPELLBOOKS[it.type]?.name ?? tr("rogueItems.describe.m23") }) : (appearanceText(appearance[key]) ?? tr("rogueItems.describe.m30"));
        case "ring": {
            const base = known[key] ? tr("rogueItems.describe.m31", { blessPrefix: blessPrefix(it, true), v: RINGS[it.type]?.name ?? tr("rogueItems.describe.m23") }) : (appearanceText(appearance[key]) ?? tr("rogueItems.describe.m32"));
            return known[key] ? `${base}${plusText(it.plusRing)}${curseText(it)}` : `${base}${curseText(it)}`;
        }
        case "wand": {
            const base = known[key] ? tr("rogueItems.describe.m33", { blessPrefix: blessPrefix(it, true), v: WANDS[it.type]?.name ?? tr("rogueItems.describe.m23") }) : (appearanceText(appearance[key]) ?? tr("rogueItems.describe.m34"));
            return known[key] ? tr("rogueItems.describe.m35", { base, v: it.charges ?? 0 }) : base;
        }
        case "tool":
            return it.type === "magic marker" ? tr("rogueItems.describe.m36", { name: TOOLS[it.type].name, v: it.charges ?? 0 }) : tr("rogueItems.describe.m38", { v: TOOLS[it.type]?.name ?? tr("rogueItems.describe.m37"), v2: it.charges ?? 0 });
        // 무기·갑옷의 손질 정도는 **물건마다** 안다(`plusKnown`). `known` 은 종류의
        // 지식이라 도감이 쓰고, 이름은 그것으로 늘 보인다 — 숨기는 것은 `+N` 과 축복뿐이다.
        case "weapon": {
            // **개수는 여기서 안 붙인다.** 화면이 이미 `×10` 을 붙이므로 「다트 10개 ×10」
            // 이 되고, 하나를 던졌을 때 「다트 10개를 던졌다」로도 읽힌다.
            const base = `${blessPrefix(it, !!it.plusKnown)}${WEAPONS[it.type]?.name ?? tr("rogueItems.describe.m39")}`;
            const sock = socketText(it);
            return it.plusKnown
                ? `${base}${plusText(it.plusHit)}${sock}${curseText(it)}`
                : `${base}${sock}${curseText(it)}`;
        }
        case "armor": {
            const base = `${blessPrefix(it, !!it.plusKnown)}${ARMORS[it.type]?.name ?? tr("rogueItems.describe.m40")}`;
            const sock = socketText(it);
            return it.plusKnown
                ? `${base}${plusText(it.plusArmor)}${sock}${curseText(it)}`
                : `${base}${sock}${curseText(it)}`;
        }
    }
}

/** 갑옷이 실제로 내주는 방어 등급 — 손질한 만큼 **내려간다.** */
export function armorClassOf(it: Item | undefined): number {
    if (!it || it.kind !== "armor") return 10;
    const base = ARMORS[it.type]?.armor ?? 10;
    const topazBonus = it.socketGem === "topaz" ? 1 : 0;
    return base - (it.plusArmor ?? 0) - topazBonus;
}

/**
 * 원작의 방어 등급을 **방어력**으로 옮긴다 — 맞았을 때 공격력에서 빼는 값이다.
 *
 * Rogue 의 등급은 낮을수록 단단하다(맨몸 10, 판금 3, 용 −1). `10 − 등급` 이 그것을
 * 뒤집는다 — **맨몸이 0** 이고, 판금이 7, 용이 11 이다. 맨몸에서 0 이 되는 것이 이
 * 식의 근거다: 아무것도 안 입었으면 깎을 것도 없어야 한다.
 *
 * 표는 원작 값을 그대로 들고, **옮기는 자리는 여기 하나뿐이다.** 굴림도 화면도 전부
 * 이쪽 값을 쓴다. 뒤집는 곳이 둘이 되면 어느 날 한쪽만 바뀐다.
 *
 * 0 밑으로는 안 내려간다. 손질을 잔뜩 한 갑옷의 등급은 음수가 될 수 있지만 **방어력이
 * 음수면 맞을 때마다 더 아프다** — 그건 갑옷이 아니다.
 */
export function defenseOf(rogueArmor: number): number {
    return Math.max(0, 10 - rogueArmor);
}

/**
 * 배낭에서 고를 때 보이는 한 줄짜리 성능 — **`+` 가 붙으면 숫자가 커져야 한다.**
 *
 * 무기는 **피해**를 적는다. 명중은 무기 혼자 정하는 값이 아니라 숙련과 힘이 같이
 * 만드는 것이라 배낭 줄에 적을 수 없다 — 그것은 「지금의 나」 줄이 맡는다.
 *
 * 예전에는 무기는 기본 주사위만, 갑옷은 방어 등급을 그대로 적었다. 그래서 `+2 장검`
 * 과 맹탕 장검이 똑같이 `3d4` 로 보였고, `+1` 을 손질한 가죽 갑옷은 `방어 8` 이
 * `방어 7` 로 **내려가서 나빠 보였다.** 둘 다 고쳤다.
 *
 * 손질은 **정체를 알아낸 물건에만** 얹는다 — 모르는 물건의 속을 화면이 흘리면 안 된다.
 */
export function itemPower(it: Item, known: Record<string, boolean>): string {
    const seen = known[`${it.kind}:${it.type}`] === true;
    if (it.kind === "gem") {
        const descMap: Record<string, string> = {
            ruby: tr("rogueItems.itemPower.m1"),
            sapphire: tr("rogueItems.itemPower.m2"),
            emerald: tr("rogueItems.itemPower.m3"),
            topaz: tr("rogueItems.itemPower.m4"),
        };
        return descMap[it.type] ?? tr("rogueItems.itemPower.m5");
    }
    if (it.kind === "relic") {
        const descMap: Record<string, string> = {
            daedalus_compass: tr("rogueItems.itemPower.m6"),
            midas_gauntlet: tr("rogueItems.itemPower.m7"),
            time_hourglass: tr("rogueItems.itemPower.m8"),
            phoenix_feather: tr("rogueItems.itemPower.m9"),
        };
        return descMap[it.type] ?? tr("rogueItems.itemPower.m10");
    }
    if (it.kind === "weapon") {
        // 손질 정도는 **이 물건을 써 봤는지**로 가른다 — 같은 종류의 딴 자루는 모른다.
        const plus = it.plusKnown ? (it.plusDam ?? 0) : 0;
        const sock = it.socketGem ? ` [${it.socketGem === "ruby" ? tr("rogueItems.WANDS.fire.name") : it.socketGem === "sapphire" ? tr("rogueItems.itemPower.m11") : tr("rogueItems.itemPower.m12")}]` : "";
        const signed = plus === 0 ? "" : plus > 0 ? `+${plus}` : `${plus}`;
        // **활은 때리기와 쏘기를 갈라 적는다.** 손질은 쏠 때만 붙으므로 쏘기 쪽에만 적는다 —
        // 때리기는 막대기로 치는 것이라 손질도 숙련도 안 붙는다(`hero.ts` 의 `bashesWith`).
        const fire = launcherDamageOf(it);
        if (fire) return tr("rogueItems.itemPower.m13", { weaponDamageOf: weaponDamageOf(it), fire, signed, sock });
        if (it.type === "excalibur") return tr("rogueItems.itemPower.m14", { weaponDamageOf: weaponDamageOf(it), signed, sock });
        // 발사기로 쏘는 탄약은 쏠 때의 주사위와 손으로 던질 때의 주사위가 다르다.
        if (WEAPONS[it.type]?.launcher) return tr("rogueItems.itemPower.m15", { weaponDamageOf: weaponDamageOf(it), damage: HAND_THROWN_AMMO.damage, sock });
        return tr("rogueItems.itemPower.m16", { weaponDamageOf: weaponDamageOf(it), signed, sock });
    }
    if (it.kind === "armor") {
        // 모르는 갑옷은 손질을 뺀 기본값으로 적는다.
        const base = ARMORS[it.type]?.armor ?? 10;
        const sock = it.socketGem === "topaz" ? tr("rogueItems.itemPower.m17") : "";
        return tr("rogueItems.itemPower.m18", { defenseOf: defenseOf(it.plusKnown ? armorClassOf(it) : base), sock });
    }
    if (it.kind === "ring") {
        if (!seen) return "";
        const n = it.plusRing ?? 0;
        if (it.type === "protection") return n === 0 ? "" : tr("rogueItems.itemPower.m19", { v: n > 0 ? "+" : "", n });
        if (it.type === "add strength") return n === 0 ? "" : tr("rogueItems.itemPower.m20", { v: n > 0 ? "+" : "", n });
        if (it.type === "dexterity" || it.type === "increase accuracy") return n === 0 ? RING_EFFECTS[it.type] : tr("rogueItems.itemPower.m21", { n });
        if (it.type === "increase damage") return n === 0 ? RING_EFFECTS[it.type] : tr("rogueItems.itemPower.m22", { n });
        if (it.type === "constitution") return n === 0 ? RING_EFFECTS[it.type] : tr("rogueItems.itemPower.m23", { n });
        return RING_EFFECTS[it.type] ?? "";
    }
    if (it.kind === "amulet" && it.type !== "amulet") {
        if (!seen) return "";
        return AMULET_EFFECTS[it.type] ?? tr("rogueItems.itemPower.m24");
    }
    if (it.kind === "tool" && it.type === "magic marker") return tr("rogueItems.itemPower.m25", { v: it.charges ?? 0 });
    if (it.kind === "spellbook" && it.type === "blank") return tr("rogueItems.itemPower.m26");
    return "";
}

/**
 * 장비 자체의 좋고 나쁨을 가르는 비교용 값.
 *
 * 배낭은 영웅의 힘·직업 보정을 다시 계산하지 않고, 아직 확인하지 않은 손질(`+N`)도
 * 여기서 드러내지 않는다. 화면은 이 값으로 색만 고른다.
 */
export function equipmentRating(it: Item): number | null {
    if (it.kind === "weapon") {
        const [count, sides] = (launcherDamageOf(it) ?? weaponDamageOf(it)).split("d").map(Number);
        return count * ((sides + 1) / 2) + (it.plusKnown ? (it.plusDam ?? 0) : 0);
    }
    if (it.kind === "armor") {
        const armor = it.plusKnown ? armorClassOf(it) : (ARMORS[it.type]?.armor ?? 10);
        return defenseOf(armor);
    }
    return null;
}

export function weaponDamageOf(it: Item | undefined): string {
    if (!it || it.kind !== "weapon") return "1d2";
    return WEAPONS[it.type]?.damage ?? "1d2";
}

/** NetHack식 대상 크기별 무기 피해. 기존 호출은 소형 대상 피해를 그대로 받는다. */
export function weaponDamageAgainst(it: Item | undefined, size: "small" | "large" = "small"): string {
    if (!it || it.kind !== "weapon") return "1d2";
    const def = WEAPONS[it.type];
    return size === "large" ? (def?.damageLarge ?? def?.damage ?? "1d2") : (def?.damage ?? "1d2");
}

export function weaponSkillOf(type: string): string {
    return WEAPONS[type]?.skill ?? type;
}

export function weaponHandsOf(type: string): 1 | 2 {
    return WEAPONS[type]?.hands ?? 1;
}

export function weaponMaterialOf(type: string): WeaponDef["material"] {
    return WEAPONS[type]?.material;
}

export function isThrowable(it: Item): boolean {
    if (it.kind === "potion") return true;
    return it.kind === "weapon" && !!WEAPONS[it.type]?.throwable;
}

/** 발사기가 쏠 때 화살에 얹는 주사위. 발사기가 아니면 `null`. */
export function launcherDamageOf(it: Item | undefined): string | null {
    return it && it.kind === "weapon" ? (WEAPONS[it.type]?.fireDamage ?? null) : null;
}

/** 화살은 활이 있어야 **쏠** 수 있는 탄약이다 — 없으면 손으로 던진다(`HAND_THROWN_AMMO`). */
export function needsBow(it: Item): boolean {
    return it.kind === "weapon" && !!WEAPONS[it.type]?.launcher;
}

/**
 * 발사기 없이 손으로 던진 탄약 — NetHack 처럼 **명중 −4 · 피해 1d2** 이고 연사도 없다.
 * 숙련도 안 쌓는다 — 활 없이 활 숙련이 오르면 활을 쥘 이유가 없다.
 */
export const HAND_THROWN_AMMO = { hit: -4, damage: "1d2" } as const;

/**
 * 쏘아 **맞힌** 화살이 부러질 확률 — NetHack 의 `!rn2(4)`.
 * 빗나간 것은 떨어진 자리에 남는다. 탄약이 끝없이 돌면 화살 줍기가 판단거리가 아니다.
 */
export const ARROW_BREAK_CHANCE = 0.25;
