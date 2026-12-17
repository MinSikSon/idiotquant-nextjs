
import { corpseName, rogueLocale, tr } from "./i18n";
import {
    Rng,
} from "./rng";
import {
    type HeroOrigin,
    type Item,
    type ItemKind,
} from "./types";


const GEAR_BAND = 8;

export interface WeaponDef {
    name: string;
    damage: string;
    freq: number;
    depth: number;
    throwable?: boolean;
    stack?: boolean;
    skill?: string;
    hands?: 1 | 2;
    material?: "iron" | "silver" | "wood" | "bone";
    damageLarge?: string;
    ammunition?: boolean;
    launcher?: string;
    fireDamage?: string;
    slowReload?: boolean;
    noDrop?: boolean;
    origin?: HeroOrigin;
}

export interface ArmorDef {
    name: string;
    armor: number;
    freq: number;
    depth: number;
}

export const WEAPONS: Record<string, WeaponDef> = {
    anduril: { get name() { return tr("rogueItems.WEAPONS.anduril.name"); }, damage: "3d4", damageLarge: "1d8", freq: 0, depth: 1, skill: "long sword", hands: 1, material: "iron", noDrop: true },
    "legolas bow": { get name() { return tr("rogueItems.WEAPONS.legolas_bow.name"); }, damage: "1d1", damageLarge: "1d1", fireDamage: "1d3", freq: 0, depth: 1, skill: "bow", hands: 1, material: "wood", noDrop: true },
    "gimli axe": { get name() { return tr("rogueItems.WEAPONS.gimli_axe.name"); }, damage: "2d4", damageLarge: "1d8", freq: 0, depth: 1, skill: "axe", hands: 1, material: "iron", noDrop: true },
    sting: { get name() { return tr("rogueItems.WEAPONS.sting.name"); }, damage: "2d4", damageLarge: "1d6", freq: 0, depth: 1, skill: "dagger", hands: 1, material: "iron", noDrop: true },
    dagger: { get name() { return tr("rogueItems.WEAPONS.dagger.name"); }, damage: "1d6", damageLarge: "1d4", freq: 10, depth: 1, throwable: true, skill: "dagger", hands: 1, material: "iron" },
    "magic dagger": { get name() { return tr("rogueItems.WEAPONS.magic_dagger.name"); }, damage: "2d4", damageLarge: "1d6", freq: 7, depth: 5, skill: "dagger", hands: 1, material: "iron" },
    "crystal dagger": { get name() { return tr("rogueItems.WEAPONS.crystal_dagger.name"); }, damage: "2d5", damageLarge: "1d8", freq: 5, depth: 10, skill: "dagger", hands: 1, material: "silver" },
    "oriharukon dagger": { get name() { return tr("rogueItems.WEAPONS.oriharukon_dagger.name"); }, damage: "3d4", damageLarge: "2d5", freq: 4, depth: 16, skill: "dagger", hands: 1, material: "iron" },
    "damascus dagger": { get name() { return tr("rogueItems.WEAPONS.damascus_dagger.name"); }, damage: "3d5", damageLarge: "2d6", freq: 2, depth: 22, skill: "dagger", hands: 1, material: "iron" },
    "short bow": { get name() { return tr("rogueItems.WEAPONS.short_bow.name"); }, damage: "1d1", damageLarge: "1d1", fireDamage: "1d2", freq: 8, depth: 1, skill: "bow", hands: 1, material: "wood" },
    mace: { get name() { return tr("rogueItems.WEAPONS.mace.name"); }, damage: "2d4", damageLarge: "1d6", freq: 10, depth: 1, skill: "mace", hands: 1, material: "iron" },
    spear: { get name() { return tr("rogueItems.WEAPONS.spear.name"); }, damage: "2d3", damageLarge: "1d6", freq: 6, depth: 1, throwable: true, skill: "spear", hands: 1, material: "iron" },
    dart: { get name() { return tr("rogueItems.WEAPONS.dart.name"); }, damage: "1d3", damageLarge: "1d2", freq: 8, depth: 1, throwable: true, stack: true, skill: "dart", hands: 1, material: "iron", ammunition: true },
    arrow: { get name() { return tr("rogueItems.WEAPONS.arrow.name"); }, damage: "1d6", damageLarge: "1d6", freq: 8, depth: 1, throwable: true, stack: true, skill: "bow", hands: 1, material: "iron", ammunition: true, launcher: "bow" },
    "long sword": { get name() { return tr("rogueItems.WEAPONS.long_sword.name"); }, damage: "3d4", damageLarge: "1d8", freq: 9, depth: 4, skill: "long sword", hands: 1, material: "iron" },
    excalibur: { get name() { return tr("rogueItems.WEAPONS.excalibur.name"); }, damage: "5d5", damageLarge: "2d8", freq: 0, depth: 1, skill: "long sword", hands: 1, material: "iron", noDrop: true },
    "two-handed sword": { get name() { return tr("rogueItems.WEAPONS.two-handed_sword.name"); }, damage: "4d4", damageLarge: "2d6", freq: 7, depth: 8, skill: "two-handed sword", hands: 2, material: "iron" },
    "silver arrow": { get name() { return tr("rogueItems.WEAPONS.silver_arrow.name"); }, damage: "1d8", damageLarge: "1d8", freq: 6, depth: 9, throwable: true, stack: true, skill: "bow", hands: 1, material: "silver", ammunition: true, launcher: "bow" },
    "mithril arrow": { get name() { return tr("rogueItems.WEAPONS.mithril_arrow.name"); }, damage: "1d10", damageLarge: "1d10", freq: 2, depth: 15, throwable: true, stack: true, skill: "bow", hands: 1, material: "iron", ammunition: true, launcher: "bow" },
    "oriharukon arrow": { get name() { return tr("rogueItems.WEAPONS.oriharukon_arrow.name"); }, damage: "2d6", damageLarge: "2d6", freq: 2, depth: 21, throwable: true, stack: true, skill: "bow", hands: 1, material: "iron", ammunition: true, launcher: "bow" },
    "silver sword": { get name() { return tr("rogueItems.WEAPONS.silver_sword.name"); }, damage: "4d5", damageLarge: "2d6", freq: 6, depth: 12, skill: "long sword", hands: 1, material: "silver" },
    "thirsty sword": { get name() { return tr("rogueItems.WEAPONS.thirsty_sword.name"); }, damage: "4d6", damageLarge: "2d8", freq: 5, depth: 16, skill: "long sword", hands: 1, material: "iron" },
    "magic sword": { get name() { return tr("rogueItems.WEAPONS.magic_sword.name"); }, damage: "5d5", damageLarge: "2d7", freq: 4, depth: 19, skill: "long sword", hands: 1, material: "iron" },
    "knight sword": { get name() { return tr("rogueItems.WEAPONS.knight_sword.name"); }, damage: "5d6", damageLarge: "2d8", freq: 3, depth: 22, skill: "long sword", hands: 1, material: "iron" },
    "baphomet sword": { get name() { return tr("rogueItems.WEAPONS.baphomet_sword.name"); }, damage: "6d5", damageLarge: "3d6", freq: 2, depth: 25, skill: "long sword", hands: 1, material: "iron" },
    "long bow": { get name() { return tr("rogueItems.WEAPONS.long_bow.name"); }, damage: "1d1", damageLarge: "1d1", fireDamage: "1d3", freq: 7, depth: 6, skill: "bow", hands: 1, material: "wood" },
    "elven bow": { get name() { return tr("rogueItems.WEAPONS.elven_bow.name"); }, damage: "1d1", damageLarge: "1d1", fireDamage: "1d4", freq: 5, depth: 12, skill: "bow", hands: 1, material: "wood" },
    "sayha bow": { get name() { return tr("rogueItems.WEAPONS.sayha_bow.name"); }, damage: "1d1", damageLarge: "1d1", fireDamage: "1d6", freq: 2, depth: 20, skill: "bow", hands: 1, material: "wood" },
    crossbow: { get name() { return tr("rogueItems.WEAPONS.crossbow.name"); }, damage: "1d1", damageLarge: "1d1", fireDamage: "2d4", slowReload: true, freq: 5, depth: 8, skill: "crossbow", hands: 1, material: "wood" },
    bolt: { get name() { return tr("rogueItems.WEAPONS.bolt.name"); }, damage: "1d6", damageLarge: "1d6", freq: 5, depth: 8, throwable: true, stack: true, skill: "crossbow", hands: 1, material: "iron", ammunition: true, launcher: "crossbow" },
    "pick-axe": { get name() { return tr("rogueItems.WEAPONS.pick-axe.name"); }, damage: "1d6", damageLarge: "1d3", freq: 0, depth: 1, skill: "pick-axe", hands: 1, material: "iron", noDrop: true, origin: "archeologist" },
};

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
    strength: { get name() { return tr("rogueItems.POTIONS.strength.name"); }, freq: 8, depth: 3 },
    "restore strength": { get name() { return tr("rogueItems.POTIONS.restore_strength.name"); }, freq: 10, depth: 3 },
    poison: { get name() { return tr("rogueItems.POTIONS.poison.name"); }, freq: 8, depth: 1 },
    blindness: { get name() { return tr("rogueItems.POTIONS.blindness.name"); }, freq: 5, depth: 2 },
    confusion: { get name() { return tr("rogueItems.POTIONS.confusion.name"); }, freq: 6, depth: 2 },
    "detect monsters": { get name() { return tr("rogueItems.POTIONS.detect_monsters.name"); }, freq: 6, depth: 4 },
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
    "recharge wand": { get name() { return tr("rogueItems.SCROLLS.recharge_wand.name"); }, freq: 0, depth: 1 },
};

