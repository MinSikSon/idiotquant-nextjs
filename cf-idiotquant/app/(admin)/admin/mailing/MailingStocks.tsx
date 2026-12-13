"use client";

import Link from "next/link";
import { useClientQuery } from "@/lib/utils/clientQuery";
import { Mail } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/pageHeader";
import { apiRequest } from "@/lib/features/apiRequest";
import { mailingMarkets, parseMailingPreference } from "@/lib/mailingPreferences";
import { activeBuild, buildName } from "@/app/(screener)/screener/build";

type DestinationUsage = {
    registered: number;
    verified: number;
    limit: number;
    addresses: { email: string; verified: boolean }[];
};
type SubscriberSummary = {
    subscribers: { recipient: string; preference: string; verified: boolean | null; matched: number }[];
};

type Translate = ReturnType<typeof useTranslations<"admin.mailing">>;

function preferenceLabel(preference: string, t: Translate) {
    const parsed = parseMailingPreference(preference);
    if (!parsed) return t("unknownCondition", { preference });
    return [...mailingMarkets.filter(({ id }) => parsed.markets.includes(id)).map(({ id }) => t(`market.${id}`)),
        buildName(activeBuild(parsed.build, parsed.applied), parsed.markets[0])].join(" · ");
}

function subscriberFilter(preference: string | null, t: Translate) {
    return preference ? t("byMemberCondition", { condition: preferenceLabel(preference, t) }) : t("noSubscriptionInfo");
}

type MailingFormat = { title: string; note: string };

const loadFormat = (signal: AbortSignal) => apiRequest("/billing/mailing/stocks?format=1", { signal });
const loadDestinations = (signal: AbortSignal) => apiRequest("/billing/mailing/stocks?destinations=1", { signal });
const loadSubscribers = (signal: AbortSignal) => apiRequest("/billing/mailing/stocks?subscribers=1", { signal });

