import type { RebalancingPolicy } from "./rebalancing";
import { PayloadAction } from "@reduxjs/toolkit";
import { createAppSlice } from "@/lib/createAppSlice";
import { getKrCapital, getUsCapital, postKrCapitalTokenMinusAll, postKrCapitalTokenMinusOne, postKrCapitalTokenPlusAll, postKrCapitalTokenPlusOne, postUsCapitalTokenMinusAll, postUsCapitalTokenMinusOne, postUsCapitalTokenPlusAll, postUsCapitalTokenPlusOne, postKrCapitalGroupCreate, postKrCapitalGroupUpdate, postKrCapitalGroupDelete, postKrCapitalStockGroup, postKrCapitalStocksGroup, postKrCapitalLikesCopy, postUsCapitalGroupCreate, postUsCapitalGroupUpdate, postUsCapitalGroupDelete, postUsCapitalStockGroup, postUsCapitalStocksGroup, postUsCapitalLikesCopy, getKrQuantRule, postKrQuantRule, getUsQuantRule, postUsQuantRule, getKrCapitalBudget, postKrCapitalBudget, postKrCapitalTokenResetAll, postKrCapitalTokenResetOne, postUsCapitalTokenResetAll, postUsCapitalTokenResetOne, postKrCapitalStockRemove, postUsCapitalStockRemove, postKrCapitalStocksRemove, postUsCapitalStocksRemove, getKrCapitalActivity, getUsCapitalActivity } from "./capitalAPI";
import { featureText } from "@/lib/features/featureText";

/** 예약(가상) 그룹 id — 좋아요(찜) 종목 그룹 */
export const LIKES_GROUP_ID = "__likes__";

/** 트레이딩 조건 (quant_rule) */
export interface QuantRule {
    ncav_ratio?: number;
    max_pbr?: number;
    min_pbr?: number;
    min_per?: number;
    min_eps?: number;
    min_bps?: number;
    portfolio_weight?: number;
    active_count?: number;
    exclude_call_warrants?: boolean;
    exclude_key_word?: string[];
    [key: string]: any;
}

export interface QuantRuleFieldMeta {
    label: string;
    desc: string;
    type: "number" | "int" | "boolean" | "string[]";
    step?: number;
}

export interface QuantRuleState {
    state: "init" | "pending" | "fulfilled" | "rejected";
    saveState: "init" | "pending" | "fulfilled" | "rejected";
    has_account: boolean;
    is_override: boolean;
    rule: QuantRule;
    default: QuantRule;
    desc: Record<string, QuantRuleFieldMeta>;
}

/** 자동매매 월 예산(= 총 리필량) + 리필 계산값 */
export interface BudgetState {
    state: "init" | "pending" | "fulfilled" | "rejected";
    saveState: "init" | "pending" | "fulfilled" | "rejected";
    has_account: boolean;
    monthly_budget_krw: number;   // 월 예산 = 총 리필량
    period_minutes: number;       // 리필 주기(분, 고정 5)
    market_hours: string;         // 리필 시간대
    active_count: number;         // 활성 종목 수
    per_tick_total: number;       // 5분당 전체 리필액
    per_tick_per_stock: number;   // 5분당 종목당 리필액
    monthly_per_stock: number;    // 월 종목당 리필액(평균)
}

const initialBudgetState: BudgetState = {
    state: "init",
    saveState: "init",
    has_account: false,
    monthly_budget_krw: 0,
    period_minutes: 5,
    market_hours: "",
    active_count: 0,
    per_tick_total: 0,
    per_tick_per_stock: 0,
    monthly_per_stock: 0,
};

const initialQuantRuleState: QuantRuleState = {
    state: "init",
    saveState: "init",
    has_account: false,
    is_override: false,
    rule: {},
    default: {},
    desc: {},
};

export interface StockCondition {
    AssetsCurrent: number;
    LastPrice: string;
    LiabilitiesCurrent: number;
    MarketCapitalization: number;
    NetIncome: number;
    bps: number;
    date: string;
    eps: number;
    pbr: number;
    per: number;
}

export interface StockGroup {
    rebalancing?: RebalancingPolicy | null;
    id: string;
    name: string;
    is_trading_active: boolean;
    quant_rule?: QuantRule;
    budget_krw?: number;   // 그룹별 월 예산(DCA 리필). 미설정 시 계좌예산 fallback.
    side?: "buy" | "sell"; // 그룹별 매수/매도 방향. 미설정 시 buy.
    dca?: boolean;         // DCA(정액매매) 모드. 매수/매도 방향에 따라 적립 예산으로 수량 계산. 미설정 시 false.
}

export interface UsCapitalStockItem {
    symbol: string;
    key: string;
    condition?: StockCondition;
    ncavRatio?: string;
    token?: number;
    action?: string;
    group_id?: string | null;
    name?: string;
}

/** 실제 포인트 증가와 함께 저장되는 자동 충전 관측값 */
export interface RefillTick {
    at: number;
    buy_krw: number;
    sell_krw: number;
    groups?: {
        group_id: string | null;
        name?: string;
        side: "buy" | "sell";
        stock_count: number;
        per_stock_krw: number;
    }[];
}
export interface RefillPlan {
    at: number;
    period_minutes: number;
    account_monthly_krw: number;
    groups: {
        group_id: string | null;
        side: "buy" | "sell";
        monthly_budget_krw: number;
        stock_count: number;
        per_stock_krw: number;
        per_tick_krw: number;
    }[];
}

