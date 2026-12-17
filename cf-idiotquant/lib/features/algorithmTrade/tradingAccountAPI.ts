import { apiRequest } from "../apiRequest";

export interface TradingAccountInfo {
  exists: boolean;
  country: "KR" | "US";
  user_id: string;
  appkey_masked?: string;
  account_number?: string;
  has_secret?: boolean;
  monthly_budget_krw?: number;
  is_active?: boolean;
}

export interface TradingAccountSummary {
  user_id: string;
  appkey_masked: string;
  account_number: string;
  has_secret: boolean;
  monthly_budget_krw: number;
  is_active: boolean;
}

export interface TradingAccountPayload {
  user_id: string;
  appkey?: string;
  appsecret?: string;
  account_number?: string;
  monthly_budget_krw?: number;
  is_active?: boolean;
}

export async function fetchTradingAccount(country: "KR" | "US", key: string, signal?: AbortSignal): Promise<TradingAccountInfo | null> {
  const json = await apiRequest(`/trading/account?country=${country}&kakao-id=${encodeURIComponent(key)}`, { signal });
  if (!json.success) return null;
  return json.data as TradingAccountInfo;
}

export async function listTradingAccounts(country: "KR" | "US"): Promise<TradingAccountSummary[]> {
  const json = await apiRequest(`/trading/account?country=${country}`);
  if (!json.success) return [];
  return (json.data?.accounts ?? []) as TradingAccountSummary[];
}

export async function saveTradingAccount(country: "KR" | "US", payload: TradingAccountPayload): Promise<{ ok: boolean; error?: string }> {
  const json = await apiRequest(`/trading/account?country=${country}`, {
    method: "POST",
    body: { country, ...payload },
  });
  return { ok: json.success === true, error: json.error };
}

export async function deleteTradingAccount(country: "KR" | "US", key: string): Promise<boolean> {
  const json = await apiRequest(`/trading/account?country=${country}&kakao-id=${encodeURIComponent(key)}`, { method: "DELETE" });
  return json.success === true && !!json.data?.deleted;
}

export interface TradingAccountTokenCheck {
  valid: boolean | null;
  message: string;
  code?: string;
  checked_at?: string;
}

export async function checkTradingAccountToken(country: "KR" | "US", key: string): Promise<TradingAccountTokenCheck> {
  const json = await apiRequest(`/trading/account?country=${country}&kakao-id=${encodeURIComponent(key)}`, { method: "PATCH" });
  if (json.success !== true || !json.data || ![true, false, null].includes(json.data.valid) || typeof json.data.message !== "string") {
    return { valid: null, message: typeof json.error === "string" && json.error.trim() ? json.error : "토큰 유효성을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }
  const { valid, message, code, checked_at } = json.data;
  return {
    valid,
    message,
    ...(typeof code === "string" ? { code } : {}),
    ...(typeof checked_at === "string" && Number.isFinite(Date.parse(checked_at)) ? { checked_at } : {}),
  };
}
