"use client";

import { useEffect, useRef, useState } from "react";
import { PAGE_ACTION_CLS, PAGE_PRIMARY_ACTION_CLS } from "@/components/pageHeader";
import { apiRequest } from "@/lib/features/apiRequest";

export const billingStatusLabels = { none: "미구매", pending: "결제 대기", active: "활성", expired: "만료", canceled: "취소" };
type Status = keyof typeof billingStatusLabels;
const mailingCriteria = ["흑자 기업", "이익 대비 저렴한 주가", "자산 대비 저렴한 주가", "활발한 거래"];
const memberDate = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "short" });
const providerLabels: Record<string, string> = { kakao: "카카오", google: "구글" };

export type BillingMember = {
    id: string;
    name: string | null;
    email: string | null;
    nickname?: string | null;
    plan?: string;
    role?: string;
    createdAt?: number | null;
    lastLoginAt?: number | null;
    providers: string[];
    status: Status;
    expiresAt: string | null;
    recipient: string | null;
    mailingRecipient: string | null;
    mailingPreference?: string | null;
    deliveryEnabled: boolean;
};

type MemberPage = { members: BillingMember[]; nextAfter: string | null };

export const billingPanel = "rounded-[var(--radius-panel)] border border-neutral-200 bg-surface-card dark:border-border-subtle-dark dark:bg-surface-dark-card";
const input = "min-h-11 rounded-[var(--radius-control)] border border-neutral-400 bg-transparent px-3 text-base focus-visible:outline-2 focus-visible:outline-brand-ink dark:border-border-subtle-dark dark:bg-surface-dark-card";

export function MemberProviders({ providers }: { providers: string[] }) {
    return (
        <span className="flex flex-wrap gap-1.5">
            {providers.length ? providers.map(provider => (
                <span key={provider} className="rounded border border-neutral-200 px-1.5 py-0.5 text-xs dark:border-border-subtle-dark">
                    {providerLabels[provider] ?? provider}
                </span>
            )) : <span className="text-sm">로그인 수단 정보 없음</span>}
        </span>
    );
}

function mailingPreferenceLabel(preference?: string | null) {
    const [market, criteria] = (preference ?? "KR,US:0000").split(":");
    const markets = market === "KR" ? "국내" : market === "US" ? "미국" : "국내·미국";
    const conditions = mailingCriteria.filter((_, index) => criteria?.[index] === "1");
    return [markets, ...conditions].join(" · ");
}

