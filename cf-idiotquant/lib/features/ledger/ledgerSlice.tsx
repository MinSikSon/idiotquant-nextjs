import { isPending, isFulfilled, isRejected, type PayloadAction } from "@reduxjs/toolkit";
import { createAppSlice } from "@/lib/createAppSlice";
import {
    getLedger, addLedgerEntry, updateLedgerEntry, deleteLedgerEntry, reorderLedgerEntries,
    getLedgerCategories, addLedgerCategory, renameLedgerCategory, deleteLedgerCategory,
    getLedgerAccess, createLedgerInvite,
    getLedgerBalances, putLedgerBalance, deleteLedgerBalance,
    type LedgerEntry, type NewLedgerEntry, type LedgerAccess, type LedgerMember,
} from "./ledgerAPI";
import { rangeStart, type LedgerBalance, type BalanceItem } from "./balances";
import { catKey, frozenKey, type LedgerKind, type StoredCategory } from "./categories";

export function currentMonthKst(): string {
    return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 7);
}

const ownerOf = (getState: () => unknown) =>
    (getState() as { ledger: { activeOwner: string | null } }).ledger.activeOwner;

const posOf = (e: LedgerEntry) => e.position ?? -e.id;

const byRecent = (a: LedgerEntry, b: LedgerEntry) =>
    b.entry_date.localeCompare(a.entry_date) || posOf(a) - posOf(b) || b.id - a.id;

interface LedgerState {
    state: "init" | "pending" | "fulfilled" | "rejected";
    month: string;
    entries: LedgerEntry[];
    categories: StoredCategory[];
    activeOwner: string | null;
    ledgers: LedgerAccess[];
    members: LedgerMember[];
    inviteToken: string | null;
    balances: LedgerBalance[];
    mutating: boolean;
    error: string | null;
    requests: Record<string, true>;
    latestReads: Record<string, string>;
}



const initialState: LedgerState = {
    state: "init",
    month: currentMonthKst(),
    entries: [],
    categories: [],
    activeOwner: null,
    ledgers: [],
    members: [],
    inviteToken: null,
    balances: [],
    mutating: false,
    error: null,
    requests: {},
    latestReads: {},
};

