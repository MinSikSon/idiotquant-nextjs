/**
 * 아이템 도감 — 아이템 목록과 플레이버 텍스트, 그리고 통달 조건.
 *
 * `DROP-CODEX.md` §4 기획안의 정의를 따른다.
 *
 * ── 5단계 해금 모델 ──────────────────────────────────────────────────────────
 *   0 미발견 (`·`) — 아직 보지도 못함. 줄은 있고 이름/스탯은 숨김.
 *   1 목격   (`◌`) — 시야에 들어옴 (이번 판 한정). 겉모습 이름만 노출. 스탯/층 숨김.
 *   2 획득   (`○`) — 배낭에 들어옴 (이번 판 한정). 겉모습 이름 + 수량. 스탯/층 숨김.
 *   3 식별   (`●`) — 정체 식별 완료 (판을 넘어 영구 보존). 참 이름, 스탯, 나오는 층 띠.
 *   4 통달   (`★`) — 사용 숙련 달성 (판을 넘어 영구 보존). 플레이버 둘째 문단(통달) 해금.
 *
 * ── 통달 조건 ───────────────────────────────────────────────────────────────
 *   무기: 그것으로 20킬
 *   방어구: 입고 1,000걸음
 *   물약·주문서: 5회 마시거나 읽음
 *   지팡이: 15회 쏨
 *   반지: 끼고 1,000걸음
 *   식량·증표: 식별과 동시 (1회)
 */

import { tr } from "@/lib/rogue/i18n";
import {
    ARMORS,
    AMULETS,
    POTIONS,
    RINGS,
    SCROLLS,
    SPELLBOOKS,
    WANDS,
    TOOLS,
    WEAPONS,
    armorClassOf,
    describe,
    itemChar,
    itemDepthRange,
    makeItem,
} from "./items";
import { ORIGINS, RARE_START_CHANCE, RARE_STARTS } from "./origins";
import { type GameState, type Item, type ItemKind } from "./types";

export type CodexCategory =
    | "weapon"
    | "armor"
    | "scroll"
    | "potion"
    | "ring"
    | "wand"
    | "other";

export interface CodexEntry {
    kind: ItemKind;
    type: string;
    key: string;
    name: string;
    category: CodexCategory;
    categoryLabel: string;
    masteryType: "kills" | "steps" | "uses" | "instant";
    masteryGoal: number;
    /** 플레이버 텍스트 1문단 — 식별(3단계) 시 상세에서 보인다. */
    flavor: string;
    /** 플레이버 텍스트 2문단 — 통달(4단계) 시 추가로 열린다. */
    masteryFlavor: string;
}

