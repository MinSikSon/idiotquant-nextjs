
export type LedgerKind = "income" | "expense" | "saving";

export const KIND_ORDER: LedgerKind[] = ["income", "expense", "saving"];

export interface LedgerCategory {
    key: string;
    label: string;
    id?: number;
}

export const INCOME_CATEGORIES: LedgerCategory[] = [
    { key: "salary", label: "급여" },
    { key: "dividend", label: "주식 배당" },
    { key: "interest", label: "이자" },
    { key: "etc", label: "기타" },
];

export const EXPENSE_CATEGORIES: LedgerCategory[] = [
    { key: "fixed", label: "고정비" },
    { key: "living", label: "생활비" },
    { key: "etc", label: "기타" },
];

export const SAVING_CATEGORIES: LedgerCategory[] = [
    { key: "deposit", label: "예·적금" },
    { key: "invest", label: "투자" },
    { key: "pension", label: "연금" },
    { key: "etc", label: "기타" },
];

const PRESETS: Record<LedgerKind, LedgerCategory[]> = {
    income: INCOME_CATEGORIES,
    expense: EXPENSE_CATEGORIES,
    saving: SAVING_CATEGORIES,
};

export const presetsOf = (kind: LedgerKind) => PRESETS[kind];

export const KIND_STYLE: Record<LedgerKind, {
    label: string;
    solid: string;
    bar: string;
    badge: string;
    amount: string;
}> = {
    income: {
        label: "수입",
        solid: "bg-brand border-brand text-brand-on",
        bar: "bg-brand",
        badge: "bg-brand-light text-brand-ink dark:bg-brand-muted/60 dark:text-brand-ink",
        amount: "text-brand-ink",
    },
    expense: {
        label: "지출",
        solid: "bg-red-600 border-red-600 text-white",
        bar: "bg-red-500",
        badge: "bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400",
        amount: "text-neutral-900 dark:text-neutral-100",
    },
    saving: {
        label: "저축",
        solid: "bg-blue-600 border-blue-600 text-white",
        bar: "bg-blue-500",
        badge: "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",
        amount: "text-blue-700 dark:text-blue-400",
    },
};

const CAT_PREFIX = "cat:";
export const catKey = (id: number) => `${CAT_PREFIX}${id}`;

const FROZEN_PREFIX = "custom:";
export const frozenKey = (label: string) => `${FROZEN_PREFIX}${label}`;

const RETIRED_PRESETS: Record<string, string> = {
    "expense:invest": "투자",
};

export interface StoredCategory {
    id: number;
    kind: LedgerKind;
    label: string;
}

export function categoriesOf(kind: LedgerKind, custom: StoredCategory[] = []): LedgerCategory[] {
    const mine = custom
        .filter((c) => c.kind === kind)
        .map((c) => ({ key: catKey(c.id), label: c.label, id: c.id }));
    return [...presetsOf(kind), ...mine];
}

export function categoryLabel(kind: LedgerKind, key: string, custom: StoredCategory[] = []) {
    const preset = presetsOf(kind).find((c) => c.key === key);
    if (preset) return preset.label;

    const retired = RETIRED_PRESETS[`${kind}:${key}`];
    if (retired) return retired;

    if (key.startsWith(CAT_PREFIX)) {
        const id = Number(key.slice(CAT_PREFIX.length));
        return custom.find((c) => c.id === id)?.label ?? "지운 항목";
    }

    if (key.startsWith(FROZEN_PREFIX)) return key.slice(FROZEN_PREFIX.length);
    return key;
}
