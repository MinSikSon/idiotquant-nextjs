"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PAGE_ACTION_CLS, PAGE_PRIMARY_ACTION_CLS } from "@/components/pageHeader";
import BillingHistory from "./BillingHistory";
import BillingMembers, { type BillingMember } from "./BillingMembers";
import BillingSubscriptions from "./BillingSubscriptions";

export default function BillingManagement() {
    const [view, setView] = useState<"members" | "requests">("members");
    const [requestAccountId, setRequestAccountId] = useState<string | null>(null);
    const [requestsOpened, setRequestsOpened] = useState(false);
    const [selected, setSelected] = useState<{ id: string; member?: BillingMember } | null>(null);
    const [revision, setRevision] = useState(0);
    const detailHeading = useRef<HTMLHeadingElement>(null);
    const memberButton = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (view === "members" && selected) detailHeading.current?.focus();
    }, [view, selected]);

    function openRequests(accountId: string | null) {
        setRequestAccountId(accountId);
        setRequestsOpened(true);
        setView("requests");
    }

    return (
        <section id="signup-management" aria-labelledby="signup-heading" className="flex scroll-mt-20 flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="signup-heading" className="font-semibold">가입자 목록</h2>
                <Link href="/admin/billing/paddle" className={PAGE_ACTION_CLS}>Paddle 구독 테스트</Link>
            </div>
            <nav aria-label="가입자 관리 메뉴" className="flex flex-wrap gap-2">
                <button ref={memberButton} type="button" aria-pressed={view === "members"}
                    className={view === "members" ? PAGE_PRIMARY_ACTION_CLS : PAGE_ACTION_CLS}
                    onClick={() => setView("members")}>가입자</button>
                <button type="button" aria-pressed={view === "requests"}
                    className={view === "requests" ? PAGE_PRIMARY_ACTION_CLS : PAGE_ACTION_CLS}
                    onClick={() => openRequests(null)}>취소 요청</button>
            </nav>
            <div hidden={view !== "members" || Boolean(selected)}>
                <BillingMembers revision={revision} onSelect={(id, member) => setSelected({ id, member })} />
            </div>
            {view === "members" && selected && (
                <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap gap-2">
                        <button type="button" className={PAGE_ACTION_CLS} onClick={() => {
                            setSelected(null);
                            memberButton.current?.focus();
                        }}>회원 목록으로</button>
                        <button type="button" className={PAGE_ACTION_CLS}
                            onClick={() => openRequests(selected.id)}>이 회원의 취소 요청</button>
                    </div>
                    <h2 ref={detailHeading} tabIndex={-1} className="font-semibold">결제·발송 이력</h2>
                    <BillingHistory key={selected.id} accountId={selected.id} member={selected.member} />
                </div>
            )}
            {requestsOpened && (
                <div hidden={view !== "requests"}>
                    <div className="flex flex-col gap-4">
                        <BillingSubscriptions key={requestAccountId ?? "all"} accountId={requestAccountId} onDecision={() => {
                            setSelected(null);
                            setRevision(value => value + 1);
                        }} />
                    </div>
                </div>
            )}
        </section>
    );
}
