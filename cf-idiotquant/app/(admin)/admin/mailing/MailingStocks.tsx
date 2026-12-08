"use client";

import Link from "next/link";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { Mail } from "lucide-react";
import { useRef, useState } from "react";
import { PageHeader } from "@/components/pageHeader";
import { apiRequest } from "@/lib/features/apiRequest";
import { mailingMarkets, parseMailingPreference } from "@/lib/mailingPreferences";
import { buildName } from "@/app/(screener)/screener/build";

type DestinationUsage = {
    registered: number;
    verified: number;
    limit: number;
    addresses: { email: string; verified: boolean }[];
};
type SubscriberSummary = {
    subscribers: { recipient: string; preference: string; verified: boolean | null; matched: number }[];
};

function preferenceLabel(preference: string) {
    const parsed = parseMailingPreference(preference);
    if (!parsed) return `알 수 없는 조건 ${preference}`;
    return [...mailingMarkets.filter(({ id }) => parsed.markets.includes(id)).map(({ label }) => label),
        buildName(parsed.build, parsed.markets[0])].join(" · ");
}

function subscriberFilter(preference: string | null) {
    return preference ? `회원 조건(${preferenceLabel(preference)})으로` : "구독 정보가 없어 조건 없이";
}

type MailingFormat = { title: string; note: string };

const loadFormat = (signal: AbortSignal) => apiRequest("/billing/mailing/stocks?format=1", { signal });
const loadDestinations = (signal: AbortSignal) => apiRequest("/billing/mailing/stocks?destinations=1", { signal });
const loadSubscribers = (signal: AbortSignal) => apiRequest("/billing/mailing/stocks?subscribers=1", { signal });

