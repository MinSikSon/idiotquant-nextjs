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

/** 최신 날짜가 위. 같은 날은 손으로 정한 순서(position)를 따르고, 그 다음이 id 다.
 *  워커 ORDER BY 와 글자 그대로 같은 기준이어야 한다 — 다르면 저장 직후 화면과
 *  다시 불러온 화면의 줄 순서가 달라진다. position 이 없던 시절 줄은 -id 로 센다. */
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

        /**
         * 끌어놓기 — "이 날의 순서는 이것이다" 하나만 보낸다.
         * 같은 날 안에서 자리를 바꾼 것도, 다른 날에서 끌어온 것도 도착한 날의
         * 목록으로는 똑같아서, 부르는 쪽도 받는 쪽도 구분할 일이 없다.
         */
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


        /** 보는 가계부를 바꾼다. 달 전환과 같은 이유로 목록을 비운다 —
            남의 가계부 제목 아래에 내 합계가 잠깐이라도 떠 있으면 안 된다. */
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
                    // 같은 이름을 다시 넣으면 워커가 기존 행을 그대로 준다 — 중복으로 쌓지 않는다.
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
                    // 워커가 지우기 직전에 그 내역들을 custom:<라벨> 로 굳혔다. 화면의 내역도
                    // 같은 값으로 맞춰두지 않으면 다시 조회하기 전까지 "지운 항목"으로 보인다.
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

        /* ── 월별 잔액 ────────────────────────────────────────────
         *
         * 내역과 달리 **여러 달을 한 번에** 읽는다 — 달별 증감을 그리려면 이웃한
         * 달이 같이 있어야 하기 때문이다. 그래서 달을 옮겨도 구간만 밀릴 뿐
         * 다시 읽는 모양은 같다. */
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