export const SPELLBOOKS: Record<string, { name: string; level: number; depth: number; cost: number }> = {
    blank: { get name() { return tr("rogueItems.SPELLBOOKS.blank.name"); }, level: 0, depth: 1, cost: 0 },
    healing: { get name() { return tr("rogueItems.SPELLBOOKS.healing.name"); }, level: 1, depth: 1, cost: 5 },
    "detect monsters": { get name() { return tr("rogueItems.SPELLBOOKS.detect_monsters.name"); }, level: 1, depth: 2, cost: 5 },
    "magic mapping": { get name() { return tr("rogueItems.SPELLBOOKS.magic_mapping.name"); }, level: 5, depth: 10, cost: 25 },
};

export const WAND_RECHARGE = 8;
export const MAX_WAND_CHARGES = 15;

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

export function markerInkRange(kind: "scroll" | "spellbook", type: string): [number, number] {
    const baseCost = kind === "spellbook" ? (SPELLBOOKS[type]?.level ?? 0) * 10 : MARKER_SCROLL_COST[type] ?? 10;
    return [Math.floor(baseCost / 2), baseCost - 1];
}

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

const POTION_LOOKS = [
    "빨간", "파란", "초록", "노란", "검은", "갈색", "은빛", "보라", "주황", "하얀",
    "탁한", "반짝이는", "거품 이는", "짙은", "투명한",
];