export interface KrUsCapitalType {
    state: "init" | "pending" | "fulfilled" | "rejected";
    time_stamp: { current: string; prev: string; prevPrev: string };
    token_info: { token_per_stock: number; refill_stock_index: number };
    charge_info: { capital_charge_per_year: string; capital_charge_per_month: number; capital_charge_rate: number };
    stock_list: UsCapitalStockItem[];
    candidate_pool?: UsCapitalStockItem[];  // 미지정 NCAV 후보 (매매 제외) — 워커가 stock_list 와 분리 보관
    groups?: StockGroup[];
    corp_scan_index: number;
    action: string;
    frst_bltn_exrt: number;
    refill_plan?: RefillPlan;
    refill_history?: RefillTick[];
}

interface CapitalTokenRefillType {
    state: "init" | "pending" | "fulfilled" | "rejected";
    error?: string;
}

/** 자동매매 체결 로그 1건 (스케줄러가 IQ_PURCHASE_LOG 에 기록) */
export interface TradingLog {
    ts: number;                 // 체결 시각 (epoch ms)
    stock_name?: string;
    stock_code?: string;
    symbol?: string;
    buyOrSell?: "buy" | "sell" | string;
    stck_prpr?: string | number;   // 체결가
    ORD_QTY?: string | number;     // 수량
    remaining_token?: string | number;
}

export interface TradingActivityState {
    state: "init" | "pending" | "fulfilled" | "rejected";
    logs: TradingLog[];
}

export interface CapitalType {
    accountRequests: Record<string, string>;
    state: "init" | "pending" | "fulfilled" | "rejected";
    krCapital: KrUsCapitalType;
    usCapital: KrUsCapitalType;
    krCapitalTokenPlusAll: CapitalTokenRefillType;
    krCapitalTokenPlusOne: CapitalTokenRefillType;
    krCapitalTokenMinusAll: CapitalTokenRefillType;
    krCapitalTokenMinusOne: CapitalTokenRefillType;
    krCapitalTokenResetAll: CapitalTokenRefillType;
    krCapitalTokenResetOne: CapitalTokenRefillType;
    usCapitalTokenPlusAll: CapitalTokenRefillType;
    usCapitalTokenPlusOne: CapitalTokenRefillType;
    usCapitalTokenMinusAll: CapitalTokenRefillType;
    usCapitalTokenMinusOne: CapitalTokenRefillType;
    usCapitalTokenResetAll: CapitalTokenRefillType;
    usCapitalTokenResetOne: CapitalTokenRefillType;
    krGroupOp: CapitalTokenRefillType;
    usGroupOp: CapitalTokenRefillType;
    krQuantRule: QuantRuleState;
    usQuantRule: QuantRuleState;
    krBudget: BudgetState;
    krActivity: TradingActivityState;
    usActivity: TradingActivityState;
}

const initialState: CapitalType = {
    accountRequests: {},
    state: "init",
    krCapital: {
        state: "init",
        time_stamp: {
            current: "",
            prev: "",
            prevPrev: ""
        },
        token_info: {
            token_per_stock: 0,
            refill_stock_index: 0
        },
        charge_info: {
            capital_charge_per_year: "",
            capital_charge_per_month: 0,
            capital_charge_rate: 0
        },
        stock_list: [],
        corp_scan_index: 0,
        action: "",
        frst_bltn_exrt: 0
    },
    krCapitalTokenPlusAll: {
        state: "init"
    },
    krCapitalTokenPlusOne: {
        state: "init"
    },
    krCapitalTokenMinusAll: {
        state: "init"
    },
    krCapitalTokenMinusOne: {
        state: "init"
    },
    krCapitalTokenResetAll: {
        state: "init"
    },
    krCapitalTokenResetOne: {
        state: "init"
    },
    usCapital: {
        state: "init",
        time_stamp: {
            current: "",
            prev: "",
            prevPrev: ""
        },
        token_info: {
            token_per_stock: 0,
            refill_stock_index: 0
        },
        charge_info: {
            capital_charge_per_year: "",
            capital_charge_per_month: 0,
            capital_charge_rate: 0
        },
        stock_list: [],
        corp_scan_index: 0,
        action: "",
        frst_bltn_exrt: 0
    },
    usCapitalTokenPlusAll: {
        state: "init"
    },
    usCapitalTokenPlusOne: {
        state: "init"
    },
    usCapitalTokenMinusAll: {
        state: "init"
    },
    usCapitalTokenMinusOne: {
        state: "init"
    },
    usCapitalTokenResetAll: {
        state: "init"
    },
    usCapitalTokenResetOne: {
        state: "init"
    },
    krGroupOp: {
        state: "init"
    },
    usGroupOp: {
        state: "init"
    },
    krQuantRule: { ...initialQuantRuleState },
    usQuantRule: { ...initialQuantRuleState },
    krBudget: { ...initialBudgetState },
    krActivity: { state: "init", logs: [] },
    usActivity: { state: "init", logs: [] }
}

