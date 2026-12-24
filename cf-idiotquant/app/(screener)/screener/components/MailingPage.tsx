'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { apiRequest } from '@/lib/features/apiRequest';
import { MAILING_PICKS_PER_MARKET } from '../build';
import land from './land.module.css';
import styles from './expedition.module.css';

export type MailingSettings = {
    accountEmail: string | null;
    recipient: string | null;
    pendingRecipient: string | null;
    cloudflarePending?: boolean;
    recipientNeedsVerification?: boolean;
    points?: number;
};

type Action = 'subscribe' | 'unsubscribe' | 'confirm' | 'check-verification' | 'send-now';
type Status = { message: string; error: boolean };

const TEST_POLL_LIMIT = 600_000;

export const subscribedTo = (settings: MailingSettings | null | undefined) => !!settings?.recipient && !settings.recipientNeedsVerification;

export function MailingPage({ signedIn, settings, buildSaved, onSettings, onReload, confirmToken, onConfirmed }: {
    signedIn: boolean;
    settings: MailingSettings | null | undefined;
    buildSaved: boolean;
    onSettings: (settings: MailingSettings) => void;
    onReload: () => void;
    confirmToken: string | null;
    onConfirmed: () => void;
}) {
    const t = useTranslations('mailingSettings');
    const locale = useLocale();
    const [email, setEmail] = useState<string | null>(null);
    const [pending, setPending] = useState<Action | null>(null);
    const [status, setStatus] = useState<Status | null>(null);
    const stopPolling = useRef<() => void>(() => {});

    const subscribed = subscribedTo(settings);
    const settled = subscribed || !!settings?.pendingRecipient;
    const address = email ?? settings?.pendingRecipient ?? settings?.recipient ?? settings?.accountEmail ?? '';

    useEffect(() => () => stopPolling.current(), []);

    const pollTest = (id: string, recipient: string) => {
        const startedAt = Date.now();
        let timer: ReturnType<typeof setTimeout>;
        let active = true;
        stopPolling.current = () => { active = false; clearTimeout(timer); };
        const check = async () => {
            const result = await apiRequest(`/billing/mailing?testRequestId=${encodeURIComponent(id)}`);
            if (!active) return;
            const elapsed = Date.now() - startedAt;
            if (result.success && result.data.status === 'sent') setStatus({ message: t('testSent', { recipient }), error: false });
            else if (result.success && result.data.status === 'failed') setStatus({ message: t('testFailed'), error: true });
            else if ((result.success && result.data.status === 'unknown') || elapsed >= TEST_POLL_LIMIT || [400, 401, 403, 404].includes(result.status)) {
                setStatus({ message: t('testUnknown'), error: true });
            } else timer = setTimeout(check, elapsed < 60_000 ? 2000 : 10_000);
        };
        void check();
    };

    const run = async (action: Action) => {
        if (pending) return;
        setPending(action);
        setStatus(null);
        stopPolling.current();
        const body = action === 'subscribe' ? { action, email: address.trim(), locale }
            : action === 'confirm' ? { action, token: confirmToken, locale } : { action, locale };
        const result = await apiRequest('/billing/mailing', { method: 'POST', body });
        setPending(null);
        if (!result.success) {
            setStatus({ message: result.error, error: true });
            return;
        }
        if (action === 'send-now') {
            setStatus({ message: t(result.status === 202 ? 'testAccepted' : 'testSent', { recipient: result.data.recipient }), error: false });
            if (result.status === 202 && typeof result.data.requestId === 'string') pollTest(result.data.requestId, result.data.recipient);
            return;
        }
        const next: MailingSettings = result.data;
        onSettings(next);
        setEmail(null);
        if (action === 'confirm') onConfirmed();
        const message = action === 'unsubscribe' ? t('unsubscribed')
            : next.pendingRecipient ? t('verifySent')
            : action === 'confirm' ? t('confirmed')
            : action === 'subscribe' ? t('subscribed') : null;
        if (message) setStatus({ message, error: false });
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void run('subscribe');
    };

    const state = settings?.pendingRecipient ? 'pending' : subscribed ? 'verified' : settings?.recipientNeedsVerification ? 'pending' : null;
    const stateLabel = settings?.pendingRecipient ? t('pending') : subscribed ? t('verified') : settings?.recipientNeedsVerification ? t('reverify') : null;
    const busy = pending !== null;

    if (!signedIn) return <>
        <p>{t('signInHint')}</p>
        <Link href={`/login?${new URLSearchParams({ callbackUrl: '/screener?mailing=1' })}`} className={`${land.pixelButton} ${land.primary} ${styles.link}`}>{t('signIn')}</Link>
    </>;
    if (settings === null) return <>
        <p role="alert">{t('loadError')}</p>
        <button type="button" className={land.pixelButton} onClick={onReload}>{t('reload')}</button>
    </>;
    return <form className={styles.page} onSubmit={submit}>
        <p>{t('summary', { count: MAILING_PICKS_PER_MARKET })}</p>
        <p className={styles.quiet}>{t(buildSaved ? 'whichBuild' : 'buildMissing')}</p>
        {settled ? <p className={styles.build}>
            <span>{t('recipient')}</span><strong>{settings?.pendingRecipient ?? settings?.recipient} {stateLabel && <em data-state={state}>{stateLabel}</em>}</strong>
        </p> : <>
            {stateLabel && <p className={styles.quiet}>{stateLabel}</p>}
            <input className={styles.address} aria-label={t('emailLabel')} name="email" type="email" required maxLength={254} autoComplete="email"
                value={address} disabled={busy || !settings} onChange={event => setEmail(event.target.value)} />
        </>}
        {settings?.pendingRecipient && <p className={styles.quiet}>{settings.cloudflarePending ? t('pendingCloudflare') : t('pendingLink')}</p>}
        {confirmToken ? <button type="button" disabled={busy} onClick={() => void run('confirm')} className={`${land.pixelButton} ${land.primary}`}>{t('confirm')}</button>
            : !settled && <button type="submit" disabled={busy || !settings} className={`${land.pixelButton} ${land.primary}`}>{t(pending === 'subscribe' ? 'requesting' : 'subscribe')}</button>}
        {(settled || settings?.recipientNeedsVerification) && <div className={styles.pair}>
            {!confirmToken && (settings?.pendingRecipient && settings.cloudflarePending
                ? <button type="button" disabled={busy} onClick={() => void run('check-verification')} className={land.pixelButton}>{t('checkVerification')}</button>
                : subscribed && <button type="button" disabled={busy} onClick={() => void run('send-now')} className={land.pixelButton}>{t(pending === 'send-now' ? 'requesting' : 'sendTest')}</button>)}
            <button type="button" disabled={busy} onClick={() => void run('unsubscribe')} className={land.pixelButton}>{t('unsubscribe')}</button>
        </div>}
        <p role="status" aria-live="polite">{status && !status.error && status.message}</p>
        {status?.error && <p role="alert">{status.message}</p>}
    </form>;
}
