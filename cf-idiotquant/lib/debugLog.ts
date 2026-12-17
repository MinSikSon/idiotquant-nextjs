// 관리자 디버그 패널이 읽는 최근 /api/proxy 요청 기록.
//
// 실패 원인(워커가 돌려준 원문)은 화면에는 "서버에 문제가 생겼습니다" 로만 뜨고 콘솔에만 남는다.
// 관리자가 개발자 도구 없이 그 원문을 보도록 apiRequest 가 여기에 남긴다.
// 브라우저 메모리에만 두고 새로고침하면 사라진다.

import { useSyncExternalStore } from "react";

export interface ApiLogEntry {
    id: number;
    /** 요청을 보낸 시각(epoch ms). */
    at: number;
    method: string;
    url: string;
    /** 응답이 아예 없으면 0. */
    status: number;
    ms: number;
    /** 실패했을 때만. 서버가 준 error 문구, JSON 이 아니면 본문 앞부분. */
    error?: string;
}

const LIMIT = 30;
const EMPTY: ApiLogEntry[] = [];
let entries: ApiLogEntry[] = EMPTY;
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
    for (const listener of listeners) listener();
}

export function recordApiCall(entry: Omit<ApiLogEntry, "id">): void {
    entries = [{ ...entry, id: nextId++ }, ...entries].slice(0, LIMIT);
    emit();
}

export function clearApiLog(): void {
    entries = EMPTY;
    emit();
}

export function readApiLog(): ApiLogEntry[] {
    return entries;
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

export function useApiLog(): ApiLogEntry[] {
    return useSyncExternalStore(subscribe, readApiLog, () => EMPTY);
}