export const capitalSlice = createAppSlice({
    name: "capital",
    initialState,
    reducers: (create) => ({
        // KR
        reqGetKrCapital: create.asyncThunk(
            async (key?: string) => {
                return await getKrCapital(key);
            },
            {
                pending: (state, action) => {
                    state.accountRequests.reqGetKrCapital = action.meta.requestId;
                    if (state.accountRequests.reqGetKrCapitalKey !== (action.meta.arg ?? "")) {
                        state.krCapital = { ...initialState.krCapital };
                    }
                    state.accountRequests.reqGetKrCapitalKey = action.meta.arg ?? "";
                    // console.log(`[reqGetKrCapital] pending`);
                    state.krCapital.state = "pending"
                },
                fulfilled: (state, action) => {
                    if (state.accountRequests.reqGetKrCapital !== action.meta.requestId) return;
                    // console.log(`[reqGetKrCapital] fulfilled`, `, typeof action.payload:`, typeof action.payload, `, action.payload:`, action.payload);
                    const json = action.payload;
                    state.krCapital = { ...initialState.krCapital, ...json, stock_list: json?.stock_list ?? [], state: "fulfilled" };
                },
                rejected: (state, action) => {
                    if (state.accountRequests.reqGetKrCapital !== action.meta.requestId) return;
                    // console.log(`[reqGetKrCapital] rejected`);
                    state.krCapital.state = "rejected"
                }
            }
        ),
        reqGetKrTradingActivity: create.asyncThunk(
            async (key?: string) => {
                return await getKrCapitalActivity(key);
            },
            {
                pending: (state, action) => {
                    state.accountRequests.reqGetKrTradingActivity = action.meta.requestId; state.krActivity.state = "pending"; },
                fulfilled: (state, action) => {
                    if (state.accountRequests.reqGetKrTradingActivity !== action.meta.requestId) return;
                    const json = action.payload;
                    state.krActivity = { state: "fulfilled", logs: Array.isArray(json?.logs) ? json.logs : [] };
                },
                rejected: (state, action) => {
                    if (state.accountRequests.reqGetKrTradingActivity !== action.meta.requestId) return; state.krActivity.state = "rejected"; }
            }
        ),
        reqGetUsTradingActivity: create.asyncThunk(
            async (key?: string) => {
                return await getUsCapitalActivity(key);
            },
            {
                pending: (state, action) => {
                    state.accountRequests.reqGetUsTradingActivity = action.meta.requestId; state.usActivity.state = "pending"; },
                fulfilled: (state, action) => {
                    if (state.accountRequests.reqGetUsTradingActivity !== action.meta.requestId) return;
                    const json = action.payload;
                    state.usActivity = { state: "fulfilled", logs: Array.isArray(json?.logs) ? json.logs : [] };
                },
                rejected: (state, action) => {
                    if (state.accountRequests.reqGetUsTradingActivity !== action.meta.requestId) return; state.usActivity.state = "rejected"; }
            }
        ),
        reqPostKrCapitalTokenPlusAll: create.asyncThunk(
            async ({ key, num }: { key?: string, num: number }) => {
                return await postKrCapitalTokenPlusAll(key, num);
            },
            {
                pending: (state) => {
                    console.log(`[reqPostKrCapitalTokenPlusAll] pending`);
                    state.krCapitalTokenPlusAll.state = "pending"
                },
                fulfilled: (state, action) => {
                    console.log(`[reqPostKrCapitalTokenPlusAll] fulfilled`, `, typeof action.payload:`, typeof action.payload, `, action.payload:`, action.payload);
                    // const json = action.payload;
                    state.krCapitalTokenPlusAll.state = "fulfilled";
                },
                rejected: (state) => {
                    console.log(`[reqPostKrCapitalTokenPlusAll] rejected`);
                    state.krCapitalTokenPlusAll.state = "rejected"
                }
            }
        ),
        reqPostKrCapitalTokenPlusOne: create.asyncThunk(
            async ({ key, num, ticker }: { key?: string, num: number, ticker: string }) => {
                return await postKrCapitalTokenPlusOne(key, num, ticker);
            },
            {
                pending: (state) => {
                    console.log(`[reqPostKrCapitalTokenPlusOne] pending`);
                    state.krCapitalTokenPlusOne.state = "pending"
                },
                fulfilled: (state, action) => {
                    console.log(`[reqPostKrCapitalTokenPlusOne] fulfilled`, `, typeof action.payload:`, typeof action.payload, `, action.payload:`, action.payload);
                    // const json = action.payload;
                    state.krCapitalTokenPlusOne.state = "fulfilled";
                },
                rejected: (state) => {
                    console.log(`[reqPostKrCapitalTokenPlusOne] rejected`);
                    state.krCapitalTokenPlusOne.state = "rejected"
                }
            }
        ),
        reqPostKrCapitalTokenMinusAll: create.asyncThunk(
            async ({ key, num }: { key?: string, num: number }) => {
                return await postKrCapitalTokenMinusAll(key, num);
            },
            {
                pending: (state) => {
                    console.log(`[reqPostKrCapitalTokenMinusAll] pending`);
                    state.krCapitalTokenMinusAll.state = "pending"
                },
                fulfilled: (state, action) => {
                    console.log(`[reqPostKrCapitalTokenMinusAll] fulfilled`, `, typeof action.payload:`, typeof action.payload, `, action.payload:`, action.payload);
                    // const json = action.payload;
                    state.krCapitalTokenMinusAll.state = "fulfilled";
                },
                rejected: (state) => {
                    console.log(`[reqPostKrCapitalTokenMinusAll] rejected`);
                    state.krCapitalTokenMinusAll.state = "rejected"
                }
            }
        ),
        reqPostKrCapitalTokenMinusOne: create.asyncThunk(
            async ({ key, num, ticker }: { key?: string, num: number, ticker: string }) => {
                return await postKrCapitalTokenMinusOne(key, num, ticker);
            },
            {
                pending: (state) => {
                    console.log(`[reqPostKrCapitalTokenMinusOne] pending`);
                    state.krCapitalTokenMinusOne.state = "pending"
                },
                fulfilled: (state, action) => {
                    console.log(`[reqPostKrCapitalTokenMinusOne] fulfilled`, `, typeof action.payload:`, typeof action.payload, `, action.payload:`, action.payload);
                    // const json = action.payload;
                    state.krCapitalTokenMinusOne.state = "fulfilled";
                },
                rejected: (state) => {
                    console.log(`[reqPostKrCapitalTokenMinusOne] rejected`);
                    state.krCapitalTokenMinusOne.state = "rejected"
                }
            }
        ),
        reqPostKrCapitalTokenResetAll: create.asyncThunk(
            async ({ key }: { key?: string }) => {
                return await postKrCapitalTokenResetAll(key);
            },
            {
                pending: (state) => { state.krCapitalTokenResetAll.state = "pending"; },
                fulfilled: (state) => { state.krCapitalTokenResetAll.state = "fulfilled"; },
                rejected: (state) => { state.krCapitalTokenResetAll.state = "rejected"; },
            }
        ),
        reqPostKrCapitalTokenResetOne: create.asyncThunk(
            async ({ key, ticker }: { key?: string, ticker: string }) => {
                return await postKrCapitalTokenResetOne(key, ticker);
            },
            {
                pending: (state) => { state.krCapitalTokenResetOne.state = "pending"; },
                fulfilled: (state) => { state.krCapitalTokenResetOne.state = "fulfilled"; },
                rejected: (state) => { state.krCapitalTokenResetOne.state = "rejected"; },
            }
        ),

        // US
        reqGetUsCapital: create.asyncThunk(
            async (key?: string) => {
                return await getUsCapital(key);
            },
            {
                pending: (state, action) => {
                    state.accountRequests.reqGetUsCapital = action.meta.requestId;
                    if (state.accountRequests.reqGetUsCapitalKey !== (action.meta.arg ?? "")) {
                        state.usCapital = { ...initialState.usCapital };
                    }
                    state.accountRequests.reqGetUsCapitalKey = action.meta.arg ?? "";
                    // console.log(`[reqGetUsCapital] pending`);
                    state.usCapital.state = "pending"
                },
                fulfilled: (state, action) => {
                    if (state.accountRequests.reqGetUsCapital !== action.meta.requestId) return;
                    // console.log(`[reqGetUsCapital] fulfilled`, `, typeof action.payload:`, typeof action.payload, `, action.payload:`, action.payload);
                    const json = action.payload;
                    state.usCapital = { ...initialState.usCapital, ...json, stock_list: json?.stock_list ?? [], state: "fulfilled" };
                },
                rejected: (state, action) => {
                    if (state.accountRequests.reqGetUsCapital !== action.meta.requestId) return;
                    // console.log(`[reqGetUsCapital] rejected`);
                    state.usCapital.state = "rejected"
                }
            }
        ),
        reqPostUsCapitalTokenPlusAll: create.asyncThunk(
            async ({ key, num }: { key?: string, num: number }) => {
                return await postUsCapitalTokenPlusAll(key, num);
            },
            {
                pending: (state) => {
                    console.log(`[reqPostUsCapitalTokenPlusAll] pending`);
                    state.usCapitalTokenPlusAll.state = "pending"
                },
                fulfilled: (state, action) => {
                    console.log(`[reqPostUsCapitalTokenPlusAll] fulfilled`, `, typeof action.payload:`, typeof action.payload, `, action.payload:`, action.payload);
                    // const json = action.payload;
                    state.usCapitalTokenPlusAll.state = "fulfilled";
                },
                rejected: (state) => {
                    console.log(`[reqPostUsCapitalTokenPlusAll] rejected`);
                    state.usCapitalTokenPlusAll.state = "rejected"
                }
            }
        ),
        reqPostUsCapitalTokenPlusOne: create.asyncThunk(
            async ({ key, num, ticker }: { key?: string, num: number, ticker: string }) => {
                return await postUsCapitalTokenPlusOne(key, num, ticker);
            },
            {
                pending: (state) => {
                    console.log(`[reqPostUsCapitalTokenPlusOne] pending`);
                    state.usCapitalTokenPlusOne.state = "pending"
                },
                fulfilled: (state, action) => {
                    console.log(`[reqPostUsCapitalTokenPlusOne] fulfilled`, `, typeof action.payload:`, typeof action.payload, `, action.payload:`, action.payload);
                    // const json = action.payload;
                    state.usCapitalTokenPlusOne.state = "fulfilled";
                },
                rejected: (state) => {
                    console.log(`[reqPostUsCapitalTokenPlusOne] rejected`);
                    state.usCapitalTokenPlusOne.state = "rejected"
                }
            }
        ),
        reqPostUsCapitalTokenMinusAll: create.asyncThunk(
            async ({ key, num }: { key?: string, num: number }) => {
                return await postUsCapitalTokenMinusAll(key, num);
            },
            {
                pending: (state) => {
                    console.log(`[reqPostUsCapitalTokenMinusAll] pending`);
                    state.usCapitalTokenMinusAll.state = "pending"
                },
                fulfilled: (state, action) => {
                    console.log(`[reqPostUsCapitalTokenMinusAll] fulfilled`, `, typeof action.payload:`, typeof action.payload, `, action.payload:`, action.payload);
                    // const json = action.payload;
                    state.usCapitalTokenMinusAll.state = "fulfilled";
                },
                rejected: (state) => {
                    console.log(`[reqPostUsCapitalTokenMinusAll] rejected`);
                    state.usCapitalTokenMinusAll.state = "rejected"
                }
            }
        ),
        reqPostUsCapitalTokenMinusOne: create.asyncThunk(
            async ({ key, num, ticker }: { key?: string, num: number, ticker: string }) => {
                return await postUsCapitalTokenMinusOne(key, num, ticker);
            },
            {
                pending: (state) => {
                    console.log(`[reqPostUsCapitalTokenMinusOne] pending`);
                    state.usCapitalTokenMinusOne.state = "pending"
                },
                fulfilled: (state, action) => {
                    console.log(`[reqPostUsCapitalTokenMinusOne] fulfilled`, `, typeof action.payload:`, typeof action.payload, `, action.payload:`, action.payload);
                    // const json = action.payload;
                    state.usCapitalTokenMinusOne.state = "fulfilled";
                },
                rejected: (state) => {
                    console.log(`[reqPostUsCapitalTokenMinusOne] rejected`);
                    state.usCapitalTokenMinusOne.state = "rejected"
                }
            }
        ),
        reqPostUsCapitalTokenResetAll: create.asyncThunk(
            async ({ key }: { key?: string }) => {
                return await postUsCapitalTokenResetAll(key);
            },
            {
                pending: (state) => { state.usCapitalTokenResetAll.state = "pending"; },
                fulfilled: (state) => { state.usCapitalTokenResetAll.state = "fulfilled"; },
                rejected: (state) => { state.usCapitalTokenResetAll.state = "rejected"; },
            }
        ),
        reqPostUsCapitalTokenResetOne: create.asyncThunk(
            async ({ key, ticker }: { key?: string, ticker: string }) => {
                return await postUsCapitalTokenResetOne(key, ticker);
            },
            {
                pending: (state) => { state.usCapitalTokenResetOne.state = "pending"; },
                fulfilled: (state) => { state.usCapitalTokenResetOne.state = "fulfilled"; },
                rejected: (state) => { state.usCapitalTokenResetOne.state = "rejected"; },
            }
        ),

        // ── 종목 그룹 관리 (KR) ──
        reqPostKrCapitalGroupCreate: create.asyncThunk(
            async ({ key, name, tickers }: { key?: string, name: string, tickers?: string[] }) => postKrCapitalGroupCreate(key, name, tickers),
            {
                pending: (state) => { state.krGroupOp.state = "pending"; },
                fulfilled: (state) => { state.krGroupOp.state = "fulfilled"; },
                rejected: (state, action) => { state.krGroupOp.state = "rejected"; state.krGroupOp.error = action.error?.message; },
            }
        ),
        reqPostKrCapitalStocksGroup: create.asyncThunk(
            async ({ key, tickers, groupId }: { key?: string, tickers: string[], groupId: string | null }) => postKrCapitalStocksGroup(key, tickers, groupId),
            {
                pending: (state) => { state.krGroupOp.state = "pending"; },
                fulfilled: (state) => { state.krGroupOp.state = "fulfilled"; },
                rejected: (state, action) => { state.krGroupOp.state = "rejected"; state.krGroupOp.error = action.error?.message; },
            }
        ),
        reqPostKrCapitalLikesCopy: create.asyncThunk(
            async ({ key, tickers, groupId }: { key?: string, tickers: string[], groupId: string | null }) => postKrCapitalLikesCopy(key, tickers, groupId),
            {
                pending: (state) => { state.krGroupOp.state = "pending"; },
                fulfilled: (state) => { state.krGroupOp.state = "fulfilled"; },
                rejected: (state, action) => { state.krGroupOp.state = "rejected"; state.krGroupOp.error = action.error?.message; },
            }
        ),
        reqPostKrCapitalGroupUpdate: create.asyncThunk(
            async ({ key, groupId, updates }: { key?: string, groupId: string, updates: { rebalancing?: RebalancingPolicy | null, name?: string, is_trading_active?: boolean, quant_rule?: QuantRule | null, budget_krw?: number | null, side?: "buy" | "sell", dca?: boolean } }) => {
                const result = await postKrCapitalGroupUpdate(key, groupId, updates);
                if (result?.success === false) throw new Error(result.error || await featureText("errors.groupApply"));
                return result;
            },
            {
                pending: (state) => { state.krGroupOp.state = "pending"; },
                fulfilled: (state) => { state.krGroupOp.state = "fulfilled"; },
                rejected: (state, action) => { state.krGroupOp.state = "rejected"; state.krGroupOp.error = action.error?.message; },
            }
        ),
        reqPostKrCapitalGroupDelete: create.asyncThunk(
            async ({ key, groupId }: { key?: string, groupId: string }) => postKrCapitalGroupDelete(key, groupId),
            {
                pending: (state) => { state.krGroupOp.state = "pending"; },
                fulfilled: (state) => { state.krGroupOp.state = "fulfilled"; },
                rejected: (state, action) => { state.krGroupOp.state = "rejected"; state.krGroupOp.error = action.error?.message; },
            }
        ),
        reqPostKrCapitalStockGroup: create.asyncThunk(
            async ({ key, ticker, groupId }: { key?: string, ticker: string, groupId: string | null }) => postKrCapitalStockGroup(key, ticker, groupId),
            {
                pending: (state) => { state.krGroupOp.state = "pending"; },
                fulfilled: (state) => { state.krGroupOp.state = "fulfilled"; },
                rejected: (state, action) => { state.krGroupOp.state = "rejected"; state.krGroupOp.error = action.error?.message; },
            }
        ),

        // ── 종목 그룹 관리 (US) ──
        reqPostUsCapitalGroupCreate: create.asyncThunk(
            async ({ key, name, tickers }: { key?: string, name: string, tickers?: string[] }) => postUsCapitalGroupCreate(key, name, tickers),
            {
                pending: (state) => { state.usGroupOp.state = "pending"; },
                fulfilled: (state) => { state.usGroupOp.state = "fulfilled"; },
                rejected: (state, action) => { state.usGroupOp.state = "rejected"; state.usGroupOp.error = action.error?.message; },
            }
        ),
        reqPostUsCapitalStocksGroup: create.asyncThunk(
            async ({ key, tickers, groupId }: { key?: string, tickers: string[], groupId: string | null }) => postUsCapitalStocksGroup(key, tickers, groupId),
            {
                pending: (state) => { state.usGroupOp.state = "pending"; },
                fulfilled: (state) => { state.usGroupOp.state = "fulfilled"; },
                rejected: (state, action) => { state.usGroupOp.state = "rejected"; state.usGroupOp.error = action.error?.message; },
            }
        ),
        reqPostUsCapitalLikesCopy: create.asyncThunk(
            async ({ key, tickers, groupId }: { key?: string, tickers: string[], groupId: string | null }) => postUsCapitalLikesCopy(key, tickers, groupId),
            {
                pending: (state) => { state.usGroupOp.state = "pending"; },
                fulfilled: (state) => { state.usGroupOp.state = "fulfilled"; },
                rejected: (state, action) => { state.usGroupOp.state = "rejected"; state.usGroupOp.error = action.error?.message; },
            }
        ),
        reqPostUsCapitalGroupUpdate: create.asyncThunk(
            async ({ key, groupId, updates }: { key?: string, groupId: string, updates: { rebalancing?: RebalancingPolicy | null, name?: string, is_trading_active?: boolean, quant_rule?: QuantRule | null, budget_krw?: number | null, side?: "buy" | "sell", dca?: boolean } }) => {
                const result = await postUsCapitalGroupUpdate(key, groupId, updates);
                if (result?.success === false) throw new Error(result.error || await featureText("errors.groupApply"));
                return result;
            },
            {
                pending: (state) => { state.usGroupOp.state = "pending"; },
                fulfilled: (state) => { state.usGroupOp.state = "fulfilled"; },
                rejected: (state, action) => { state.usGroupOp.state = "rejected"; state.usGroupOp.error = action.error?.message; },
            }
        ),
        reqPostUsCapitalGroupDelete: create.asyncThunk(
            async ({ key, groupId }: { key?: string, groupId: string }) => postUsCapitalGroupDelete(key, groupId),
            {
                pending: (state) => { state.usGroupOp.state = "pending"; },
                fulfilled: (state) => { state.usGroupOp.state = "fulfilled"; },
                rejected: (state, action) => { state.usGroupOp.state = "rejected"; state.usGroupOp.error = action.error?.message; },
            }
        ),
        reqPostUsCapitalStockGroup: create.asyncThunk(
            async ({ key, ticker, groupId }: { key?: string, ticker: string, groupId: string | null }) => postUsCapitalStockGroup(key, ticker, groupId),
            {
                pending: (state) => { state.usGroupOp.state = "pending"; },
                fulfilled: (state) => { state.usGroupOp.state = "fulfilled"; },
                rejected: (state, action) => { state.usGroupOp.state = "rejected"; state.usGroupOp.error = action.error?.message; },
            }
        ),

        // ── 계좌별 트레이딩 조건 (quant_rule) ──
        reqGetKrQuantRule: create.asyncThunk(
            async (key?: string) => getKrQuantRule(key),
            {
                pending: (state, action) => {
                    state.accountRequests.reqGetKrQuantRule = action.meta.requestId; state.krQuantRule.state = "pending"; },
                fulfilled: (state, action) => {
                    if (state.accountRequests.reqGetKrQuantRule !== action.meta.requestId) return;
                    const p = action.payload ?? {};
                    state.krQuantRule = {
                        ...state.krQuantRule,
                        state: "fulfilled",
                        has_account: !!p.has_account,
                        is_override: !!p.is_override,
                        rule: p.rule ?? {},
                        default: p.default ?? {},
                        desc: p.desc ?? {},
                    };
                },
                rejected: (state, action) => {
                    if (state.accountRequests.reqGetKrQuantRule !== action.meta.requestId) return; state.krQuantRule.state = "rejected"; },
            }
        ),
        reqPostKrQuantRule: create.asyncThunk(
            async ({ key, rule }: { key?: string, rule: QuantRule }) => postKrQuantRule(key, rule),
            {
                pending: (state) => { state.krQuantRule.saveState = "pending"; },
                fulfilled: (state, action) => {
                    const p = action.payload ?? {};
                    state.krQuantRule.saveState = p.success === false ? "rejected" : "fulfilled";
                    if (p.rule) state.krQuantRule.rule = p.rule;
                    if (p.is_override != null) state.krQuantRule.is_override = !!p.is_override;
                },
                rejected: (state) => { state.krQuantRule.saveState = "rejected"; },
            }
        ),
        reqGetUsQuantRule: create.asyncThunk(
            async (key?: string) => getUsQuantRule(key),
            {
                pending: (state, action) => {
                    state.accountRequests.reqGetUsQuantRule = action.meta.requestId; state.usQuantRule.state = "pending"; },
                fulfilled: (state, action) => {
                    if (state.accountRequests.reqGetUsQuantRule !== action.meta.requestId) return;
                    const p = action.payload ?? {};
                    state.usQuantRule = {
                        ...state.usQuantRule,
                        state: "fulfilled",
                        has_account: !!p.has_account,
                        is_override: !!p.is_override,
                        rule: p.rule ?? {},
                        default: p.default ?? {},
                        desc: p.desc ?? {},
                    };
                },
                rejected: (state, action) => {
                    if (state.accountRequests.reqGetUsQuantRule !== action.meta.requestId) return; state.usQuantRule.state = "rejected"; },
            }
        ),
        reqPostUsQuantRule: create.asyncThunk(
            async ({ key, rule }: { key?: string, rule: QuantRule }) => postUsQuantRule(key, rule),
            {
                pending: (state) => { state.usQuantRule.saveState = "pending"; },
                fulfilled: (state, action) => {
                    const p = action.payload ?? {};
                    state.usQuantRule.saveState = p.success === false ? "rejected" : "fulfilled";
                    if (p.rule) state.usQuantRule.rule = p.rule;
                    if (p.is_override != null) state.usQuantRule.is_override = !!p.is_override;
                },
                rejected: (state) => { state.usQuantRule.saveState = "rejected"; },
            }
        ),

        // ── 자동매매 월 예산(= 총 리필량) ──
        reqGetKrCapitalBudget: create.asyncThunk(
            async (key?: string) => getKrCapitalBudget(key),
            {
                pending: (state, action) => {
                    state.accountRequests.reqGetKrCapitalBudget = action.meta.requestId; state.krBudget.state = "pending"; },
                fulfilled: (state, action) => {
                    if (state.accountRequests.reqGetKrCapitalBudget !== action.meta.requestId) return;
                    const p = action.payload ?? {};
                    state.krBudget = {
                        ...state.krBudget,
                        state: "fulfilled",
                        has_account: !!p.has_account,
                        monthly_budget_krw: p.monthly_budget_krw ?? 0,
                        period_minutes: p.period_minutes ?? 5,
                        market_hours: p.market_hours ?? "",
                        active_count: p.active_count ?? 0,
                        per_tick_total: p.per_tick_total ?? 0,
                        per_tick_per_stock: p.per_tick_per_stock ?? 0,
                        monthly_per_stock: p.monthly_per_stock ?? 0,
                    };
                },
                rejected: (state, action) => {
                    if (state.accountRequests.reqGetKrCapitalBudget !== action.meta.requestId) return; state.krBudget.state = "rejected"; },
            }
        ),
        reqPostKrCapitalBudget: create.asyncThunk(
            async ({ key, monthly_budget_krw }: { key?: string, monthly_budget_krw: number }) => postKrCapitalBudget(key, monthly_budget_krw),
            {
                pending: (state) => { state.krBudget.saveState = "pending"; },
                fulfilled: (state, action) => {
                    const p = action.payload ?? {};
                    if (p.success === false) { state.krBudget.saveState = "rejected"; return; }
                    state.krBudget = {
                        ...state.krBudget,
                        saveState: "fulfilled",
                        has_account: !!p.has_account,
                        monthly_budget_krw: p.monthly_budget_krw ?? state.krBudget.monthly_budget_krw,
                        period_minutes: p.period_minutes ?? state.krBudget.period_minutes,
                        market_hours: p.market_hours ?? state.krBudget.market_hours,
                        active_count: p.active_count ?? state.krBudget.active_count,
                        per_tick_total: p.per_tick_total ?? state.krBudget.per_tick_total,
                        per_tick_per_stock: p.per_tick_per_stock ?? state.krBudget.per_tick_per_stock,
                        monthly_per_stock: p.monthly_per_stock ?? state.krBudget.monthly_per_stock,
                    };
                },
                rejected: (state) => { state.krBudget.saveState = "rejected"; },
            }
        ),

        // ── 미지정 종목 제거 ──
        reqPostKrCapitalStockRemove: create.asyncThunk(
            async ({ key, ticker }: { key?: string, ticker: string }) => {
                const result = await postKrCapitalStockRemove(key, ticker);
                if (result?.success === false) throw new Error(result.error || await featureText("errors.removeStock"));
                return result;
            },
            {
                pending: (state, action) => {
                    state.krGroupOp.state = "pending";
                    state.accountRequests.krCapitalRemoval = action.meta.requestId;
                },
                fulfilled: (state, action) => {
                    if (state.accountRequests.krCapitalRemoval !== action.meta.requestId) return;
                    state.krGroupOp.state = "fulfilled";
                    if (state.accountRequests.reqGetKrCapitalKey !== (action.meta.arg.key ?? "")) return;
                    state.krCapital = { ...action.payload, state: "fulfilled" };
                    // 제거 전에 시작된 조회가 늦게 도착해 종목을 복원하지 않도록 무효화한다.
                    state.accountRequests.reqGetKrCapital = "";
                },
                rejected: (state, action) => { state.krGroupOp.state = "rejected"; state.krGroupOp.error = action.error?.message; },
            }
        ),
        reqPostUsCapitalStockRemove: create.asyncThunk(
            async ({ key, ticker }: { key?: string, ticker: string }) => {
                const result = await postUsCapitalStockRemove(key, ticker);
                if (result?.success === false) throw new Error(result.error || await featureText("errors.removeStock"));
                return result;
            },
            {
                pending: (state, action) => {
                    state.usGroupOp.state = "pending";
                    state.accountRequests.usCapitalRemoval = action.meta.requestId;
                },
                fulfilled: (state, action) => {
                    if (state.accountRequests.usCapitalRemoval !== action.meta.requestId) return;
                    state.usGroupOp.state = "fulfilled";
                    if (state.accountRequests.reqGetUsCapitalKey !== (action.meta.arg.key ?? "")) return;
                    state.usCapital = { ...action.payload, state: "fulfilled" };
                    // 제거 전에 시작된 조회가 늦게 도착해 종목을 복원하지 않도록 무효화한다.
                    state.accountRequests.reqGetUsCapital = "";
                },
                rejected: (state, action) => { state.usGroupOp.state = "rejected"; state.usGroupOp.error = action.error?.message; },
            }
        ),
        // ── 종목 일괄 제거 ──
        reqPostKrCapitalStocksRemove: create.asyncThunk(
            async ({ key, tickers }: { key?: string, tickers: string[] }) => {
                const result = await postKrCapitalStocksRemove(key, tickers);
                if (result?.success === false) throw new Error(result.error || await featureText("errors.removeStock"));
                return result;
            },
            {
                pending: (state, action) => {
                    state.krGroupOp.state = "pending";
                    state.accountRequests.krCapitalRemoval = action.meta.requestId;
                },
                fulfilled: (state, action) => {
                    if (state.accountRequests.krCapitalRemoval !== action.meta.requestId) return;
                    state.krGroupOp.state = "fulfilled";
                    if (state.accountRequests.reqGetKrCapitalKey !== (action.meta.arg.key ?? "")) return;
                    state.krCapital = { ...action.payload, state: "fulfilled" };
                    // 제거 전에 시작된 조회가 늦게 도착해 종목을 복원하지 않도록 무효화한다.
                    state.accountRequests.reqGetKrCapital = "";
                },
                rejected: (state, action) => { state.krGroupOp.state = "rejected"; state.krGroupOp.error = action.error?.message; },
            }
        ),
        reqPostUsCapitalStocksRemove: create.asyncThunk(
            async ({ key, tickers }: { key?: string, tickers: string[] }) => {
                const result = await postUsCapitalStocksRemove(key, tickers);
                if (result?.success === false) throw new Error(result.error || await featureText("errors.removeStock"));
                return result;
            },
            {
                pending: (state, action) => {
                    state.usGroupOp.state = "pending";
                    state.accountRequests.usCapitalRemoval = action.meta.requestId;
                },
                fulfilled: (state, action) => {
                    if (state.accountRequests.usCapitalRemoval !== action.meta.requestId) return;
                    state.usGroupOp.state = "fulfilled";
                    if (state.accountRequests.reqGetUsCapitalKey !== (action.meta.arg.key ?? "")) return;
                    state.usCapital = { ...action.payload, state: "fulfilled" };
                    // 제거 전에 시작된 조회가 늦게 도착해 종목을 복원하지 않도록 무효화한다.
                    state.accountRequests.reqGetUsCapital = "";
                },
                rejected: (state, action) => { state.usGroupOp.state = "rejected"; state.usGroupOp.error = action.error?.message; },
            }
        ),
    }),
    selectors: {
        selectKrCapital: (state) => state.krCapital,
        selectKrCapitalTokenPlusAll: (state) => state.krCapitalTokenPlusAll,
        selectKrCapitalTokenPlusOne: (state) => state.krCapitalTokenPlusOne,
        selectKrCapitalTokenMinusAll: (state) => state.krCapitalTokenMinusAll,
        selectKrCapitalTokenMinusOne: (state) => state.krCapitalTokenMinusOne,
        selectKrCapitalTokenResetAll: (state) => state.krCapitalTokenResetAll,
        selectKrCapitalTokenResetOne: (state) => state.krCapitalTokenResetOne,
        selectUsCapital: (state) => state.usCapital,
        selectUsCapitalTokenPlusAll: (state) => state.usCapitalTokenPlusAll,
        selectUsCapitalTokenPlusOne: (state) => state.usCapitalTokenPlusOne,
        selectUsCapitalTokenMinusAll: (state) => state.usCapitalTokenMinusAll,
        selectUsCapitalTokenMinusOne: (state) => state.usCapitalTokenMinusOne,
        selectUsCapitalTokenResetAll: (state) => state.usCapitalTokenResetAll,
        selectUsCapitalTokenResetOne: (state) => state.usCapitalTokenResetOne,
        selectKrGroupOp: (state) => state.krGroupOp,
        selectUsGroupOp: (state) => state.usGroupOp,
        selectKrQuantRule: (state) => state.krQuantRule,
        selectUsQuantRule: (state) => state.usQuantRule,
        selectKrBudget: (state) => state.krBudget,
        selectKrActivity: (state) => state.krActivity,
        selectUsActivity: (state) => state.usActivity,
    }
});

