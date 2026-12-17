import { apiRequest } from "../apiRequest";
import type { BalanceItem } from "./balances";
import type { LedgerKind, StoredCategory } from "./categories";

export interface LedgerEntry {
    id: number;
    entry_date: string;
    kind: LedgerKind;
    category: string;
    amount: number;
    memo: string | null;
    created_at: number;
    created_by?: string | null;
    created_by_name?: string | null;
    updated_by?: string | null;
    updated_by_name?: string | null;
    updated_at?: number | null;
    /** 같은 날 안에서 손으로 정한 순서. 작을수록 위. 0029 이전 줄은 null 이다. */
    position?: number | null;
}

export interface NewLedgerEntry {
    entry_date: string;
    kind: LedgerKind;
    category: string;
    amount: number;
    memo?: string;
}

const ledgerRequest = (subUrl: string, method = "GET", body?: object) =>
    apiRequest(subUrl, { method, body });

type Owner = string | null;
const own = (owner: Owner) => (owner ? `owner=${encodeURIComponent(owner)}` : "");
const q = (...parts: string[]) => {
    const joined = parts.filter(Boolean).join("&");
    return joined ? `?${joined}` : "";
};

export const getLedger = (owner: Owner, month: string) =>
    ledgerRequest(`/user/ledger${q(`month=${month}`, own(owner))}`);

export const addLedgerEntry = (owner: Owner, entry: NewLedgerEntry) =>
    ledgerRequest(`/user/ledger${q(own(owner))}`, "POST", entry);

// 수정·삭제의 id 는 쿼리로 보낸다 — 프록시가 non-GET body 에 주문 필드를 병합하기 때문.
export const updateLedgerEntry = (owner: Owner, id: number, entry: NewLedgerEntry) =>
    ledgerRequest(`/user/ledger${q(`id=${id}`, own(owner))}`, "PUT", entry);

export const deleteLedgerEntry = (owner: Owner, id: number) =>
    ledgerRequest(`/user/ledger${q(`id=${id}`, own(owner))}`, "DELETE");

/** "이 날의 순서는 이것이다". 같은 날 안에서 자리를 바꾼 것도, 다른 날에서
 *  끌어온 것도 도착한 날의 목록으로는 똑같이 표현된다 — 그래서 부르는 곳도 하나다. */
export const reorderLedgerEntries = (owner: Owner, date: string, ids: number[]) =>
    ledgerRequest(`/user/ledger/reorder${q(`date=${date}`, own(owner))}`, "POST", { ids });

export type { StoredCategory };

export const getLedgerCategories = (owner: Owner) =>
    ledgerRequest(`/user/ledger/categories${q(own(owner))}`);

export const addLedgerCategory = (owner: Owner, kind: LedgerKind, label: string) =>
    ledgerRequest(`/user/ledger/categories${q(own(owner))}`, "POST", { kind, label });

export const renameLedgerCategory = (owner: Owner, id: number, label: string) =>
    ledgerRequest(`/user/ledger/categories${q(`id=${id}`, own(owner))}`, "PUT", { label });

export const deleteLedgerCategory = (owner: Owner, id: number) =>
    ledgerRequest(`/user/ledger/categories${q(`id=${id}`, own(owner))}`, "DELETE");

export type { LedgerBalance } from "./balances";

export const getLedgerBalances = (owner: Owner, from: string, to: string) =>
    ledgerRequest(`/user/ledger/balances${q(`from=${from}`, `to=${to}`, own(owner))}`);

export const putLedgerBalance = (
    owner: Owner, month: string, assets: number, liabilities: number, items?: BalanceItem[],
) =>
    ledgerRequest(`/user/ledger/balances${q(`month=${month}`, own(owner))}`, "PUT",
        { assets, liabilities, items });

export const deleteLedgerBalance = (owner: Owner, month: string) =>
    ledgerRequest(`/user/ledger/balances${q(`month=${month}`, own(owner))}`, "DELETE");


export interface LedgerAccess {
    owner_user_id: string;
    owner_name: string | null;
    is_mine: boolean;
}

export interface LedgerMember {
    user_id: string;
    name: string | null;
    joined_at: number;
}

export interface LedgerInvitePreview {
    owner_user_id: string;
    owner_name: string | null;
    expired: boolean;
    used: boolean;
    already_member: boolean;
    is_mine: boolean;
}

export const getLedgerAccess = () => ledgerRequest("/user/ledger/access");

export const createLedgerInvite = () => ledgerRequest("/user/ledger/invite", "POST");

export const getLedgerInvite = (token: string) =>
    ledgerRequest(`/user/ledger/invite?token=${encodeURIComponent(token)}`);

export const acceptLedgerInvite = (token: string) =>
    ledgerRequest(`/user/ledger/invite?token=${encodeURIComponent(token)}`, "POST");