export const CODEX_ENTRIES: CodexEntry[] = [
    {
        kind: "weapon", type: "sting", key: "weapon:sting", get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.name"); },
        category: "weapon", get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); }, masteryType: "kills", masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.flavor", { v: RARE_START_CHANCE * 100 }); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.masteryFlavor"); },
    },
    // ── 무기 (19종) ───────────────────────────────────────────────────────────
    {
        kind: "weapon",
        type: "dagger",
        key: "weapon:dagger",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_dagger.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_dagger.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_dagger.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "mace",
        key: "weapon:mace",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_mace.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_mace.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_mace.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "spear",
        key: "weapon:spear",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_spear.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_spear.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_spear.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "dart",
        key: "weapon:dart",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_dart.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_dart.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_dart.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "short bow",
        key: "weapon:short bow",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_short_bow.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_short_bow.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_short_bow.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "long bow",
        key: "weapon:long bow",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_long_bow.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_long_bow.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_long_bow.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "elven bow",
        key: "weapon:elven bow",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_elven_bow.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_elven_bow.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_elven_bow.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "sayha bow",
        key: "weapon:sayha bow",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sayha_bow.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sayha_bow.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sayha_bow.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "crossbow",
        key: "weapon:crossbow",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_crossbow.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_crossbow.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_crossbow.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "bolt",
        key: "weapon:bolt",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_bolt.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_bolt.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_bolt.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "pick-axe",
        key: "weapon:pick-axe",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_pick-axe.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_pick-axe.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_pick-axe.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "arrow",
        key: "weapon:arrow",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_arrow.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_arrow.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_arrow.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "long sword",
        key: "weapon:long sword",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_long_sword.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_long_sword.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_long_sword.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "two-handed sword",
        key: "weapon:two-handed sword",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_two-handed_sword.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_two-handed_sword.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_two-handed_sword.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "silver arrow",
        key: "weapon:silver arrow",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_silver_arrow.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_silver_arrow.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_silver_arrow.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "mithril arrow",
        key: "weapon:mithril arrow",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_mithril_arrow.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_mithril_arrow.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_mithril_arrow.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "oriharukon arrow",
        key: "weapon:oriharukon arrow",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_oriharukon_arrow.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_oriharukon_arrow.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_oriharukon_arrow.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "silver sword",
        key: "weapon:silver sword",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_silver_sword.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_silver_sword.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_silver_sword.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "thirsty sword",
        key: "weapon:thirsty sword",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_thirsty_sword.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_thirsty_sword.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_thirsty_sword.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "magic sword",
        key: "weapon:magic sword",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_magic_sword.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_magic_sword.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_magic_sword.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "knight sword",
        key: "weapon:knight sword",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_knight_sword.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_knight_sword.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_knight_sword.masteryFlavor"); },
    },
    {
        kind: "weapon",
        type: "baphomet sword",
        key: "weapon:baphomet sword",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.weapon_baphomet_sword.name"); },
        category: "weapon",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel"); },
        masteryType: "kills",
        masteryGoal: 20,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_baphomet_sword.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.weapon_baphomet_sword.masteryFlavor"); },
    },

    // ── 방어구 (9종) ──────────────────────────────────────────────────────────
    {
        kind: "armor",
        type: "leather",
        key: "armor:leather",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.armor_leather.name"); },
        category: "armor",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.armor_leather.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_leather.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_leather.masteryFlavor"); },
    },
    {
        kind: "armor",
        type: "ring mail",
        key: "armor:ring mail",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.armor_ring_mail.name"); },
        category: "armor",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.armor_leather.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_ring_mail.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_ring_mail.masteryFlavor"); },
    },
    {
        kind: "armor",
        type: "scale mail",
        key: "armor:scale mail",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.armor_scale_mail.name"); },
        category: "armor",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.armor_leather.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_scale_mail.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_scale_mail.masteryFlavor"); },
    },
    {
        kind: "armor",
        type: "chain mail",
        key: "armor:chain mail",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.armor_chain_mail.name"); },
        category: "armor",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.armor_leather.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_chain_mail.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_chain_mail.masteryFlavor"); },
    },
    {
        kind: "armor",
        type: "banded mail",
        key: "armor:banded mail",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.armor_banded_mail.name"); },
        category: "armor",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.armor_leather.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_banded_mail.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_banded_mail.masteryFlavor"); },
    },
    {
        kind: "armor",
        type: "plate mail",
        key: "armor:plate mail",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.armor_plate_mail.name"); },
        category: "armor",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.armor_leather.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_plate_mail.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_plate_mail.masteryFlavor"); },
    },
    {
        kind: "armor",
        type: "mithril mail",
        key: "armor:mithril mail",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.armor_mithril_mail.name"); },
        category: "armor",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.armor_leather.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_mithril_mail.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_mithril_mail.masteryFlavor"); },
    },
    {
        kind: "armor",
        type: "dragon mail",
        key: "armor:dragon mail",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.armor_dragon_mail.name"); },
        category: "armor",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.armor_leather.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_dragon_mail.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_dragon_mail.masteryFlavor"); },
    },
    {
        kind: "armor",
        type: "baphomet mail",
        key: "armor:baphomet mail",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.armor_baphomet_mail.name"); },
        category: "armor",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.armor_leather.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_baphomet_mail.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.armor_baphomet_mail.masteryFlavor"); },
    },

    // ── 주문서 (8종) ─────────────────────────────────────────────────────────
    {
        kind: "scroll",
        type: "magic mapping",
        key: "scroll:magic mapping",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.scroll_magic_mapping.name"); },
        category: "scroll",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.scroll_magic_mapping.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_magic_mapping.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_magic_mapping.masteryFlavor"); },
    },
    {
        kind: "scroll",
        type: "teleport",
        key: "scroll:teleport",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.scroll_teleport.name"); },
        category: "scroll",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.scroll_magic_mapping.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_teleport.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_teleport.masteryFlavor"); },
    },
    {
        kind: "scroll",
        type: "enchant weapon",
        key: "scroll:enchant weapon",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.scroll_enchant_weapon.name"); },
        category: "scroll",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.scroll_magic_mapping.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_enchant_weapon.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_enchant_weapon.masteryFlavor"); },
    },
    {
        kind: "scroll",
        type: "enchant armor",
        key: "scroll:enchant armor",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.scroll_enchant_armor.name"); },
        category: "scroll",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.scroll_magic_mapping.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_enchant_armor.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_enchant_armor.masteryFlavor"); },
    },
    {
        kind: "scroll",
        type: "blessed enchant",
        key: "scroll:blessed enchant",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.scroll_blessed_enchant.name"); },
        category: "scroll",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.scroll_magic_mapping.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_blessed_enchant.flavor") +
            tr("rogueCodex.CODEX_ENTRIES.scroll_blessed_enchant.flavor_2"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_blessed_enchant.masteryFlavor"); },
    },
    {
        kind: "scroll",
        type: "identify",
        key: "scroll:identify",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.scroll_identify.name"); },
        category: "scroll",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.scroll_magic_mapping.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_identify.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_identify.masteryFlavor"); },
    },
    {
        kind: "scroll",
        type: "remove curse",
        key: "scroll:remove curse",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.scroll_remove_curse.name"); },
        category: "scroll",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.scroll_magic_mapping.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_remove_curse.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_remove_curse.masteryFlavor"); },
    },
    {
        kind: "scroll",
        type: "aggravate monsters",
        key: "scroll:aggravate monsters",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.scroll_aggravate_monsters.name"); },
        category: "scroll",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.scroll_magic_mapping.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_aggravate_monsters.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_aggravate_monsters.masteryFlavor"); },
    },
    {
        kind: "scroll",
        type: "transmutation",
        key: "scroll:transmutation",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.scroll_transmutation.name"); },
        category: "scroll",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.scroll_magic_mapping.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_transmutation.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_transmutation.masteryFlavor"); },
    },
    {
        kind: "scroll",
        type: "sleep",
        key: "scroll:sleep",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.scroll_sleep.name"); },
        category: "scroll",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.scroll_magic_mapping.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_sleep.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.scroll_sleep.masteryFlavor"); },
    },

    // ── 물약 (8종) ───────────────────────────────────────────────────────────
    {
        kind: "potion",
        type: "healing",
        key: "potion:healing",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.potion_healing.name"); },
        category: "potion",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.potion_healing.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_healing.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_healing.masteryFlavor"); },
    },
    {
        kind: "potion",
        type: "extra healing",
        key: "potion:extra healing",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.potion_extra_healing.name"); },
        category: "potion",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.potion_healing.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_extra_healing.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_extra_healing.masteryFlavor"); },
    },
    {
        kind: "potion",
        type: "strength",
        key: "potion:strength",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.potion_strength.name"); },
        category: "potion",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.potion_healing.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_strength.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_strength.masteryFlavor"); },
    },
    {
        kind: "potion",
        type: "restore strength",
        key: "potion:restore strength",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.potion_restore_strength.name"); },
        category: "potion",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.potion_healing.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_restore_strength.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_restore_strength.masteryFlavor"); },
    },
    {
        kind: "potion",
        type: "poison",
        key: "potion:poison",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.potion_poison.name"); },
        category: "potion",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.potion_healing.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_poison.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_poison.masteryFlavor"); },
    },
    {
        kind: "potion",
        type: "blindness",
        key: "potion:blindness",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.potion_blindness.name"); },
        category: "potion",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.potion_healing.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_blindness.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_blindness.masteryFlavor"); },
    },
    {
        kind: "potion",
        type: "confusion",
        key: "potion:confusion",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.potion_confusion.name"); },
        category: "potion",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.potion_healing.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_confusion.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_confusion.masteryFlavor"); },
    },
    {
        kind: "potion",
        type: "detect monsters",
        key: "potion:detect monsters",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.potion_detect_monsters.name"); },
        category: "potion",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.potion_healing.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_detect_monsters.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_detect_monsters.masteryFlavor"); },
    },
    {
        kind: "potion",
        type: "revival",
        key: "potion:revival",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.potion_revival.name"); },
        category: "potion",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.potion_healing.categoryLabel"); },
        masteryType: "uses",
        // 주문서·물약은 다 `5` 다 — 한 종만 다르면 「통달」의 뜻이 종마다 갈린다.
        masteryGoal: 5,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_revival.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.potion_revival.masteryFlavor"); },
    },

    // ── 반지 (14종) ──────────────────────────────────────────────────────────
    {
        kind: "ring",
        type: "protection",
        key: "ring:protection",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.name"); },
        category: "ring",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.masteryFlavor"); },
    },
    {
        kind: "ring",
        type: "add strength",
        key: "ring:add strength",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.ring_add_strength.name"); },
        category: "ring",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_add_strength.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_add_strength.masteryFlavor"); },
    },
    {
        kind: "ring",
        type: "regeneration",
        key: "ring:regeneration",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.ring_regeneration.name"); },
        category: "ring",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_regeneration.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_regeneration.masteryFlavor"); },
    },
    {
        kind: "ring",
        type: "searching",
        key: "ring:searching",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.ring_searching.name"); },
        category: "ring",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_searching.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_searching.masteryFlavor"); },
    },
    {
        kind: "ring",
        type: "sustain strength",
        key: "ring:sustain strength",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.ring_sustain_strength.name"); },
        category: "ring",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_sustain_strength.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_sustain_strength.masteryFlavor"); },
    },
    {
        kind: "ring",
        type: "slow digestion",
        key: "ring:slow digestion",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.ring_slow_digestion.name"); },
        category: "ring",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_slow_digestion.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_slow_digestion.masteryFlavor"); },
    },
    {
        kind: "ring",
        type: "teleportation",
        key: "ring:teleportation",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.scroll_teleport.name"); },
        category: "ring",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_teleportation.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_teleportation.masteryFlavor"); },
    },
    {
        kind: "ring",
        type: "see invisible",
        key: "ring:see invisible",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.ring_see_invisible.name"); },
        category: "ring",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_see_invisible.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_see_invisible.masteryFlavor"); },
    },
    {
        kind: "ring",
        type: "adornment",
        key: "ring:adornment",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.ring_adornment.name"); },
        category: "ring",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_adornment.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_adornment.masteryFlavor"); },
    },
    {
        kind: "ring",
        type: "aggravate monsters",
        key: "ring:aggravate monsters",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.ring_aggravate_monsters.name"); },
        category: "ring",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_aggravate_monsters.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_aggravate_monsters.masteryFlavor"); },
    },
    {
        kind: "ring",
        type: "dexterity",
        key: "ring:dexterity",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.ring_dexterity.name"); },
        category: "ring",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_dexterity.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_dexterity.masteryFlavor"); },
    },
    {
        kind: "ring",
        type: "increase damage",
        key: "ring:increase damage",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.ring_increase_damage.name"); },
        category: "ring",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_increase_damage.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_increase_damage.masteryFlavor"); },
    },
    {
        kind: "ring",
        type: "stealth",
        key: "ring:stealth",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.ring_stealth.name"); },
        category: "ring",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_stealth.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_stealth.masteryFlavor"); },
    },
    {
        kind: "ring",
        type: "maintain armor",
        key: "ring:maintain armor",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.ring_maintain_armor.name"); },
        category: "ring",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); },
        masteryType: "steps",
        masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_maintain_armor.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.ring_maintain_armor.masteryFlavor"); },
    },

    // ── 지팡이 (8종) ─────────────────────────────────────────────────────────
    {
        kind: "wand",
        type: "magic missile",
        key: "wand:magic missile",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.name"); },
        category: "wand",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 15,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.masteryFlavor"); },
    },
    {
        kind: "wand",
        type: "lightning",
        key: "wand:lightning",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.wand_lightning.name"); },
        category: "wand",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 15,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_lightning.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_lightning.masteryFlavor"); },
    },
    {
        kind: "wand",
        type: "fire",
        key: "wand:fire",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.wand_fire.name"); },
        category: "wand",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 15,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_fire.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_fire.masteryFlavor"); },
    },
    {
        kind: "wand",
        type: "cold",
        key: "wand:cold",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.wand_cold.name"); },
        category: "wand",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 15,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_cold.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_cold.masteryFlavor"); },
    },
    {
        kind: "wand",
        type: "slow monster",
        key: "wand:slow monster",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.wand_slow_monster.name"); },
        category: "wand",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 15,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_slow_monster.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_slow_monster.masteryFlavor"); },
    },
    {
        kind: "wand",
        type: "haste monster",
        key: "wand:haste monster",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.wand_haste_monster.name"); },
        category: "wand",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 15,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_haste_monster.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_haste_monster.masteryFlavor"); },
    },
    {
        kind: "wand",
        type: "teleport away",
        key: "wand:teleport away",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.wand_teleport_away.name"); },
        category: "wand",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 15,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_teleport_away.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_teleport_away.masteryFlavor"); },
    },
    {
        kind: "wand",
        type: "digging",
        key: "wand:digging",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.wand_digging.name"); },
        category: "wand",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 15,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_digging.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_digging.masteryFlavor"); },
    },
    {
        kind: "wand",
        type: "swapping",
        key: "wand:swapping",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.wand_swapping.name"); },
        category: "wand",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 15,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_swapping.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_swapping.masteryFlavor"); },
    },
    {
        kind: "wand",
        type: "gust",
        key: "wand:gust",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.wand_gust.name"); },
        category: "wand",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 15,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_gust.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_gust.masteryFlavor"); },
    },
    {
        kind: "wand",
        type: "cancel",
        key: "wand:cancel",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.wand_cancel.name"); },
        category: "wand",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 15,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_cancel.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.wand_cancel.masteryFlavor"); },
    },

    // ── 그 밖 (3종) ──────────────────────────────────────────────────────────
    {
        kind: "food",
        type: "food ration",
        key: "food:food ration",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.food_food_ration.name"); },
        category: "other",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.food_food_ration.categoryLabel"); },
        masteryType: "instant",
        masteryGoal: 1,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.food_food_ration.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.food_food_ration.masteryFlavor"); },
    },
    {
        kind: "amulet",
        type: "amulet",
        key: "amulet:amulet",
        get name() { return tr("rogueCodex.CODEX_ENTRIES.amulet_amulet.name"); },
        category: "other",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.food_food_ration.categoryLabel"); },
        masteryType: "instant",
        masteryGoal: 1,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.amulet_amulet.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.amulet_amulet.masteryFlavor"); },
    },
    {
        kind: "tool",
        type: "tinning kit",
        key: "tool:tinning kit",
        get name() { return TOOLS["tinning kit"].name; },
        category: "other",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.food_food_ration.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 10,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.tool_tinning_kit.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.tool_tinning_kit.masteryFlavor"); },
    },
    {
        kind: "tool",
        type: "magic marker",
        key: "tool:magic marker",
        get name() { return TOOLS["magic marker"].name; },
        category: "other",
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.food_food_ration.categoryLabel"); },
        masteryType: "uses",
        masteryGoal: 10,
        get flavor() { return tr("rogueCodex.CODEX_ENTRIES.tool_magic_marker.flavor"); },
        get masteryFlavor() { return tr("rogueCodex.CODEX_ENTRIES.tool_magic_marker.masteryFlavor"); },
    },
    ...Object.entries(SPELLBOOKS).filter(([type]) => type !== "blank").map(([type, def]) => ({
        kind: "spellbook" as const,
        type,
        key: `spellbook:${type}`,
        get name() { return tr("rogueCodex.top.m11", { name: def.name }); },
        category: "other" as const,
        get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.food_food_ration.categoryLabel"); },
        masteryType: "uses" as const,
        masteryGoal: 3,
        get flavor() { return tr("rogueCodex.top.m12"); },
        get masteryFlavor() { return tr("rogueCodex.top.m13"); },
    })),
];