export default function BillingMembers({ onSelect, revision }: {
    onSelect: (id: string, member?: BillingMember) => void;
    revision: number;
}) {
    const [inputQuery, setInputQuery] = useState("");
    const [query, setQuery] = useState("");
    const [provider, setProvider] = useState("");
    const [mailing, setMailing] = useState("");
    const [test, setTest] = useState<{ id: string; status: "sending" | "success" | "error"; message: string }>();
    const testRequest = useRef<{ id: string; requestId: string } | null>(null);
    const testInFlight = useRef(false);
    const [status, setStatus] = useState("");
    const [cursors, setCursors] = useState([""]);
    const [refresh, setRefresh] = useState(0);
    const [response, setResponse] = useState<{ key: string; page: MemberPage | null; error: string }>();
    const after = cursors[cursors.length - 1];

    const requestKey = JSON.stringify([query, provider, status, mailing, after, refresh, revision]);
    const loading = response?.key !== requestKey;
    const page = loading ? null : response.page;
    const error = loading ? "" : response.error;

    useEffect(() => {
        let current = true;
        void apiRequest("/billing/admin/members", {
            method: "POST", body: { query, provider: provider || null, status: status || null, mailing: mailing || null, after },
        }).then(result => {
            if (!current) return;
            setResponse({ key: requestKey, page: result.success ? result.data : null, error: result.success ? "" : result.error });
        });
        return () => { current = false; };
    }, [query, provider, status, mailing, after, requestKey]);

    async function sendTest(member: BillingMember) {
        if (testInFlight.current || !member.mailingRecipient) return;
        const preference = mailingPreferenceLabel(member.mailingPreference);
        if (!window.confirm(`${member.mailingRecipient}에 테스트 메일을 보낼까요?\n${preference}`)) return;
        const requestId = testRequest.current?.id === member.id ? testRequest.current.requestId : crypto.randomUUID();
        testRequest.current = { id: member.id, requestId };
        testInFlight.current = true;
        setTest({ id: member.id, status: "sending", message: "테스트 메일 발송 중…" });
        const result = await apiRequest("/billing/mailing/stocks", {
            method: "POST", body: {
                action: "test-member", accountId: member.id, requestId,
                expectedRecipient: member.mailingRecipient, expectedPreference: member.mailingPreference ?? null,
            },
        });
        testInFlight.current = false;
        if (result.status !== 0) testRequest.current = null;
        if (!result.success || result.data.failed) {
            setTest({ id: member.id, status: "error", message: result.success ? "테스트 메일 발송에 실패했습니다." : result.error });
            return;
        }
        setTest({
            id: member.id, status: "success",
            message: result.data.sent ? "테스트 메일을 발송했습니다." : "저장된 조건에 맞는 발송 종목이 없습니다.",
        });
    }

    const orphanLookup = !after && !provider && !status && !mailing && /^[a-zA-Z0-9_-]{1,100}$/.test(query);
    const nextAfter = page?.nextAfter;
    return (
        <section aria-labelledby="billing-members" className={billingPanel}>
            <form className="space-y-3 p-4" onSubmit={event => {
                event.preventDefault();
                setCursors([""]);
                setQuery(inputQuery.trim());
                setRefresh(value => value + 1);
            }}>
                <h2 id="billing-members" className="sr-only">회원과 구독 상태</h2>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
                    <div className="col-span-2 min-w-0 lg:col-span-1">
                        <label htmlFor="billing-account" className="mb-1 block text-sm">로그인 이메일 또는 계정 ID</label>
                        <div className="flex gap-2">
                            <input id="billing-account" type="search" autoComplete="off" maxLength={254}
                                className={`${input} min-w-0 flex-1`} value={inputQuery} onChange={event => {
                                    setInputQuery(event.target.value);
                                    if (!event.target.value) {
                                        setCursors([""]);
                                        setQuery("");
                                    }
                                }} />
                            <button type="submit" className={PAGE_PRIMARY_ACTION_CLS}>검색</button>
                        </div>
                    </div>
                    <label className="block min-w-0 text-sm">
                        <span className="mb-1 block">로그인 수단</span>
                        <select className={`${input} w-full`} value={provider} onChange={event => {
                            setCursors([""]);
                            setProvider(event.target.value);
                        }}>
                            <option value="">전체</option>
                            <option value="kakao">카카오</option>
                            <option value="google">구글</option>
                        </select>
                    </label>
                    <label className="block min-w-0 text-sm">
                        <span className="mb-1 block">이용권 상태</span>
                        <select className={`${input} w-full`} value={status} onChange={event => {
                            setCursors([""]);
                            setStatus(event.target.value);
                        }}>
                            <option value="">전체</option>
                            {Object.entries(billingStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                    </label>
                    <label className="block min-w-0 text-sm">
                        <span className="mb-1 block">종목 메일</span>
                        <select className={`${input} w-full`} value={mailing} onChange={event => {
                            setCursors([""]);
                            setMailing(event.target.value);
                        }}>
                            <option value="">전체</option>
                            <option value="subscribed">구독 중</option>
                            <option value="unsubscribed">미구독</option>
                        </select>
                    </label>
                </div>
            </form>
            {loading ? <p role="status" className="px-4 pb-4 text-sm">회원과 이용권을 조회하는 중입니다.</p> : error ? (
                <div className="flex flex-wrap items-center gap-3 px-4 pb-4">
                    <p role="alert" className="text-sm">회원 또는 이용권을 조회하지 못했습니다. {error}</p>
                    <button type="button" className={PAGE_ACTION_CLS} onClick={() => setRefresh(value => value + 1)}>다시 불러오기</button>
                </div>
            ) : page?.members.length ? (
                <div className="overflow-x-auto border-t border-neutral-200 dark:border-border-subtle-dark">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-surface-canvas dark:bg-surface-dark-hover">
                            <tr>
                                {["가입자", "로그인·플랜", "가입·최근 로그인", "이용권", "종목 메일", "관리"].map(label => (
                                    <th key={label} scope="col" className="whitespace-nowrap px-4 py-3">{label}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-200 dark:divide-border-subtle-dark">
                            {page.members.map(member => (
                                <tr key={member.id} className="align-top">
                                    <td className="min-w-36 px-4 py-3 [overflow-wrap:anywhere]">
                                        <p className="font-semibold">{member.name || member.email || member.id}</p>
                                        {member.nickname && <p>{member.nickname}</p>}
                                        {member.name && member.email && <p>{member.email}</p>}
                                        <p className="text-xs text-neutral-700 dark:text-neutral-300">{member.id}</p>
                                    </td>
                                    <td className="min-w-28 space-y-1 px-4 py-3">
                                        <MemberProviders providers={member.providers} />
                                        <p className="capitalize">{member.plan}{member.role === "admin" && " · 관리자"}</p>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3">
                                        <p>가입 {member.createdAt ? memberDate.format(member.createdAt * 1000) : "—"}</p>
                                        <p>로그인 {member.lastLoginAt ? memberDate.format(member.lastLoginAt * 1000) : "—"}</p>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-3">
                                        <p>{billingStatusLabels[member.status]}</p>
                                        {member.expiresAt && <p>만료 {memberDate.format(new Date(member.expiresAt))}</p>}
                                    </td>
                                    <td className="min-w-44 px-4 py-3 [overflow-wrap:anywhere]">
                                        {member.mailingRecipient ? (
                                            <>
                                                <p>{member.mailingRecipient}</p>
                                                <p className="text-xs text-neutral-700 dark:text-neutral-300">{mailingPreferenceLabel(member.mailingPreference)}</p>
                                            </>
                                        ) : "미구독"}
                                    </td>
                                    <td className="min-w-32 px-4 py-3">
                                        <div className="flex flex-wrap gap-2">
                                            <button type="button" className={`${PAGE_ACTION_CLS} whitespace-nowrap`}
                                                aria-label={`${member.name || member.email || member.id} 결제·발송 이력 보기`}
                                                onClick={() => onSelect(member.id, member)}>이력 보기</button>
                                            {member.mailingRecipient && (
                                                <button type="button" className={`${PAGE_ACTION_CLS} whitespace-nowrap`}
                                                    aria-label={`${member.mailingRecipient}에 테스트 메일 보내기`}
                                                    disabled={test?.status === "sending"} onClick={() => void sendTest(member)}>테스트 메일</button>
                                            )}
                                        </div>
                                        {test?.id === member.id && (
                                            <p className="mt-2 text-sm" role={test.status === "error" ? "alert" : "status"}>{test.message}</p>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="space-y-2 px-4 pb-4 text-sm">
                    <p role="status">{nextAfter ? "이 구간에 조건과 일치하는 회원이 없습니다." : "조건과 일치하는 회원이 없습니다."}</p>
                    {orphanLookup && <button type="button" className={PAGE_ACTION_CLS} onClick={() => onSelect(query)}>이 ID의 이전 결제·발송 이력 조회</button>}
                </div>
            )}
            {!loading && !error && (cursors.length > 1 || nextAfter) && (
                <div className="flex flex-wrap gap-2 px-4 pb-4 pt-3">
                    <button type="button" className={PAGE_ACTION_CLS} disabled={cursors.length === 1}
                        onClick={() => setCursors(values => values.slice(0, -1))}>이전 회원</button>
                    <button type="button" className={PAGE_ACTION_CLS} disabled={!nextAfter}
                        onClick={() => nextAfter && setCursors(values => [...values, nextAfter])}>다음 회원</button>
                </div>
            )}
        </section>
    );
}