export const ledgerSlice = createAppSlice({
    name: "ledger",
    initialState,
    reducers: (create) => ({
        setLedgerMonth: create.reducer((state, action: PayloadAction<string>) => {
            if (state.month === action.payload) return;
            state.month = action.payload;
            delete state.latestReads["ledger/reqGetLedger"];
            delete state.latestReads["ledger/reqGetLedgerBalances"];
            state.balances = [];
            state.entries = [];
            state.state = "pending";
            state.error = null;
        }),

        reqGetLedger: create.asyncThunk(
            async (month: string, { getState }) => {
                const result = await getLedger(ownerOf(getState), month);
                if (result?.success === false) throw new Error(result?.error ?? "API error");
                return result;
            },
            {
                pending: (state) => { state.state = "pending"; state.error = null; },
                fulfilled: (state, action) => {
                    if (!state.requests[action.meta.requestId] || state.latestReads["ledger/reqGetLedger"] !== action.meta.requestId) return;
                    if (action.meta.arg !== state.month) return;
                    state.entries = (action.payload?.data ?? []) as LedgerEntry[];
                    state.state = "fulfilled";
                },
                rejected: (state, action) => {
                    if (!state.requests[action.meta.requestId] || state.latestReads["ledger/reqGetLedger"] !== action.meta.requestId) return;
                    if (action.meta.arg !== state.month) return;
                    state.state = "rejected";
                    state.error = action.error?.message ?? null;
                },
            }
        ),

        reqAddLedgerEntry: create.asyncThunk(
            async (entry: NewLedgerEntry, { getState }) => {
                const result = await addLedgerEntry(ownerOf(getState), entry);
                if (result?.success === false) throw new Error(result?.error ?? "API error");
                return result;
            },
            {
                pending: (state) => { state.mutating = true; state.error = null; },
                fulfilled: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    const entry = action.payload?.data as LedgerEntry | undefined;
                    if (!entry) return;
                    if (entry.entry_date.startsWith(state.month)) {
                        state.entries = [entry, ...state.entries].sort(byRecent);
                    }
                },
                rejected: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    state.error = action.error?.message ?? null;
                },
            }
        ),

        reqReorderLedgerEntries: create.asyncThunk(
            async ({ date, ids }: { date: string; ids: number[] }, { getState }) => {
                const result = await reorderLedgerEntries(ownerOf(getState), date, ids);
                if (result?.success === false) throw new Error(result?.error ?? "API error");
                return result;
            },
            {
                pending: (state, action) => {
                    state.error = null;
                    const { date, ids } = action.meta.arg;
                    state.entries = state.entries
                        .map((e) => {
                            const index = ids.indexOf(e.id);
                            return index === -1 ? e : { ...e, entry_date: date, position: index };
                        })
                        .sort(byRecent);
                },
                fulfilled: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    const moved = (action.payload?.data?.entries ?? []) as LedgerEntry[];
                    if (moved.length === 0) return;
                    const movedIds = new Set(moved.map((e) => e.id));
                    state.entries = [...state.entries.filter((e) => !movedIds.has(e.id)), ...moved]
                        .sort(byRecent);
                },
                rejected: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return; state.error = action.error?.message ?? null; },
            }
        ),


        setActiveOwner: create.reducer((state, action: PayloadAction<string | null>) => {
            if (state.activeOwner === action.payload) return;
            state.activeOwner = action.payload;
            state.requests = {};
            state.latestReads = {};
            state.balances = [];
            state.mutating = false;
            state.entries = [];
            state.categories = [];
            state.state = "pending";
            state.error = null;
        }),

        clearLedgerInvite: create.reducer((state) => { state.inviteToken = null; }),

        reqGetLedgerAccess: create.asyncThunk(
            async () => {
                const result = await getLedgerAccess();
                if (result?.success === false) throw new Error(result?.error ?? "API error");
                return result;
            },
            {
                fulfilled: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.ledgers = (action.payload?.data?.ledgers ?? []) as LedgerAccess[];
                    state.members = (action.payload?.data?.members ?? []) as LedgerMember[];
                    if (state.activeOwner && !state.ledgers.some(l => l.owner_user_id === state.activeOwner)) {
                        state.activeOwner = null;
                        state.requests = {};
                        state.latestReads = {};
                        state.balances = [];
                        state.mutating = false;
                        state.entries = [];
                        state.categories = [];
                    }
                },
                rejected: () => {},
            }
        ),

        reqCreateLedgerInvite: create.asyncThunk(
            async () => {
                const result = await createLedgerInvite();
                if (result?.success === false) throw new Error(result?.error ?? "API error");
                return result;
            },
            {
                pending: (state) => { state.mutating = true; state.error = null; state.inviteToken = null; },
                fulfilled: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    state.inviteToken = (action.payload?.data?.token as string) ?? null;
                },
                rejected: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    state.error = action.error?.message ?? null;
                },
            }
        ),

        reqGetLedgerCategories: create.asyncThunk(
            async (_: void, { getState }) => {
                const result = await getLedgerCategories(ownerOf(getState));
                if (result?.success === false) throw new Error(result?.error ?? "API error");
                return result;
            },
            {
                fulfilled: (state, action) => {
                    if (!state.requests[action.meta.requestId] || state.latestReads["ledger/reqGetLedgerCategories"] !== action.meta.requestId) return;
                    state.categories = (action.payload?.data ?? []) as StoredCategory[];
                },
                rejected: () => {},
            }
        ),

        reqAddLedgerCategory: create.asyncThunk(
            async ({ kind, label }: { kind: LedgerKind; label: string }, { getState }) => {
                const result = await addLedgerCategory(ownerOf(getState), kind, label);
                if (result?.success === false) throw new Error(result?.error ?? "API error");
                return result;
            },
            {
                pending: (state) => { state.mutating = true; state.error = null; },
                fulfilled: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    const category = action.payload?.data as StoredCategory | undefined;
                    if (!category) return;
                    if (state.categories.some((c) => c.id === category.id)) return;
                    state.categories = [...state.categories, category];
                },
                rejected: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    state.error = action.error?.message ?? null;
                },
            }
        ),

        reqRenameLedgerCategory: create.asyncThunk(
            async ({ id, label }: { id: number; label: string }, { getState }) => {
                const result = await renameLedgerCategory(ownerOf(getState), id, label);
                if (result?.success === false) throw new Error(result?.error ?? "API error");
                return result;
            },
            {
                pending: (state) => { state.mutating = true; state.error = null; },
                fulfilled: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    const category = action.payload?.data as StoredCategory | undefined;
                    if (!category) return;
                    state.categories = state.categories.map((c) => (c.id === category.id ? category : c));
                },
                rejected: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    state.error = action.error?.message ?? null;
                },
            }
        ),

        reqDeleteLedgerCategory: create.asyncThunk(
            async ({ id }: { id: number; label: string }, { getState }) => {
                const result = await deleteLedgerCategory(ownerOf(getState), id);
                if (result?.success === false) throw new Error(result?.error ?? "API error");
                return id;
            },
            {
                pending: (state) => { state.mutating = true; state.error = null; },
                fulfilled: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    state.categories = state.categories.filter((c) => c.id !== action.payload);
                    const frozen = frozenKey(action.meta.arg.label);
                    const key = catKey(action.payload);
                    state.entries = state.entries.map((e) =>
                        e.category === key ? { ...e, category: frozen } : e
                    );
                },
                rejected: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    state.error = action.error?.message ?? null;
                },
            }
        ),

        reqUpdateLedgerEntry: create.asyncThunk(
            async ({ id, entry }: { id: number; entry: NewLedgerEntry }, { getState }) => {
                const result = await updateLedgerEntry(ownerOf(getState), id, entry);
                if (result?.success === false) throw new Error(result?.error ?? "API error");
                return result;
            },
            {
                pending: (state) => { state.mutating = true; state.error = null; },
                fulfilled: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    const entry = action.payload?.data as LedgerEntry | undefined;
                    if (!entry) return;
                    if (!entry.entry_date.startsWith(state.month)) {
                        state.entries = state.entries.filter((e) => e.id !== entry.id);
                        return;
                    }
                    state.entries = state.entries
                        .map((e) => (e.id === entry.id ? entry : e))
                        .sort(byRecent);
                },
                rejected: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    state.error = action.error?.message ?? null;
                },
            }
        ),

        reqDeleteLedgerEntry: create.asyncThunk(
            async (id: number, { getState }) => {
                const result = await deleteLedgerEntry(ownerOf(getState), id);
                if (result?.success === false) throw new Error(result?.error ?? "API error");
                return id;
            },
            {
                pending: (state) => { state.mutating = true; state.error = null; },
                fulfilled: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    state.entries = state.entries.filter((e) => e.id !== action.payload);
                },
                rejected: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    state.error = action.error?.message ?? null;
                },
            }
        ),

        reqGetLedgerBalances: create.asyncThunk(
            async (arg: { month: string; months: number }, { getState }) => {
                const from = rangeStart(arg.month, arg.months);
                const result = await getLedgerBalances(ownerOf(getState), from, arg.month);
                if (result?.success === false) throw new Error(result?.error ?? "API error");
                return result;
            },
            {
                pending: (state) => { state.error = null; },
                fulfilled: (state, action) => {
                    if (!state.requests[action.meta.requestId] || state.latestReads["ledger/reqGetLedgerBalances"] !== action.meta.requestId) return;
                    if (action.meta.arg.month !== state.month) return;
                    state.balances = (action.payload?.data?.balances ?? []) as LedgerBalance[];
                },
                rejected: (state, action) => {
                    if (!state.requests[action.meta.requestId] || state.latestReads["ledger/reqGetLedgerBalances"] !== action.meta.requestId) return;
                    if (action.meta.arg.month !== state.month) return;
                    state.error = action.error?.message ?? null;
                },
            }
        ),

        reqPutLedgerBalance: create.asyncThunk(
            async (
                arg: { month: string; assets: number; liabilities: number; items: BalanceItem[] },
                { getState },
            ) => {
                const result = await putLedgerBalance(
                    ownerOf(getState), arg.month, arg.assets, arg.liabilities, arg.items,
                );
                if (result?.success === false) throw new Error(result?.error ?? "API error");
                if (!Array.isArray(result?.data?.balance?.items)) {
                    throw new Error("항목 저장을 지원하는 서버 업데이트가 필요합니다. 입력한 항목은 저장되지 않았습니다.");
                }
                return result;
            },
            {
                pending: (state) => { state.mutating = true; state.error = null; },
                fulfilled: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    const saved = action.payload?.data?.balance as LedgerBalance | undefined;
                    if (!saved) return;
                    const rest = state.balances.filter((b) => b.month !== saved.month);
                    state.balances = [...rest, saved].sort((a, b) => a.month.localeCompare(b.month));
                },
                rejected: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    state.error = action.error?.message ?? null;
                },
            }
        ),

        reqDeleteLedgerBalance: create.asyncThunk(
            async (month: string, { getState }) => {
                const result = await deleteLedgerBalance(ownerOf(getState), month);
                if (result?.success === false) throw new Error(result?.error ?? "API error");
                return month;
            },
            {
                pending: (state) => { state.mutating = true; state.error = null; },
                fulfilled: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    state.balances = state.balances.filter((b) => b.month !== action.payload);
                },
                rejected: (state, action) => {
                    if (!state.requests[action.meta.requestId]) return;
                    state.mutating = false;
                    state.error = action.error?.message ?? null;
                },
            }
        ),
    }),
    extraReducers: (builder) => {
        builder.addMatcher(
            (action): action is { type: string; meta: { requestId: string } } =>
                isPending(action) && action.type.startsWith("ledger/"),
            (state, action) => {
                state.requests[action.meta.requestId] = true;
                if (["ledger/reqGetLedger", "ledger/reqGetLedgerCategories", "ledger/reqGetLedgerBalances"].includes(action.type.slice(0, -8))) {
                    state.latestReads[action.type.slice(0, -8)] = action.meta.requestId;
                }
            },
        );
        builder.addMatcher(
            (action): action is { type: string; meta: { requestId: string } } =>
                (isFulfilled(action) || isRejected(action)) && action.type.startsWith("ledger/"),
            (state, action) => { delete state.requests[action.meta.requestId]; },
        );
    },
    selectors: {
        selectLedgerMonth: (state) => state.month,
        selectLedgerEntries: (state) => state.entries,
        selectLedgerCategories: (state) => state.categories,
        selectActiveOwner: (state) => state.activeOwner,
        selectLedgerAccess: (state) => state.ledgers,
        selectLedgerMembers: (state) => state.members,
        selectLedgerInviteToken: (state) => state.inviteToken,
        selectLedgerState: (state) => state.state,
        selectLedgerMutating: (state) => state.mutating,
        selectLedgerError: (state) => state.error,
        selectLedgerBalances: (state) => state.balances,
    },
});

export const {
    setLedgerMonth, reqGetLedger, reqAddLedgerEntry, reqUpdateLedgerEntry, reqDeleteLedgerEntry,
    reqReorderLedgerEntries,
    reqGetLedgerCategories, reqAddLedgerCategory, reqRenameLedgerCategory, reqDeleteLedgerCategory,
    setActiveOwner, clearLedgerInvite, reqGetLedgerAccess, reqCreateLedgerInvite,
    reqGetLedgerBalances, reqPutLedgerBalance, reqDeleteLedgerBalance,
} = ledgerSlice.actions;
export const {
    selectLedgerMonth,
    selectLedgerEntries,
    selectLedgerCategories,
    selectActiveOwner,
    selectLedgerAccess,
    selectLedgerMembers,
    selectLedgerInviteToken,
    selectLedgerState,
    selectLedgerMutating,
    selectLedgerError,
    selectLedgerBalances,
} = ledgerSlice.selectors;