export default function MailingStocks() {
    const { result: formatResult } = useClientQuery(loadFormat);
    const { result: destinationResult } = useClientQuery(loadDestinations);
    const { result: subscriberResult } = useClientQuery(loadSubscribers);
    const destinations = destinationResult?.data;
    const subscribers = subscriberResult?.data;
    const destinationUsage: DestinationUsage | null = destinations?.success ? destinations.data : null;
    const destinationError = destinations?.error ?? "";
    const subscriberSummary: SubscriberSummary | null = subscribers?.success ? subscribers.data : null;
    const subscriberError = subscribers?.error ?? "";
    const [editedFormat, setFormat] = useState<MailingFormat>();
    const format: MailingFormat | null = editedFormat ?? (formatResult?.data?.success ? formatResult.data.data : null);
    const [message, setFormatMessage] = useState<string>();
    const formatMessage = message ?? formatResult?.data?.error ?? "";
    const [destinationTestMessage, setDestinationTestMessage] = useState("");
    const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);
    const [formatBusy, setFormatBusy] = useState(false);
    const [testEmail, setTestEmail] = useState("");
    const subscriberTestId = useRef<string | null>(null);

    async function updateFormat(action: "format" | "preview" | "test" | "test-subscribers", recipient?: string) {
        if (!format || formatBusy) return;
        if (action === "test-subscribers") {
            if (!window.confirm("현재 입력 내용으로 활성 구독자 전체에게 [테스트] 메일을 보내시겠어요?")) return;
            subscriberTestId.current ??= crypto.randomUUID();
        }
        setFormatBusy(true);
        const setMessage = recipient ? setDestinationTestMessage : setFormatMessage;
        setMessage("");
        const result = await apiRequest("/billing/mailing/stocks", { method: "POST", body: { action, ...format, ...(action === "test" ? { email: recipient ?? testEmail, subscriber: Boolean(recipient) } : {}),
            ...(action === "test-subscribers" ? { requestId: subscriberTestId.current } : {}) } });
        setFormatBusy(false);
        if (!result.success) { setMessage(recipient ? `${recipient}: ${result.error}` : result.error); return; }
        if (action === "preview") setPreview(result.data);
        else if (action === "test") setMessage(`${result.data.recipient}에 ${recipient ? `${subscriberFilter(result.data.preference)} ` : ""}테스트 메일 발송을 요청했습니다.`);
        else if (action === "test-subscribers") {
            subscriberTestId.current = null;
            const { sent, failed } = result.data;
            setFormatMessage(sent || failed
                ? `구독자 테스트 메일 발송 성공 ${sent}건 · 실패 ${failed}건`
                : "이번 요청에서 새로 발송된 메일이 없습니다.");
        }
        else { setFormat(result.data); setFormatMessage("메일 포맷을 저장했습니다."); }
    }

    return <>
        <PageHeader icon={<Mail size={18} />} title="회원 메일 관리" mobileTitleInNavigation />
        <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 text-neutral-900 dark:text-neutral-100 sm:px-6">
            <Link href="/admin" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-ink hover:underline">어드민 대시보드</Link>
            <section aria-labelledby="mailing-destinations" className="space-y-2 rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card">
                <h2 id="mailing-destinations" className="text-lg font-semibold">Cloudflare 수신 주소</h2>
                <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm tabular-nums" aria-live="polite">
                    {destinationUsage && <>
                        <div><dt className="inline">계정 전체 등록 </dt><dd className="inline font-semibold">{destinationUsage.registered} / {destinationUsage.limit}개</dd></div>
                        <div><dt className="inline">인증 완료 </dt><dd className="inline font-semibold">{destinationUsage.verified}개</dd></div>
                        <div><dt className="inline">인증 대기 </dt><dd className="inline font-semibold">{destinationUsage.registered - destinationUsage.verified}개</dd></div>
                    </>}
                </dl>
                {destinationUsage?.addresses && <details className="border-t border-neutral-200 pt-2 dark:border-border-subtle-dark">
                    <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">등록 이메일 목록</summary>
                    {destinationUsage.addresses.length ? (
                        <ul className="max-h-96 divide-y divide-neutral-200 overflow-y-auto dark:divide-border-subtle-dark">
                            {destinationUsage.addresses.map(({ email, verified }) => (
                                <li key={email} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-sm">
                                    <div className="min-w-0 flex-1 basis-44 break-all">
                                        <div>{email}</div>
                                        <div className="text-neutral-600 dark:text-neutral-300">{verified ? "인증 완료" : "인증 대기"}</div>
                                    </div>
                                    {verified && <button type="button" aria-label={`${email}에 테스트 메일 보내기`}
                                        disabled={formatBusy || !format?.title.trim() || !format.note.trim()}
                                        onClick={() => void updateFormat("test", email)}
                                        className="min-h-11 rounded-md border border-neutral-400 px-3 font-semibold disabled:opacity-50">
                                        {formatBusy ? "처리 중…" : "테스트 메일 보내기"}
                                    </button>}
                                </li>
                            ))}
                        </ul>
                    ) : <p className="text-sm">등록된 이메일이 없습니다.</p>}
                    {destinationTestMessage && <p role="status" className="mt-2 text-sm">{destinationTestMessage}</p>}
                </details>}
                {destinationError && <p role="alert" className="text-sm">{destinationError}</p>}
                {!destinationUsage && !destinationError && <p role="status" className="text-sm">등록 주소를 불러오는 중입니다.</p>}
            </section>
            <section aria-labelledby="mailing-subscribers" className="space-y-2 rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card">
                <h2 id="mailing-subscribers" className="text-lg font-semibold">구독 회원</h2>
                {subscriberSummary && <>
                    <p className="text-sm tabular-nums text-neutral-600 dark:text-neutral-300">
                        구독 {subscriberSummary.subscribers.length}명 · 종목 수는 각 회원의 시장·투자 조건으로 최신 스캔에서 고른 종목입니다(시장별 최대 5개).
                    </p>
                    {subscriberSummary.subscribers.length ? (
                        <ul className="max-h-96 divide-y divide-neutral-200 overflow-y-auto dark:divide-border-subtle-dark">
                            {subscriberSummary.subscribers.map(({ recipient, preference, verified, matched }) => (
                                <li key={recipient} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-sm">
                                    <div className="min-w-0 flex-1 basis-52">
                                        <div className="break-all">{recipient}</div>
                                        <div className="text-neutral-600 dark:text-neutral-300">
                                            {preferenceLabel(preference)}{verified === false && " · Cloudflare 미인증으로 발송 제외"}
                                        </div>
                                    </div>
                                    <div className="font-semibold tabular-nums">{matched}종목</div>
                                </li>
                            ))}
                        </ul>
                    ) : <p className="text-sm">구독 중인 회원이 없습니다.</p>}
                </>}
                {subscriberError && <p role="alert" className="text-sm">{subscriberError}</p>}
                {!subscriberSummary && !subscriberError && <p role="status" className="text-sm">구독 회원을 불러오는 중입니다.</p>}
            </section>
            <section aria-labelledby="mailing-format" className="space-y-3 rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card">
                <h2 id="mailing-format" className="text-lg font-semibold">메일 포맷</h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-300">제목과 안내 문구는 저장 후 다음 발송부터 적용됩니다. 미리보기와 아래 테스트 메일은 조건 없이 고른 종목을 사용합니다.</p>
                {format ? <>
                    <label htmlFor="mailing-title" className="block text-sm font-semibold">제목</label>
                    <input id="mailing-title" value={format.title} maxLength={100} onChange={event => setFormat({ ...format, title: event.target.value })}
                        className="min-h-11 w-full rounded-md border border-neutral-400 bg-transparent px-3 text-base dark:border-border-subtle-dark" />
                    <label htmlFor="mailing-note" className="block text-sm font-semibold">안내 문구</label>
                    <textarea id="mailing-note" value={format.note} maxLength={2000} rows={3} onChange={event => setFormat({ ...format, note: event.target.value })}
                        className="w-full rounded-md border border-neutral-400 bg-transparent p-3 text-base dark:border-border-subtle-dark" />
                    <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={formatBusy || !format.title.trim() || !format.note.trim()} onClick={() => void updateFormat("format")}
                            className="min-h-11 rounded-md bg-brand px-4 text-sm font-semibold text-brand-on disabled:opacity-50">저장</button>
                        <button type="button" disabled={formatBusy || !format.title.trim() || !format.note.trim()} onClick={() => void updateFormat("preview")}
                            className="min-h-11 rounded-md border border-neutral-400 px-4 text-sm font-semibold disabled:opacity-50">{formatBusy ? "처리 중…" : "메일 미리보기"}</button>
                    </div>
                    <form onSubmit={event => { event.preventDefault(); void updateFormat("test"); }} className="space-y-2 border-t border-neutral-200 pt-3 dark:border-border-subtle-dark">
                        <label htmlFor="mailing-test-email" className="block text-sm font-semibold">테스트 수신 이메일</label>
                        <p className="text-sm text-neutral-600 dark:text-neutral-300">현재 입력 내용으로 테스트 메일 한 통을 보냅니다. 저장하지 않은 문구도 적용됩니다.</p>
                        <div className="flex flex-wrap gap-2">
                            <input id="mailing-test-email" type="email" required value={testEmail} onChange={event => setTestEmail(event.target.value)}
                                className="min-h-11 min-w-0 flex-1 basis-52 rounded-md border border-neutral-400 bg-transparent px-3 text-base dark:border-border-subtle-dark" />
                            <button type="submit" disabled={formatBusy || !format.title.trim() || !format.note.trim() || !testEmail.trim()}
                                className="min-h-11 rounded-md border border-neutral-400 px-4 text-sm font-semibold disabled:opacity-50">테스트 메일 보내기</button>
                        </div>
                    </form>
                    <div className="space-y-2 border-t border-neutral-200 pt-3 dark:border-border-subtle-dark">
                        <p className="text-sm text-neutral-600 dark:text-neutral-300">현재 입력 내용으로 수신 중인 구독자에게 각자의 조건대로 [테스트] 제목을 붙여 보냅니다.</p>
                        <button type="button" disabled={formatBusy || !format.title.trim() || !format.note.trim()}
                            onClick={() => void updateFormat("test-subscribers")}
                            className="min-h-11 rounded-md border border-neutral-400 px-4 text-sm font-semibold disabled:opacity-50">구독자 전체에 테스트 메일 보내기</button>
                    </div>
                </> : <p className="text-sm">{formatMessage || "메일 포맷을 불러오는 중입니다."}</p>}
                {format && formatMessage && <p role="status" className="text-sm">{formatMessage}</p>}
                {preview && <div className="space-y-2">
                    <h3 className="font-semibold">메일 미리보기</h3>
                    <p className="break-words text-sm"><strong>제목:</strong> {preview.subject}</p>
                    <p className="text-sm text-neutral-600 dark:text-neutral-300">최근 완료 분기까지의 주가와 적정가입니다. 발송 시 다시 조회합니다.</p>
                    <iframe title="실제 메일 본문 미리보기" sandbox="" srcDoc={preview.html} className="h-[600px] w-full rounded-md border border-neutral-300 bg-white" />
                </div>}
            </section>
        </main>
    </>;
}
