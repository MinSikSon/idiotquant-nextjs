import { apiRequest } from "../apiRequest";

export async function fetchTradingStatus(country: "KR" | "US", key?: string): Promise<boolean | null> {
  const q = key ? `&kakao-id=${key}` : "";
  const json = await apiRequest(`/trading/account-status?country=${country}${q}`);

  if (json.status === 404) return false;
  if (!json.success) return null;
  return json.data.is_active as boolean;
}

export async function setTradingActive(country: "KR" | "US", isActive: boolean, key?: string): Promise<boolean> {
  const q = key ? `&kakao-id=${key}` : "";
  const json = await apiRequest(`/trading/account-status?country=${country}${q}`, {
    method: "PATCH",
    body: { is_active: isActive },
  });
  return json.success === true;
}
