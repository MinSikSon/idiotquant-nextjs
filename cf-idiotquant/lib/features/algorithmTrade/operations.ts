import { featureText, featureTextSync } from "@/lib/features/featureText";
export type OperationJob = 'trade' | 'scan' | 'archive' | 'scheduler';
export type OperationStatus = 'running' | 'completed' | 'partial' | 'failed' | 'skipped' | 'pending' | 'unknown';
export type OperationContext = Record<string, string | number | boolean>;
export interface OperationRun {
    id: string;
    parent_id: string | null;
    job: OperationJob;
    country: 'KR' | 'US' | null;
    user_id: string | null;
    scheduled_at: number;
    started_at: number;
    updated_at: number;
    finished_at: number | null;
    status: OperationStatus;
    current_stage: string | null;
    reason: string | null;
    context: OperationContext;
}
export interface OperationStep {
    seq: number;
    stage: string;
    parent_stage: string | null;
    started_at: number;
    finished_at: number | null;
    status: OperationStatus;
    reason: string | null;
    context: OperationContext;
}
export interface OperationDetail extends OperationRun { steps: OperationStep[] }
export interface OperationStage {
    id: string;
    label: string;
    description: string;
    functions: string[];
    services: string[];
    storage: string[];
}
export interface OperationsOverview {
    server_time: number;
    scheduler_enabled: boolean;
    scheduler: OperationRun | null;
    scan_country: 'KR' | 'US';
    background_task?: 'scan' | 'archive' | 'mixed';
    archive_period?: 'weekly' | 'monthly' | null;
    schedule: {
        trading_minutes: number[];
        archive_minutes: number[];
        scan: string;
        windows: Record<'KR' | 'US', { start: number; end: number }>;
        monthly: string;
    };
    stages: Record<OperationJob | 'details', OperationStage[]>;
    reasons: Record<string, string>;
}
export interface OperationsPage {
    items: OperationRun[];
    next_cursor: { at: number; id: string } | null;
}
// 한국어 원문. 화면 언어로는 사전 features.operationStatus.<상태> 를 읽는다.
export const OPERATION_STATUS_LABELS = Object.fromEntries(
    (['running', 'completed', 'partial', 'failed', 'skipped', 'pending', 'unknown'] as const).map(status => [status, featureTextSync(`operationStatus.${status}`)]),
) as Record<OperationStatus, string>;
export function operationStatus(item: Pick<OperationRun, 'status' | 'updated_at'>, now: number): OperationStatus {
    return item.status === 'running' && now - item.updated_at >= 600_000 ? 'unknown' : item.status;
}
export function stepStatus(step: OperationStep | undefined, run: OperationRun, now: number): OperationStatus {
    if (!step) return run.status === 'skipped' ? 'skipped' : run.finished_at ? 'skipped' : operationStatus(run, now) === 'unknown' ? 'unknown' : 'pending';
    return step.status === 'running' && operationStatus(run, now) === 'unknown' ? 'unknown' : step.status;
}
export async function fetchOperations<T>(path: string, signal: AbortSignal): Promise<T> {
    const response = await fetch(`/api/proxy/admin/trading/${path}`, { cache: 'no-store', signal });
    const payload = await response.json().catch(() => null);
    if (!response.ok || payload?.success !== true || !payload.data) {
        const message = typeof payload?.error === 'string' ? payload.error : await featureText("errors.operationsLoad");
        throw new Error(typeof payload?.code === 'string' ? `${message} (${payload.code})` : message);
    }
    return payload.data as T;
}