const RING_LOOKS = [
    "루비", "사파이어", "에메랄드", "다이아몬드", "오팔", "호박", "흑요석", "진주",
    "자수정", "석류석", "터키석", "마노",
    "철", "강철", "구리", "놋쇠", "청동", "은", "금", "백금", "유리", "나무", "뼈", "산호",
    "수정", "흑진주", "월장석", "비취", "석영", "자철석", "황동",
];
const AMULET_LOOKS = ["원형", "구형", "타원형", "삼각형", "피라미드형", "사각형", "오목한", "육각형", "팔각형", "오각형", "정육면체", "마름모형"];

const WAND_LOOKS = [
    "떡갈나무", "주목", "은", "구리", "놋쇠", "상아", "수정", "흑단", "대나무", "주석",
    "백금", "뼈",
];

const BOOK_LOOKS = ["양피지 표지", "벨럼 표지", "천 표지", "가죽 표지", "흰 표지", "붉은 표지"];

const SYLLABLES = [
    "아", "나", "리", "무", "카", "젠", "토", "바", "시", "루",
    "네", "포", "구", "라", "미", "델", "하", "온", "즈", "윽",
];

function randomTitle(rng: Rng): string {
    const n = rng.between(2, 4);
    let s = "";
    for (let i = 0; i < n; i++) s += rng.pick(SYLLABLES);
    return s;
}