// 표에 새 장신구가 추가되면 도감에도 빠지지 않도록 효과표에서 기본 항목을 채운다.
// 희귀 시작 장비도 일반 장비와 같은 식별·통달 규칙을 쓴다.
for (const [origin, rare] of Object.entries(RARE_STARTS)) {
    if (rare.type === "sting") continue; // 오크 감지 설명을 가진 기존 항목.
    CODEX_ENTRIES.push({
        kind: rare.kind, type: rare.type, key: `${rare.kind}:${rare.type}`,
        get name() { return rare.kind === "weapon" ? WEAPONS[rare.type].name : tr("rogueCodex.top.wandName", { name: WANDS[rare.type].name }); },
        category: rare.kind, get categoryLabel() { return rare.kind === "weapon" ? tr("rogueCodex.CODEX_ENTRIES.weapon_sting.categoryLabel") : tr("rogueCodex.CODEX_ENTRIES.wand_magic_missile.categoryLabel"); },
        masteryType: rare.kind === "weapon" ? "kills" : "uses", masteryGoal: rare.kind === "weapon" ? 20 : 15,
        get flavor() { return tr("rogueCodex.top.m2", { character: rare.character, name: ORIGINS[origin as keyof typeof RARE_STARTS].name, v: RARE_START_CHANCE * 100, v2: rare.type === "gimli axe" ? tr("rogueCodex.top.m1") : "" }); },
        get masteryFlavor() { return tr("rogueCodex.top.m3", { character: rare.character }); },
    });
}

