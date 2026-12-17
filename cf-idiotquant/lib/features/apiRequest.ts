/**
 * /api/proxy 로 나가는 요청 한 자리.
 *
 * 이 파일이 생긴 이유는 한 가지다 — `res.json()` 은 응답이 JSON 이 아니면 던진다.
 * 워커가 죽어 Cloudflare 오류 페이지를 돌려주거나 프록시가 502 HTML 을 주면,
 * 사용자가 보는 것은 브라우저가 만든 "The string did not match the expected pattern."
 * 한 줄뿐이고 정작 원인(예: no such table: ledger_invites)은 어디에도 안 남는다.
 * 가계부에서 실제로 겪은 일이고, 같은 자리가 여러 기능에 흩어져 있었다.
 *
 * 그래서 규칙은 하나다: **이 함수는 절대 던지지 않는다.**
 * 언제나 객체를 돌려주고, 실패는 { success: false, error } 로 말한다.
 * 부르는 쪽은 result?.success === false 만 보면 된다(슬라이스들이 이미 쓰는 규칙).
 */

import { recordApiCall } from "@/lib/debugLog";

export interface ApiFailure {
    success: false;
    status: number;
    error: string;
}

export interface ApiRequestOptions {
    method?: string;
    body?: object;
    signal?: AbortSignal;
    headers?: Record<string, string>;
}

function messageFor(status: number) {
    if (status === 0) return "네트워크 연결을 확인해 주세요.";
    if (status === 401 || status === 403) return "로그인이 필요합니다.";
    if (status === 404) return "서버에 아직 이 기능이 없습니다. 잠시 후 다시 시도해 주세요.";
    if (status >= 500) return "서버에 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.";
    return `서버 응답을 읽지 못했습니다 (HTTP ${status}).`;
}

export async function apiRequest(subUrl: string, options: ApiRequestOptions = {}): Promise<any> {
    const { method = "GET", body, headers, signal } = options;
    const at = Date.now();
    const log = (status: number, error?: string) =>
        recordApiCall({ at, method, url: subUrl, status, ms: Date.now() - at, error });

    let res: Response;
    try {
        res = await fetch(`/api/proxy${subUrl}`, {
            method,
            credentials: "include",
            signal,
            headers: { "content-type": "application/json", ...headers },
            ...(body ? { body: JSON.stringify(body) } : {}),
        });
    } catch (e) {
        if (!signal?.aborted) log(0, e instanceof Error ? e.message : String(e));
        return { success: false, status: 0, error: messageFor(0) } satisfies ApiFailure;
    }

    const text = await res.text().catch(() => "");

    let parsed: unknown = null;
    try {
        parsed = text ? JSON.parse(text) : null;
    } catch {
        console.error(`[api] ${method} ${subUrl} → ${res.status}, JSON 아님:`, text.slice(0, 500));
    }

    if (!res.ok) {
        const payload = parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? parsed as Record<string, unknown> : {};
        log(res.status, typeof payload.error === "string" && payload.error.trim()
            ? payload.error : text.slice(0, 500) || messageFor(res.status));
        return {
            ...payload,
            success: false,
            status: res.status,
            error: typeof payload.error === "string" && payload.error.trim()
                ? payload.error : messageFor(res.status),
        } satisfies ApiFailure;
    }

    if (parsed === null || typeof parsed !== "object") {
        log(res.status, text.slice(0, 500) || messageFor(res.status));
        return { success: false, status: res.status, error: messageFor(res.status) } satisfies ApiFailure;
    }

    const failed = (parsed as { success?: unknown }).success === false;
    log(res.status, failed ? String((parsed as { error?: unknown }).error ?? messageFor(res.status)) : undefined);

    if (Array.isArray(parsed)) return parsed;

    return { ...parsed, status: res.status };
}