export function rollAppearances(rng: Rng): Record<string, string> {
    const out: Record<string, string> = {};

    const looks = rng.shuffle([...POTION_LOOKS]);
    Object.keys(POTIONS).filter((k) => !POTIONS[k].noDrop).forEach((k, i) => {
        out[`potion:${k}`] = `${looks[i % looks.length]} 포션`;
    });

    const gems = rng.shuffle([...RING_LOOKS]);
    Object.keys(RINGS).forEach((k, i) => {
        out[`ring:${k}`] = `${gems[i % gems.length]} 반지`;
    });

    const amuletRng = new Rng(rng.state ^ 0x6a09e667);
    const amulets = amuletRng.shuffle([...AMULET_LOOKS]);
    Object.keys(AMULETS).forEach((k, i) => {
        out[`amulet:${k}`] = `${amulets[i % amulets.length]} 목걸이`;
    });

    const woods = rng.shuffle([...WAND_LOOKS]);
    Object.keys(WANDS).filter((k) => !WANDS[k].noDrop).forEach((k, i) => {
        out[`wand:${k}`] = `${woods[i % woods.length]} 지팡이`;
    });

    const covers = rng.shuffle([...BOOK_LOOKS]);
    Object.keys(SPELLBOOKS).filter((k) => k !== "blank").forEach((k, i) => {
        out[`spellbook:${k}`] = `${covers[i % covers.length]} 마법책`;
    });

    const used = new Set<string>();
    for (const k of Object.keys(SCROLLS).filter((key) => !SCROLLS[key].noDrop)) {
        let t = randomTitle(rng);
        while (used.has(t)) t = randomTitle(rng);
        used.add(t);
        out[`scroll:${k}`] = `「${t}」이라 적힌 주문서`;
    }
    return out;
}

export function appearanceText(raw: string | undefined): string | undefined {
    if (raw === undefined || rogueLocale() === "ko") return raw;
    const looks: [RegExp, string[], string][] = [
        [/^(.+) 포션$/, POTION_LOOKS, "potion"],
        [/^(.+) 반지$/, RING_LOOKS, "ring"],
        [/^(.+) 목걸이$/, AMULET_LOOKS, "amulet"],
        [/^(.+) 지팡이$/, WAND_LOOKS, "wand"],
        [/^(.+) 마법책$/, BOOK_LOOKS, "spellbook"],
    ];
    for (const [pattern, words, kind] of looks) {
        const word = raw.match(pattern)?.[1];
        const at = word === undefined ? -1 : words.indexOf(word);
        if (at >= 0) return tr(`rogueItems.appearance.${kind}`, { look: tr(`rogueItems.looks.${kind}.${at}`) });
    }
    const title = raw.match(/^「(.+)」이라 적힌 주문서$/)?.[1];
    if (title !== undefined && Array.from(title).every((ch) => SYLLABLES.includes(ch))) {
        return tr("rogueItems.appearance.scroll", { title: Array.from(title).map((ch) => tr(`rogueItems.syllables.${SYLLABLES.indexOf(ch)}`)).join("") });
    }
    return raw;
}

export function fillAppearances(saved: Record<string, string>, seed: number): Record<string, string> {
    return { ...rollAppearances(new Rng(seed)), ...saved };
}

export function itemTier(depth: number, rng: Rng, _luck = 0): number {
    return Math.min(26, Math.max(1, depth + rng.rnd(10) - 6));
}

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
    const shallowest = Math.min(...all.map((k) => table[k].depth));
    const pool = keys.length ? keys : fits.length ? fits : all.filter((k) => table[k].depth === shallowest);

    const lo = Math.min(...pool.map((k) => table[k].depth));
    const hi = Math.max(...pool.map((k) => table[k].depth));
    const span = Math.max(1, hi - lo);
    const tilt = (k: string) =>
        band === Infinity ? 1 : 1 + GEAR_TILT * ((table[k].depth - lo) / span);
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