export default function MailingStocks() {
    const t = useTranslations("admin.mailing");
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
            if (!window.confirm(t("confirmSubscribers"))) return;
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
        else if (action === "test") setMessage(t("testRequested", { recipient: result.data.recipient, filter: recipient ? subscriberFilter(result.data.preference, t) : "" }).replace("  ", " "));
        else if (action === "test-subscribers") {
            subscriberTestId.current = null;
            const { sent, failed } = result.data;
            setFormatMessage(sent || failed
                ? t("subscribersResult", { sent, failed })
                : t("nothingSent"));
        }
        else { setFormat(result.data); setFormatMessage(t("formatSaved")); }
    }

    return <>
        <PageHeader icon={<Mail size={18} />} title={t("title")} mobileTitleInNavigation />
        <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 text-neutral-900 dark:text-neutral-100 sm:px-6">
            <Link href="/admin" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-ink hover:underline">{t("dashboard")}</Link>
            <section aria-labelledby="mailing-destinations" className="space-y-2 rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card">
                <h2 id="mailing-destinations" className="text-lg font-semibold">{t("destinations")}</h2>
                <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm tabular-nums" aria-live="polite">
                    {destinationUsage && <>
                        <div><dt className="inline">{t("registered")} </dt><dd className="inline font-semibold">{t("registeredCount", { registered: destinationUsage.registered, limit: destinationUsage.limit })}</dd></div>
                        <div><dt className="inline">{t("verified")} </dt><dd className="inline font-semibold">{t("count", { count: destinationUsage.verified })}</dd></div>
                        <div><dt className="inline">{t("unverified")} </dt><dd className="inline font-semibold">{t("count", { count: destinationUsage.registered - destinationUsage.verified })}</dd></div>
                    </>}
                </dl>
                {destinationUsage?.addresses && <details className="border-t border-neutral-200 pt-2 dark:border-border-subtle-dark">
                    <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{t("addressList")}</summary>
                    {destinationUsage.addresses.length ? (
                        <ul className="max-h-96 divide-y divide-neutral-200 overflow-y-auto dark:divide-border-subtle-dark">
                            {destinationUsage.addresses.map(({ email, verified }) => (
                                <li key={email} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-sm">
                                    <div className="min-w-0 flex-1 basis-44 break-all">
                                        <div>{email}</div>
                                        <div className="text-neutral-600 dark:text-neutral-300">{verified ? t("verified") : t("unverified")}</div>
                                    </div>
                                    {verified && <button type="button" aria-label={t("sendTestTo", { email })}
                                        disabled={formatBusy || !format?.title.trim() || !format.note.trim()}
                                        onClick={() => void updateFormat("test", email)}
                                        className="min-h-11 rounded-md border border-neutral-400 px-3 font-semibold disabled:opacity-50">
                                        {formatBusy ? t("processing") : t("sendTest")}
                                    </button>}
                                </li>
                            ))}
                        </ul>
                    ) : <p className="text-sm">{t("noAddresses")}</p>}
                    {destinationTestMessage && <p role="status" className="mt-2 text-sm">{destinationTestMessage}</p>}
                </details>}
                {destinationError && <p role="alert" className="text-sm">{destinationError}</p>}
                {!destinationUsage && !destinationError && <p role="status" className="text-sm">{t("loadingAddresses")}</p>}
            </section>
            <section aria-labelledby="mailing-subscribers" className="space-y-2 rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card">
                <h2 id="mailing-subscribers" className="text-lg font-semibold">{t("subscribers")}</h2>
                {subscriberSummary && <>
                    <p className="text-sm tabular-nums text-neutral-600 dark:text-neutral-300">
                        {t("subscribersSummary", { count: subscriberSummary.subscribers.length })}
                    </p>
                    {subscriberSummary.subscribers.length ? (
                        <ul className="max-h-96 divide-y divide-neutral-200 overflow-y-auto dark:divide-border-subtle-dark">
                            {subscriberSummary.subscribers.map(({ recipient, preference, verified, matched }) => (
                                <li key={recipient} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-sm">
                                    <div className="min-w-0 flex-1 basis-52">
                                        <div className="break-all">{recipient}</div>
                                        <div className="text-neutral-600 dark:text-neutral-300">
                                            {preferenceLabel(preference, t)}{verified === false && ` · ${t("excluded")}`}
                                        </div>
                                    </div>
                                    <div className="font-semibold tabular-nums">{t("stocksCount", { count: matched })}</div>
                                </li>
                            ))}
                        </ul>
                    ) : <p className="text-sm">{t("noSubscribers")}</p>}
                </>}
                {subscriberError && <p role="alert" className="text-sm">{subscriberError}</p>}
                {!subscriberSummary && !subscriberError && <p role="status" className="text-sm">{t("loadingSubscribers")}</p>}
            </section>
            <section aria-labelledby="mailing-format" className="space-y-3 rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card">
                <h2 id="mailing-format" className="text-lg font-semibold">{t("formatTitle")}</h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-300">{t("formatNote")}</p>
                {format ? <>
                    <label htmlFor="mailing-title" className="block text-sm font-semibold">{t("subject")}</label>
                    <input id="mailing-title" value={format.title} maxLength={100} onChange={event => setFormat({ ...format, title: event.target.value })}
                        className="min-h-11 w-full rounded-md border border-neutral-400 bg-transparent px-3 text-base dark:border-border-subtle-dark" />
                    <label htmlFor="mailing-note" className="block text-sm font-semibold">{t("note")}</label>
                    <textarea id="mailing-note" value={format.note} maxLength={2000} rows={3} onChange={event => setFormat({ ...format, note: event.target.value })}
                        className="w-full rounded-md border border-neutral-400 bg-transparent p-3 text-base dark:border-border-subtle-dark" />
                    <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={formatBusy || !format.title.trim() || !format.note.trim()} onClick={() => void updateFormat("format")}
                            className="min-h-11 rounded-md bg-brand px-4 text-sm font-semibold text-brand-on disabled:opacity-50">{t("save")}</button>
                        <button type="button" disabled={formatBusy || !format.title.trim() || !format.note.trim()} onClick={() => void updateFormat("preview")}
                            className="min-h-11 rounded-md border border-neutral-400 px-4 text-sm font-semibold disabled:opacity-50">{formatBusy ? t("processing") : t("preview")}</button>
                    </div>
                    <form onSubmit={event => { event.preventDefault(); void updateFormat("test"); }} className="space-y-2 border-t border-neutral-200 pt-3 dark:border-border-subtle-dark">
                        <label htmlFor="mailing-test-email" className="block text-sm font-semibold">{t("testEmail")}</label>
                        <p className="text-sm text-neutral-600 dark:text-neutral-300">{t("testNote")}</p>
                        <div className="flex flex-wrap gap-2">
                            <input id="mailing-test-email" type="email" required value={testEmail} onChange={event => setTestEmail(event.target.value)}
                                className="min-h-11 min-w-0 flex-1 basis-52 rounded-md border border-neutral-400 bg-transparent px-3 text-base dark:border-border-subtle-dark" />
                            <button type="submit" disabled={formatBusy || !format.title.trim() || !format.note.trim() || !testEmail.trim()}
                                className="min-h-11 rounded-md border border-neutral-400 px-4 text-sm font-semibold disabled:opacity-50">{t("sendTest")}</button>
                        </div>
                    </form>
                    <div className="space-y-2 border-t border-neutral-200 pt-3 dark:border-border-subtle-dark">
                        <p className="text-sm text-neutral-600 dark:text-neutral-300">{t("subscribersNote")}</p>
                        <button type="button" disabled={formatBusy || !format.title.trim() || !format.note.trim()}
                            onClick={() => void updateFormat("test-subscribers")}
                            className="min-h-11 rounded-md border border-neutral-400 px-4 text-sm font-semibold disabled:opacity-50">{t("sendTestAll")}</button>
                    </div>
                </> : <p className="text-sm">{formatMessage || t("loadingFormat")}</p>}
                {format && formatMessage && <p role="status" className="text-sm">{formatMessage}</p>}
                {preview && <div className="space-y-2">
                    <h3 className="font-semibold">{t("previewTitle")}</h3>
                    <p className="break-words text-sm"><strong>{t("subjectLabel")}</strong> {preview.subject}</p>
                    <p className="text-sm text-neutral-600 dark:text-neutral-300">{t("previewNote")}</p>
                    <iframe title={t("previewFrame")} sandbox="" srcDoc={preview.html} className="h-[600px] w-full rounded-md border border-neutral-300 bg-white" />
                </div>}
            </section>
        </main>
    </>;
}
