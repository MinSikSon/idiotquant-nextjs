import { apiRequest } from "../apiRequest";
import { featureText } from "@/lib/features/featureText";

// 자동매매 계정(trading_accounts) 관리 — admin 전용. key = 선택 계정 kakaoId.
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

// 목록 조회 응답 1건 (appsecret 은 서버가 반환하지 않음)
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
  appkey?: string;        // 미입력 시 기존 유지
  appsecret?: string;     // 미입력 시 기존 유지
  account_number?: string; // 미입력 시 기존 유지
  monthly_budget_krw?: number;
  is_active?: boolean;
}

export async function fetchTradingAccount(country: "KR" | "US", key: string, signal?: AbortSignal): Promise<TradingAccountInfo | null> {
  const json = await apiRequest(`/trading/account?country=${country}&kakao-id=${encodeURIComponent(key)}`, { signal });
  if (!json.success) return null;
  return json.data as TradingAccountInfo;
}

// 등록된 자동매매 계정 목록 (kakao-id 없이 호출). 전체 카카오 회원이 아니라
// trading_accounts 에 실제로 등록된 계정만 돌아온다.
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
    return { valid: null, message: typeof json.error === "string" && json.error.trim() ? json.error : await featureText("errors.tokenCheck") };
  }
  const { valid, message, code, checked_at } = json.data;
  return {
    valid,
    message,
    ...(typeof code === "string" ? { code } : {}),
    ...(typeof checked_at === "string" && Number.isFinite(Date.parse(checked_at)) ? { checked_at } : {}),
  };
}