function rollEnchant(depth: number, rng: Rng): { plus: number; cursed: boolean } {
    const best = 1 + Math.floor(Math.min(26, Math.max(1, depth)) / 9);
    if (rng.rnd(10) === 0) return { plus: 0, cursed: true };
    if (rng.rnd(5) === 0) return { plus: rng.rnd(best) + 1, cursed: false };
    return { plus: 0, cursed: false };
}

export const ENCHANT_MAX = 9;
export const ENCHANT_MIN = -6;

export function canHoldEnchant(it: Item): boolean {
    if (it.kind !== "weapon") return true;
    return !WEAPONS[it.type]?.stack;
}

export const STACK_MAX = 40;

export const CHEST_SLOTS = 3;

export function isStashable(it: Item): boolean {
    return !(it.kind === "amulet" && it.type === "amulet") && it.kind !== "gold";
}

export const ENCHANT_SAFE_MAX = 3;

function enchantGaussianOdds(plus: number): number {
    if (plus < ENCHANT_SAFE_MAX) return 1;
    const z = (plus - ENCHANT_SAFE_MAX + 1) / 3;
    return Math.exp(-0.5 * z * z);
}

export function enchantOdds(plus: number, kind: ItemKind): number {
    if (plus < 0) return 1;
    if (plus >= ENCHANT_MAX) return 0;
    return enchantGaussianOdds(plus);
}

export function enchantSafeMax(kind: ItemKind): number {
    void kind;
    return ENCHANT_SAFE_MAX;
}

export function enchantOf(it: Item): number {
    return (it.kind === "armor" ? it.plusArmor : it.plusHit) ?? 0;
}

export function setEnchant(it: Item, n: number): void {
    if (it.kind === "armor") it.plusArmor = n;
    else {
        it.plusHit = n;
        it.plusDam = n;
    }
}

export const MELT_RETURN = 0.7;

export function meltYield(it: Item): { sure: number; risky: number } {
    if (it.kind === "armor") return { sure: 1, risky: enchantOf(it) };
    if (it.kind !== "weapon") return { sure: 0, risky: 0 };
    if (!canHoldEnchant(it)) return { sure: 0, risky: 0 };
    return { sure: 1, risky: enchantOf(it) };
}

export function meltMax(it: Item): number {
    const { sure, risky } = meltYield(it);
    return sure + risky;
}

export function meltRoll(it: Item, rng: Rng): number {
    const { sure, risky } = meltYield(it);
    let got = sure;
    for (let i = 0; i < risky; i++) {
        if (rng.rnd(100) < Math.round(MELT_RETURN * 100)) got++;
    }
    return got;
}

export type Category = "gold" | "potion" | "scroll" | "spellbook" | "food" | "enchant" | "weapon" | "armor" | "ring" | "amulet" | "wand" | "tool";
export type ItemRollCategory = Category | "darts" | "arrows" | "bolts";

const CATEGORIES: { upTo: number; w: Record<Category, number> }[] = [
    { upTo: 5, w: { gold: 9, potion: 14, scroll: 8, spellbook: 3, food: 15, enchant: 5, weapon: 18, armor: 17, ring: 4, amulet: 1, wand: 5, tool: 1 } },
    { upTo: 12, w: { gold: 7, potion: 14, scroll: 8, spellbook: 3, food: 15, enchant: 7, weapon: 18, armor: 17, ring: 4, amulet: 1, wand: 5, tool: 1 } },
    { upTo: 19, w: { gold: 6, potion: 13, scroll: 8, spellbook: 2, food: 15, enchant: 9, weapon: 18, armor: 18, ring: 4, amulet: 1, wand: 5, tool: 1 } },
    { upTo: 26, w: { gold: 4, potion: 13, scroll: 7, spellbook: 2, food: 15, enchant: 10, weapon: 19, armor: 18, ring: 4, amulet: 1, wand: 6, tool: 1 } },
];