export const { reqGetKrCapital, reqPostKrCapitalTokenPlusAll, reqPostKrCapitalTokenPlusOne, reqPostKrCapitalTokenMinusAll, reqPostKrCapitalTokenMinusOne, reqPostKrCapitalTokenResetAll, reqPostKrCapitalTokenResetOne } = capitalSlice.actions;
export const { selectKrCapital, selectKrCapitalTokenPlusAll, selectKrCapitalTokenPlusOne, selectKrCapitalTokenMinusAll, selectKrCapitalTokenMinusOne, selectKrCapitalTokenResetAll, selectKrCapitalTokenResetOne } = capitalSlice.selectors;
export const { reqPostKrCapitalGroupCreate, reqPostKrCapitalGroupUpdate, reqPostKrCapitalGroupDelete, reqPostKrCapitalStockGroup, reqPostKrCapitalStocksGroup, reqPostKrCapitalLikesCopy, reqPostKrCapitalStockRemove, reqPostKrCapitalStocksRemove } = capitalSlice.actions;
export const { reqPostUsCapitalGroupCreate, reqPostUsCapitalGroupUpdate, reqPostUsCapitalGroupDelete, reqPostUsCapitalStockGroup, reqPostUsCapitalStocksGroup, reqPostUsCapitalLikesCopy, reqPostUsCapitalStockRemove, reqPostUsCapitalStocksRemove } = capitalSlice.actions;
export const { selectKrGroupOp, selectUsGroupOp } = capitalSlice.selectors;
export const { reqGetKrQuantRule, reqPostKrQuantRule, reqGetUsQuantRule, reqPostUsQuantRule } = capitalSlice.actions;
export const { selectKrQuantRule, selectUsQuantRule } = capitalSlice.selectors;
export const { reqGetKrCapitalBudget, reqPostKrCapitalBudget } = capitalSlice.actions;
export const { selectKrBudget } = capitalSlice.selectors;
export const { reqGetKrTradingActivity, reqGetUsTradingActivity } = capitalSlice.actions;
export const { selectKrActivity, selectUsActivity } = capitalSlice.selectors;
export const { reqGetUsCapital, reqPostUsCapitalTokenPlusAll, reqPostUsCapitalTokenPlusOne, reqPostUsCapitalTokenMinusAll, reqPostUsCapitalTokenMinusOne, reqPostUsCapitalTokenResetAll, reqPostUsCapitalTokenResetOne } = capitalSlice.actions;
export const { selectUsCapital, selectUsCapitalTokenPlusAll, selectUsCapitalTokenPlusOne, selectUsCapitalTokenMinusAll, selectUsCapitalTokenMinusOne, selectUsCapitalTokenResetAll, selectUsCapitalTokenResetOne } = capitalSlice.selectors;