/** 드롭 층 대신 보여 주는 희귀 시작 장비의 획득 경로. */
export function rareStartSource(kind: ItemKind, type: string): string | null {
    const found = Object.entries(RARE_STARTS).find(([, rare]) => rare.kind === kind && rare.type === type);
    if (!found) return null;
    return tr("rogueCodex.rareStartSource.m1", { name: ORIGINS[found[0] as keyof typeof RARE_STARTS].name, v: RARE_START_CHANCE * 100 });
}

const codexKeys = new Set(CODEX_ENTRIES.map((entry) => entry.key));
for (const [type, def] of Object.entries(RINGS)) {
    const key = `ring:${type}`;
    if (codexKeys.has(key)) continue;
    CODEX_ENTRIES.push({ kind: "ring", type, key, get name() { return def.name; }, category: "ring", get categoryLabel() { return tr("rogueCodex.CODEX_ENTRIES.ring_protection.categoryLabel"); }, masteryType: "steps", masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.top.m6", { v: type === "hunger" ? tr("rogueCodex.top.m4") : tr("rogueCodex.top.m5") }); }, get masteryFlavor() { return tr("rogueCodex.top.m7"); } });
    codexKeys.add(key);
}
for (const [type, def] of Object.entries(AMULETS)) {
    const key = `amulet:${type}`;
    if (codexKeys.has(key)) continue;
    CODEX_ENTRIES.push({ kind: "amulet", type, key, get name() { return def.name; }, category: "other", get categoryLabel() { return tr("rogueCodex.top.m8"); }, masteryType: "steps", masteryGoal: 1000,
        get flavor() { return tr("rogueCodex.top.m9"); }, get masteryFlavor() { return tr("rogueCodex.top.m10"); } });
    codexKeys.add(key);
}

export const CODEX_BY_KEY: Record<string, CodexEntry> = Object.fromEntries(
    CODEX_ENTRIES.map((e) => [e.key, e]),
);

/**
 * 5단계 해금 판정.
 *
 * 0: 미발견 (`·`)
 * 1: 목격   (`◌`) — 시야 진입 (이번 판 한정)
 * 2: 획득   (`○`) — 배낭 소지 (이번 판 한정)
 * 3: 식별   (`●`) — 정체 식별 (판을 넘어 영구 보존)
 * 4: 통달   (`★`) — 사용 숙련 달성 (판을 넘어 영구 보존)
 */
export function itemCodexStage(
    entry: CodexEntry,
    state: GameState,
): 0 | 1 | 2 | 3 | 4 {
    const key = entry.key;
    const isIdentified = !!(state.itemCodex?.[key] || state.known?.[key]);
    const usage = state.itemUsage?.[key] ?? 0;

    if (isIdentified) {
        if (usage >= entry.masteryGoal) return 4;
        return 3;
    }

    // 협동전 도감은 파티가 함께 보므로 어느 영웅의 배낭에 있든 획득으로 보인다.
    const inPack = state.heroes.some((hero) => hero.pack.some(
        (it) => it.kind === entry.kind && it.type === entry.type,
    ));
    if (inPack) return 2;

    if (state.seenItems?.[key]) return 1;

    return 0;
}

export interface CodexProgressSummary {
    identifiedCount: number;
    masteredCount: number;
    totalCount: number;
    byCategory: Record<
        CodexCategory,
        { identified: number; mastered: number; total: number }
    >;
}

export function itemCodexProgress(
    itemCodex: Record<string, boolean> = {},
    itemUsage: Record<string, number> = {},
): CodexProgressSummary {
    const totalCount = CODEX_ENTRIES.length;
    let identifiedCount = 0;
    let masteredCount = 0;

    const byCategory: Record<
        CodexCategory,
        { identified: number; mastered: number; total: number }
    > = {
        weapon: { identified: 0, mastered: 0, total: 0 },
        armor: { identified: 0, mastered: 0, total: 0 },
        scroll: { identified: 0, mastered: 0, total: 0 },
        potion: { identified: 0, mastered: 0, total: 0 },
        ring: { identified: 0, mastered: 0, total: 0 },
        wand: { identified: 0, mastered: 0, total: 0 },
        other: { identified: 0, mastered: 0, total: 0 },
    };

    for (const e of CODEX_ENTRIES) {
        byCategory[e.category].total++;
        const ided = !!itemCodex[e.key];
        const usage = itemUsage[e.key] ?? 0;
        const mastered = ided && usage >= e.masteryGoal;

        if (ided) {
            identifiedCount++;
            byCategory[e.category].identified++;
        }
        if (mastered) {
            masteredCount++;
            byCategory[e.category].mastered++;
        }
    }

    return {
        identifiedCount,
        masteredCount,
        totalCount,
        byCategory,
    };
}

/**
 * 아이템의 통계 요약 (식별된 경우만 출력할 문자열).
 */
export function weaponCodexSource(type: string): string {
    if (type === "sting") return tr("rogueCodex.weaponCodexSource.m1", { v: RARE_START_CHANCE * 100 });
    const rare = rareStartSource("weapon", type);
    if (rare) return rare;
    if (type === "excalibur") return tr("rogueCodex.weaponCodexSource.m2");
    if (WEAPONS[type]?.noDrop) return tr("rogueCodex.weaponCodexSource.m3");
    const depths = itemDepthRange("weapon", type);
    return depths ? tr("rogueCodex.weaponCodexSource.m4", { min: depths.min, max: depths.max }) : tr("rogueCodex.weaponCodexSource.m5");
}

export function itemCodexStats(entry: CodexEntry): string {
    const depths = itemDepthRange(entry.kind, entry.type);
    const depthStr = depths ? tr("rogueCodex.weaponCodexSource.m4", { min: depths.min, max: depths.max }) : tr("rogueCodex.weaponCodexSource.m5");

    switch (entry.kind) {
        case "weapon": {
            const def = WEAPONS[entry.type];
            // 바닥에 안 떨어지는 것은 층 띠가 없다 — 「1–26층」으로 적으면 거짓말이 된다.
            return `Dmg:${def?.damage ?? "1d2"} · ${weaponCodexSource(entry.type)}`;
        }
        case "armor": {
            const def = ARMORS[entry.type];
            return `AC:${def?.armor ?? 10} · ${depthStr}`;
        }
        case "potion":
        case "scroll":
        case "spellbook":
        case "ring":
            return depthStr;
        case "wand":
            return rareStartSource("wand", entry.type) ?? depthStr;
        case "food":
            return entry.type === "food ration" ? tr("rogueCodex.itemCodexStats.m1") : tr("rogueCodex.itemCodexStats.m2");
        case "tool":
            return entry.type === "magic marker" ? tr("rogueCodex.itemCodexStats.m3", { v: depths?.min ?? 1 }) : tr("rogueCodex.itemCodexStats.m4", { v: depths?.min ?? 1 });
        case "amulet":
            return entry.type === "amulet" ? tr("rogueCodex.itemCodexStats.m5") : tr("rogueCodex.itemCodexStats.m6", { depthStr });
        default:
            return depthStr;
    }
}
