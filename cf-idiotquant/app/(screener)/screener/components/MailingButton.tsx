'use client';

import { useCallback, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Mail } from 'lucide-react';
import { useStrategyText } from '@/i18n/strategy-labels';
import { apiRequest } from '@/lib/features/apiRequest';
import { MAILING_PICKS_PER_MARKET } from '../build';
import { buildWords } from '../buildWords';
import { discoveryTitle, readDiscoveryCode } from '../discovery';
import type { SavedScreenerBuild } from '../savedBuild';
import { useDiscoveryText } from './DiscoveryEditor';
import { SheetHead } from './SheetHead';
import styles from '../screener.module.css';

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

export function MailingButton({ signedIn, settings, saved, onSettings, onReload, initialOpen, confirmToken, onSettled }: {
    signedIn: boolean;
    settings: MailingSettings | null | undefined;
    saved: SavedScreenerBuild | null;
    onSettings: (settings: MailingSettings) => void;
    onReload: () => void;
    initialOpen: boolean;
    confirmToken: string | null;
    onSettled: () => void;
}) {
    const t = useTranslations('mailingSettings');
    const locale = useLocale();
    const discoveryText = useDiscoveryText();
    const strategyText = useStrategyText();
    const dialog = useRef<HTMLDialogElement | null>(null);
    const [email, setEmail] = useState<string | null>(null);
    const [pending, setPending] = useState<Action | null>(null);
    const [status, setStatus] = useState<Status | null>(null);
    const [token, setToken] = useState(confirmToken);
    const stopPolling = useRef<() => void>(() => {});

    const subscribed = Boolean(settings?.recipient && !settings.recipientNeedsVerification);
    const address = email ?? settings?.pendingRecipient ?? settings?.recipient ?? settings?.accountEmail ?? '';
    const savedBuild = saved && readDiscoveryCode(saved.code);
    const buildName = savedBuild && discoveryTitle(savedBuild.recipe.build,
        savedBuild.recipe.strategy && strategyText(savedBuild.recipe.strategy),
        tree => buildWords(discoveryText, savedBuild.country).tree(tree).label, discoveryText('unnamed'));
    const markets = saved && (saved.view === 'both' ? ['KR', 'US'] as const : [saved.view]);

    const attach = useCallback((element: HTMLDialogElement | null) => {
        dialog.current = element;
        if (element && initialOpen && !element.open) element.showModal();
        if (!element) stopPolling.current();
    }, [initialOpen]);
    const close = () => {
        dialog.current?.close();
        onSettled();
    };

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
            : action === 'confirm' ? { action, token, locale } : { action, locale };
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
        if (action === 'confirm') {
            setToken(null);
            onSettled();
        }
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

    return <>
        <button type="button" className={styles.mailToggle} data-on={subscribed} aria-haspopup="dialog"
            aria-label={subscribed ? `${t('open')} · ${t('verified')}` : t('open')} onClick={() => dialog.current?.showModal()}>
            <span className={styles.mailIcon}><Mail size={24} strokeWidth={2} aria-hidden="true" /></span>
            <span className={styles.toolLabel}>{t('short')}</span>
        </button>
        <dialog ref={attach} className={styles.ticketDialog} aria-labelledby="mailing-dialog-title"
            onClick={event => { if (event.target === event.currentTarget) close(); }} onClose={onSettled}>
            <form className={styles.ticketDialogInner} onSubmit={submit}>
                <SheetHead className={styles.ticketDialogHead} closeLabel={t('close')} onClose={close}>
                    <h2 id="mailing-dialog-title">{t('title')}</h2>
                </SheetHead>
                {!signedIn ? <>
                    <p className={styles.mailNote}>{t('signInHint')}</p>
                    <Link href={`/login?${new URLSearchParams({ callbackUrl: '/screener?mailing=1' })}`}
                        className="service-button flex min-h-11 items-center justify-center bg-brand px-4 text-sm font-bold text-brand-on">{t('signIn')}</Link>
                </> : settings === null ? <div className={styles.mailStatus}>
                    <p role="alert">{t('loadError')}</p>
                    <button type="button" className={styles.actionQuiet} onClick={onReload}>{t('reload')}</button>
                </div> : <>
                    <dl className={styles.mailRows}>
                        <dt>{t('recipient')}</dt>
                        <dd>{subscribed || settings?.pendingRecipient
                            ? settings?.pendingRecipient ?? settings?.recipient
                            : <input aria-label={t('emailLabel')} name="email" type="email" required maxLength={254} autoComplete="email"
                                value={address} disabled={busy || !settings} onChange={event => setEmail(event.target.value)} />}
                            {stateLabel && <span className={styles.mailState} data-state={state}>{stateLabel}</span>}
                        </dd>
                        <dt>{t('build')}</dt>
                        <dd>{buildName ?? t('noBuild')}</dd>
                        <dt>{t('market')}</dt>
                        <dd>{markets ? markets.map(market => t(`market${market}`)).join(' · ') : '—'}</dd>
                        <dt>{t('schedule')}</dt>
                        <dd>{t('scheduleValue', { count: MAILING_PICKS_PER_MARKET })}</dd>
                    </dl>
                    <p className={styles.mailNote}>{saved ? t('note') : t('buildMissing')}</p>
                    {settings?.pendingRecipient && <p className={styles.mailNote}>{settings.cloudflarePending ? t('pendingCloudflare') : t('pendingLink')}</p>}
                    <div className={styles.mailActions}>
                        {token ? <button type="button" disabled={busy} onClick={() => void run('confirm')}
                            className="service-button min-h-11 bg-brand px-4 text-sm font-bold text-brand-on disabled:opacity-50">{t('confirm')}</button>
                        : settings?.pendingRecipient && settings.cloudflarePending ? <button type="button" disabled={busy} onClick={() => void run('check-verification')}
                            className="service-button min-h-11 px-4 text-sm font-semibold disabled:opacity-50">{t('checkVerification')}</button>
                        : subscribed ? <button type="button" disabled={busy} onClick={() => void run('send-now')}
                            className="service-button inline-flex min-h-11 items-center justify-center gap-2 px-4 text-sm font-semibold disabled:opacity-50">
                            <Mail size={16} aria-hidden="true" />{pending === 'send-now' ? t('requesting') : t('sendTest')}
                        </button>
                        : <button type="submit" disabled={busy || !settings}
                            className="service-button min-h-11 bg-brand px-4 text-sm font-bold text-brand-on disabled:opacity-50">{t('subscribe')}</button>}
                        {(subscribed || settings?.pendingRecipient || settings?.recipientNeedsVerification) && <button type="button" disabled={busy}
                            onClick={() => void run('unsubscribe')} className={styles.actionQuiet}>{t('unsubscribe')}</button>}
                    </div>
                    <div role="status" aria-live="polite" className={styles.mailStatus}>
                        {status && !status.error && status.message}
                    </div>
                    {status?.error && <p role="alert" className={styles.mailStatus}>{status.message}</p>}
                </>}
            </form>
        </dialog>
    </>;
}