export function categoryWeights(depth: number): Record<Category, number> {
    return (CATEGORIES.find((b) => depth <= b.upTo) ?? CATEGORIES[CATEGORIES.length - 1]).w;
}

export const ENCHANT_SCROLLS = ["enchant weapon", "enchant armor", "blessed enchant"];

const BLESSED_SHARE = 15;

const PLAIN_SCROLLS = Object.fromEntries(
    Object.entries(SCROLLS).filter(([k]) => !ENCHANT_SCROLLS.includes(k) && k !== "recharge wand"),
) as typeof SCROLLS;

export function pickCategory(
    depth: number,
    rng: Rng,
    enchantScale = 1,
    bias: Partial<Record<Category, number>> = {},
): Category {
    const base = categoryWeights(depth);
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

export function rollCharges(rng: Rng): number {
    return rng.between(3, 7);
}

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
        if (rng.rnd(100) < BLESSED_SHARE) return makeItem("scroll", "blessed enchant", id, x, y);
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
        const count = def.stack ? rng.between(5, 14) : 1;
        const it = makeItem("weapon", type, id, x, y, count);
        const e = rollEnchant(depth, rng);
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
        const chargeable = ["protection", "add strength", "dexterity", "increase damage", "increase accuracy", "constitution"].includes(type);
        const negative = chargeable && rng.rnd(10) === 0;
        it.plusRing = chargeable ? negative ? -(rng.rnd(3) + 1) : e.plus : 0;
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
        for (let roll = 0; roll < 10; roll++) {
            const tier = Math.min(26, Math.max(1, depth + roll - 6));
            if (def.depth > tier || def.depth <= tier - band) continue;
            min = Math.min(min, depth);
            max = Math.max(max, depth);
        }
    }
    return Number.isFinite(min) ? { min, max } : null;
}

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
        case "weapon": {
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

export function armorClassOf(it: Item | undefined): number {
    if (!it || it.kind !== "armor") return 10;
    const base = ARMORS[it.type]?.armor ?? 10;
    const topazBonus = it.socketGem === "topaz" ? 1 : 0;
    return base - (it.plusArmor ?? 0) - topazBonus;
}

export function defenseOf(rogueArmor: number): number {
    return Math.max(0, 10 - rogueArmor);
}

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
        const plus = it.plusKnown ? (it.plusDam ?? 0) : 0;
        const sock = it.socketGem ? ` [${it.socketGem === "ruby" ? tr("rogueItems.WANDS.fire.name") : it.socketGem === "sapphire" ? tr("rogueItems.itemPower.m11") : tr("rogueItems.itemPower.m12")}]` : "";
        const signed = plus === 0 ? "" : plus > 0 ? `+${plus}` : `${plus}`;
        const fire = launcherDamageOf(it);
        if (fire) return tr("rogueItems.itemPower.m13", { weaponDamageOf: weaponDamageOf(it), fire, signed, sock });
        if (it.type === "excalibur") return tr("rogueItems.itemPower.m14", { weaponDamageOf: weaponDamageOf(it), signed, sock });
        if (WEAPONS[it.type]?.launcher) return tr("rogueItems.itemPower.m15", { weaponDamageOf: weaponDamageOf(it), damage: HAND_THROWN_AMMO.damage, sock });
        return tr("rogueItems.itemPower.m16", { weaponDamageOf: weaponDamageOf(it), signed, sock });
    }
    if (it.kind === "armor") {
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

export function launcherDamageOf(it: Item | undefined): string | null {
    return it && it.kind === "weapon" ? (WEAPONS[it.type]?.fireDamage ?? null) : null;
}

export function needsBow(it: Item): boolean {
    return it.kind === "weapon" && !!WEAPONS[it.type]?.launcher;
}

export const HAND_THROWN_AMMO = { hit: -4, damage: "1d2" } as const;

export const ARROW_BREAK_CHANCE = 0.25;
